import { describe, expect, it } from 'vitest';
import {
  applyReplacement, applySquadReplacement, ARCHETYPES, commitSeed, createBattle, createSquad, deriveChainSpecies, deriveSeed, ELEMENTS, hatch,
  intermediate, needsReplacement, needsSquadReplacement, newLog, newSquadLog, novice, seedRng, greedySquadBot, squadReplacements, step, stepSquad,
  rulesVersion, tactics, verifyMatch, type Action, type PublishedMatch, type SquadTeams, type TacticsMatchLog, type Xomu,
} from '../src';
import { anyLegal } from './bots';

const species = (cls: number, el: number) => deriveChainSpecies({ id: `s${cls}-${el}`, name: ARCHETYPES[cls].name, symbol: 'X', class: cls, elements: [el] });
const mon = (seed: number, i: number) => hatch(species((seed * 7 + i * 5) % 20, (seed * 3 + i) % ELEMENTS.length), 0, seed * 10 + i);
const team = (seed: number, n: number): Xomu[] => Array.from({ length: n }, (_, i) => mon(seed, i));
const roundTrip = <T>(x: T): T => JSON.parse(JSON.stringify(x));

const serverSeed = 'c3'.repeat(32);
const clientSeeds = ['alice-seed', 'bob-seed'];
const committed = () => ({ commitment: commitSeed(serverSeed), serverSeed, clientSeeds, seed: deriveSeed(serverSeed, clientSeeds) });

function oneVsOne(): PublishedMatch {
  const c = committed();
  const teams: [Xomu[], Xomu[]] = [team(1, 3), team(2, 3)];
  const log = newLog(teams, c.seed);
  const s = createBattle(teams, c.seed);
  const bots = [intermediate, novice];
  const r = seedRng(c.seed);
  while (s.winner === null) {
    for (const side of [0, 1] as const) {
      if (!needsReplacement(s, side)) continue;
      const to = bots[side].replace(s, side, r);
      applyReplacement(s, side, to);
      log.entries.push({ t: 'replace', side, to });
    }
    const a: [Action, Action] = [bots[0].choose(s, 0, r), bots[1].choose(s, 1, r)];
    step(s, a);
    log.entries.push({ t: 'turn', a });
  }
  return roundTrip({ format: '1v1', winner: s.winner, reason: 'ko', ...c, log });
}

function twoVsTwo(): PublishedMatch {
  const c = { ...committed(), clientSeeds: ['a', 'b', 'c', 'd'] };
  c.seed = deriveSeed(serverSeed, c.clientSeeds);
  const teams: SquadTeams = [[team(3, 2), team(4, 2)], [team(5, 2), team(6, 2)]];
  const log = newSquadLog(teams, c.seed);
  const s = createSquad(teams, c.seed);
  const bots = [greedySquadBot(1), greedySquadBot(2), greedySquadBot(0), greedySquadBot(1)];
  const r = seedRng(c.seed);
  for (let guard = 0; s.winner === null && guard < 200; guard++) {
    for (const seat of [0, 1, 2, 3]) {
      if (!needsSquadReplacement(s, seat)) continue;
      const to = squadReplacements(s, seat)[0];
      applySquadReplacement(s, seat, to);
      log.entries.push({ t: 'replace', seat, to });
    }
    const a = [0, 1, 2, 3].map((seat) => bots[seat].choose(s, seat, r));
    stepSquad(s, a);
    log.entries.push({ t: 'turn', a });
  }
  return roundTrip({ format: '2v2', winner: s.winner, reason: 'ko', ...c, log });
}

function onTheBoard(opts: tactics.TacticsOpts = {}): PublishedMatch {
  const seed = 41;
  const teams: [Xomu[], Xomu[]] = [team(7, 4), team(8, 4)];
  const bots = [anyLegal(seed), anyLegal(seed + 1)];
  let s = tactics.newTacticsMatch(teams, seed, opts);
  const entries: tactics.TacticsLogEntry[] = [];
  for (let n = 0; s.winner === null && n < 1000; n++) {
    const side = s.toAct;
    const action = bots[side].choose(s, side);
    entries.push({ side, action });
    s = tactics.applyAction(s, side, action).state;
  }
  // Tactics publishes no commitment, like the server's own record
  return roundTrip({ format: 'tactics', winner: s.winner, reason: s.reason ?? 'ko', commitment: '', serverSeed: '', clientSeeds: [], seed, log: { teams, seed, entries, ...opts } });
}

describe('verifyMatch', () => {
  it('passes an honest 1v1, 2v2 and Tactics match', () => {
    for (const m of [oneVsOne(), twoVsTwo(), onTheBoard()]) {
      const r = verifyMatch(m);
      expect(r.checks.filter((c) => !c.pass)).toEqual([]);
      expect(r.ok).toBe(true);
    }
    expect(verifyMatch(oneVsOne()).checks).toHaveLength(4);
    expect(verifyMatch(onTheBoard()).checks).toHaveLength(2);
  });

  it('fails when the server seed, a player seed, the winner or a move is changed', () => {
    const m = oneVsOne();
    expect(verifyMatch({ ...m, serverSeed: 'd4'.repeat(32) }).ok).toBe(false);
    expect(verifyMatch({ ...m, clientSeeds: ['alice-seed', 'mallory'] }).ok).toBe(false);
    expect(verifyMatch({ ...m, winner: m.winner === 0 ? 1 : 0 }).ok).toBe(false);
    const t = twoVsTwo();
    expect(verifyMatch({ ...t, seed: t.seed + 1 }).ok).toBe(false);
    const b = onTheBoard();
    expect(verifyMatch({ ...b, winner: b.winner === 0 ? 1 : 0 }).ok).toBe(false);
  });

  it('accepts a walkout winner the board never reached, but still checks the seeds', () => {
    const m = oneVsOne();
    const loser = m.winner === 0 ? 1 : 0;
    expect(verifyMatch({ ...m, winner: loser, reason: 'forfeit' }).ok).toBe(true);
    expect(verifyMatch({ ...m, winner: loser, reason: 'forfeit', serverSeed: 'e5'.repeat(32) }).ok).toBe(false);
  });

  it('keeps the fingerprint the server stamps into its matches', () => {
    expect(rulesVersion()).toBe('428f6777a49c');
  });

  it('names the rules a match was played on, and refuses a match from other rules', () => {
    const v = rulesVersion();
    expect(v).toMatch(/^[0-9a-f]{12}$/);
    expect(rulesVersion()).toBe(v);
    const m = oneVsOne();
    expect(verifyMatch(m).rules).toEqual({ match: null, engine: v });
    const same = { ...m, log: { ...m.log, rules: v } };
    expect(verifyMatch(same)).toMatchObject({ ok: true, rules: { match: v, engine: v } });
    const other = verifyMatch({ ...m, log: { ...m.log, rules: '000000000000' } });
    expect(other.ok).toBe(false);
    expect(other.checks[0].what).toContain('played on rules 000000000000');
  });

  it('replays a Tactics match with the weekly rule and board it started with', () => {
    const broken: string[] = [];
    for (const rule of Object.keys(tactics.RULES) as tactics.RuleId[]) {
      const m = onTheBoard({ rule, rocks: [[2, 3], [3, 3]] });
      expect(verifyMatch(m).ok).toBe(true);
      const { rule: kept, rocks, ...bare } = m.log as TacticsMatchLog;
      expect(kept).toBe(rule);
      expect(rocks).toEqual([[2, 3], [3, 3]]);
      if (!verifyMatch({ ...m, log: bare }).ok) broken.push(rule);
    }
    // without the options it started with, the log no longer replays
    expect(broken.length).toBeGreaterThan(0);
  });

  it('reports a log that cannot be replayed instead of throwing', () => {
    const m = oneVsOne();
    const broken = { ...m, log: { ...m.log, teams: [[], []] } } as unknown as PublishedMatch;
    expect(() => verifyMatch(broken)).not.toThrow();
    expect(verifyMatch(broken).ok).toBe(false);
  });
});
