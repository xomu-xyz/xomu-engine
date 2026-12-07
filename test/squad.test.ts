import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  HIDDEN_MOVE, SPREAD_MULT, applySquadReplacement, createSquad, fighterAt, hatch, idleSquadAction, isLegalSquad, legalSquad, needsSquadReplacement,
  greedySquadBot, newSquadLog, publicSquadView, randInt, replaySquad, rollDamage, seedRng, squadBot, squadFocus, squadReplacements, stepSquad,
  type SquadAction, type SquadTeams, type Species, type Xomu,
} from '../src';

const rows: { species: Species; market: number }[] = JSON.parse(readFileSync(new URL('./fixtures/species.json', import.meta.url), 'utf8')).rows;

function pair(seed: number): Xomu[] {
  const r = seedRng(seed);
  return [0, 1].map(() => {
    const row = rows[randInt(r, rows.length)];
    return hatch(row.species, row.market, randInt(r, 1 << 30));
  });
}

const teams = (seed: number): SquadTeams => [[pair(seed), pair(seed + 1)], [pair(seed + 2), pair(seed + 3)]];
const withMoves = (x: Xomu, moves: string[]): Xomu => ({ ...x, moves, trait: undefined });
const PASS: SquadAction = { type: 'pass' };
const acts = (over: Record<number, SquadAction>) => [0, 1, 2, 3].map((i) => over[i] ?? PASS);

/// a 2v2 with set moves on each seat's lead, everything else random
function fixed(moves: string[][], seed = 7): SquadTeams {
  const t = teams(seed);
  return t.map((side, si) => side.map((team, sl) => team.map((x, i) => (i === 0 ? withMoves(x, moves[si * 2 + sl]) : x)))) as SquadTeams;
}

function playLogged(seed: number) {
  const t = teams(seed);
  const log = newSquadLog(t, seed);
  const s = createSquad(t, seed);
  const bots = [squadBot(0), squadBot(1), squadBot(2), squadBot(1)];
  const r = seedRng(seed ^ 0xbeef);
  for (let guard = 0; s.winner === null && guard < 200; guard++) {
    for (const seat of [0, 1, 2, 3]) {
      if (needsSquadReplacement(s, seat)) {
        const to = squadReplacements(s, seat)[0];
        applySquadReplacement(s, seat, to);
        log.entries.push({ t: 'replace', seat, to });
      }
    }
    const a = [0, 1, 2, 3].map((seat) => bots[seat].choose(s, seat, r));
    stepSquad(s, a);
    log.entries.push({ t: 'turn', a });
  }
  return { s, log: JSON.parse(JSON.stringify(log)) };
}

describe('Coin Squad 2v2', () => {
  it('plays to a result and replays exactly from the log', () => {
    for (let g = 0; g < 12; g++) {
      const { s, log } = playLogged(g * 11 + 1);
      expect(s.winner).not.toBeNull();
      const again = replaySquad(log);
      expect(again.winner).toBe(s.winner);
      expect(JSON.stringify({ ...again, log: null })).toBe(JSON.stringify({ ...s, log: null }));
      expect(log.format).toBe('2v2');
    }
  });

  it('single-target moves pick one of the two foes', () => {
    const s = createSquad(fixed([['n_strike', 'n_break', 'n_focus', 'fire_strike'], ['n_focus', 'n_strike', 'n_break', 'water_strike'], ['n_focus', 'n_strike', 'n_break', 'wood_strike'], ['n_focus', 'n_strike', 'n_break', 'ice_strike']]), 3);
    const legal = legalSquad(s, 0).filter((a) => a.type === 'move' && a.slot === 0);
    expect(legal.map((a) => (a as { target?: number }).target).sort()).toEqual([0, 1]);
    const before = [fighterAt(s, 2).hp, fighterAt(s, 3).hp];
    stepSquad(s, acts({ 0: { type: 'move', slot: 0, target: 1 } }));
    expect(fighterAt(s, 2).hp).toBe(before[0]);
    expect(fighterAt(s, 3).hp).toBeLessThan(before[1]);
    // a target the move cannot take is illegal and becomes a pass
    expect(isLegalSquad(s, 0, { type: 'move', slot: 2, target: 0 })).toBe(false);
  });

  it('spread moves hit both foes at reduced power', () => {
    const t = fixed([['earth_tech', 'n_focus', 'n_strike', 'n_break'], ['n_focus', 'n_strike', 'n_break', 'fire_strike'], ['n_focus', 'n_strike', 'n_break', 'water_strike'], ['n_focus', 'n_strike', 'n_break', 'wood_strike']]);
    const s = createSquad(t, 5);
    s.sides[0][0].team[0].khi = 3;
    const legal = legalSquad(s, 0).filter((a) => a.type === 'move' && a.slot === 0);
    expect(legal).toHaveLength(1);
    const probe = createSquad(t, 5);
    const [a, b] = [fighterAt(probe, 0), fighterAt(probe, 2)];
    const full = rollDamage(probe, a, b, { id: 'earth_tech', name: '', element: 'earth', intent: 'strike', power: 75, cost: 2, gain: 0, priority: 0, effects: [] }, false);
    const before = [fighterAt(s, 2).hp, fighterAt(s, 3).hp];
    stepSquad(s, acts({ 0: { type: 'move', slot: 0 } }));
    const dealt = [before[0] - fighterAt(s, 2).hp, before[1] - fighterAt(s, 3).hp];
    expect(dealt[0]).toBeGreaterThan(0);
    expect(dealt[1]).toBeGreaterThan(0);
    // the same roll at full power would hit harder than three quarters of it
    expect(dealt[0]).toBeLessThanOrEqual(Math.ceil(full * SPREAD_MULT * 1.12));
  });

  it('a covering Guard takes the hit meant for its teammate', () => {
    const s = createSquad(fixed([['n_strike', 'n_focus', 'n_break', 'fire_strike'], ['n_focus', 'n_strike', 'n_break', 'water_strike'], ['n_focus', 'n_strike', 'n_break', 'wood_strike'], ['n_focus', 'n_strike', 'n_break', 'ice_strike']]), 9);
    const hp = fighterAt(s, 2).hp;
    stepSquad(s, acts({ 0: { type: 'move', slot: 0, target: 0 }, 3: { type: 'guard', cover: true } }));
    s.log = null;
    expect(fighterAt(s, 2).hp).toBe(hp);
    // the guard banked Energy for blocking it
    expect(fighterAt(s, 3).khi).toBe(3);
  });

  it('support Skills can be aimed at the teammate, and team heals reach both', () => {
    const s = createSquad(fixed([['sig_deer', 'n_focus', 'n_strike', 'n_break'], ['n_focus', 'n_strike', 'n_break', 'fire_strike'], ['sig_crane', 'n_strike', 'n_break', 'n_focus'], ['n_focus', 'n_strike', 'n_break', 'ice_strike']]), 11);
    for (const seat of [0, 1, 2, 3]) fighterAt(s, seat).khi = 3;
    const mate = fighterAt(s, 1);
    mate.hp = Math.floor(mate.maxHp / 2);
    const selfHp = fighterAt(s, 0).hp;
    expect(legalSquad(s, 0).some((a) => a.type === 'move' && a.slot === 0 && a.ally)).toBe(true);
    const [c, d] = [fighterAt(s, 2), fighterAt(s, 3)];
    c.hp = d.hp = 10;
    stepSquad(s, acts({ 0: { type: 'move', slot: 0, ally: true }, 2: { type: 'move', slot: 0 } }));
    expect(fighterAt(s, 1).hp).toBeGreaterThan(Math.floor(mate.maxHp / 2));
    expect(fighterAt(s, 0).hp).toBe(selfHp);
    expect(fighterAt(s, 2).hp).toBeGreaterThan(10);
    expect(fighterAt(s, 3).hp).toBeGreaterThan(10);
  });

  it('replaces per seat, redirects off a fallen foe, and ends only when all four are down', () => {
    const s = createSquad(fixed([['n_strike', 'n_focus', 'n_break', 'fire_strike'], ['n_strike', 'n_focus', 'n_break', 'water_strike'], ['n_focus', 'n_strike', 'n_break', 'wood_strike'], ['n_focus', 'n_strike', 'n_break', 'ice_strike']]), 13);
    fighterAt(s, 2).hp = 1;
    stepSquad(s, acts({ 0: { type: 'move', slot: 0, target: 0 }, 1: { type: 'move', slot: 0, target: 0 } }));
    // seat 2's lead fell to the first hit; the second hit went to seat 3 instead
    expect(fighterAt(s, 2).hp).toBe(0);
    expect(fighterAt(s, 3).hp).toBeLessThan(fighterAt(s, 3).maxHp);
    expect(needsSquadReplacement(s, 2)).toBe(true);
    expect(needsSquadReplacement(s, 3)).toBe(false);
    applySquadReplacement(s, 2, 1);
    expect(fighterAt(s, 2).hp).toBeGreaterThan(0);
    // one player with no Xomu left sits out while the teammate fights on
    for (const f of s.sides[1][0].team) f.hp = 0;
    stepSquad(s, acts({}));
    expect(s.winner).toBeNull();
    expect(legalSquad(s, 2)).toEqual([{ type: 'pass' }]);
    for (const f of s.sides[1][1].team) f.hp = 0;
    stepSquad(s, acts({}));
    expect(s.winner).toBe(0);
  });

  it('hides foe moves but shows the teammate everything', () => {
    const s = createSquad(teams(21), 21);
    const v = publicSquadView(s, 0);
    expect(v.sides[1][0].team[0].moves.every((m) => m === HIDDEN_MOVE)).toBe(true);
    expect(v.sides[1][1].team[1].moves.every((m) => m === HIDDEN_MOVE)).toBe(true);
    expect(v.sides[0][1].team[0].moves).toEqual(s.sides[0][1].team[0].moves);
    expect(v.rng).toEqual([0, 0, 0, 0]);
  });

  it('idle seats Guard', () => {
    const s = createSquad(teams(4), 4);
    expect(idleSquadAction(s, 1)).toEqual({ type: 'guard' });
  });

  it('the squad bot beats the old greedy bot, agrees on a focus and stays deterministic', () => {
    const play = (seed: number, flip: boolean) => {
      const s = createSquad(teams(seed), seed);
      const pol = [squadBot(1), greedySquadBot(1)];
      const r = seedRng(seed);
      const picks: string[] = [];
      for (let g = 0; s.winner === null && g < 60; g++) {
        for (const seat of [0, 1, 2, 3]) if (needsSquadReplacement(s, seat)) applySquadReplacement(s, seat, squadReplacements(s, seat)[0]);
        const a = [0, 1, 2, 3].map((seat) => pol[(seat < 2) !== flip ? 0 : 1].choose(s, seat, r));
        picks.push(JSON.stringify(a));
        stepSquad(s, a);
      }
      return { win: s.winner === (flip ? 1 : 0), picks };
    };
    let wins = 0;
    for (let g = 0; g < 40; g++) if (play(100 + (g >> 1), g % 2 === 1).win) wins++;
    expect(wins).toBeGreaterThanOrEqual(24);
    expect(play(5, false).picks).toEqual(play(5, false).picks);
    const s = createSquad(teams(8), 8);
    expect(squadFocus(s, 0)).toBe(squadFocus(s, 1));
  });
});
