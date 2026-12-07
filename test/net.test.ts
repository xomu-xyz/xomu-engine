import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  active, applyReplacement, commitSeed, createBattle, deriveSeed, hatch, HIDDEN_MOVE, legalActions, needsReplacement, newLog,
  novice, publicView, randInt, random, replacements, replay, sameAction, seedRng, sha256Hex, step, verifySeed,
  type Action, type MatchLog, type Policy, type Species, type Xomu,
} from '../src';

const rows: { species: Species; market: number }[] = JSON.parse(readFileSync(new URL('./fixtures/species.json', import.meta.url), 'utf8')).rows;

function team(seed: number): Xomu[] {
  const r = seedRng(seed);
  return [0, 1, 2].map(() => {
    const row = rows[randInt(r, rows.length)];
    return hatch(row.species, row.market, randInt(r, 1 << 30));
  });
}

// plays a match the way the server will, recording every input
function playLogged(seed: number, pols: [Policy, Policy]): { log: MatchLog; final: string } {
  const teams: [Xomu[], Xomu[]] = [team(seed), team(seed + 1)];
  const log = newLog(teams, seed);
  const s = createBattle(teams, seed);
  const r = seedRng(seed ^ 0xbeef);
  while (s.winner === null) {
    for (const side of [0, 1] as const) {
      if (needsReplacement(s, side)) {
        const to = pols[side].replace(s, side, r);
        applyReplacement(s, side, to);
        log.entries.push({ t: 'replace', side, to });
      }
    }
    const a: [Action, Action] = [pols[0].choose(s, 0, r), pols[1].choose(s, 1, r)];
    step(s, a);
    log.entries.push({ t: 'turn', a });
  }
  return { log: JSON.parse(JSON.stringify(log)), final: JSON.stringify(s) };
}

describe('sha256', () => {
  it('matches node crypto on edge-length inputs', () => {
    for (const msg of ['', 'abc', 'a'.repeat(55), 'a'.repeat(56), 'a'.repeat(64), 'xomu ⚔️ 🐉'.repeat(40)]) {
      expect(sha256Hex(msg)).toBe(createHash('sha256').update(msg, 'utf8').digest('hex'));
    }
  });
});

describe('seed fairness', () => {
  const server = 'a1'.repeat(32);
  it('verifies an honest reveal', () => {
    const seed = deriveSeed(server, ['p1', 'p2']);
    expect(verifySeed(commitSeed(server), server, ['p1', 'p2'], seed)).toBe(true);
  });

  it('rejects a swapped server seed or a changed player seed', () => {
    const seed = deriveSeed(server, ['p1', 'p2']);
    expect(verifySeed(commitSeed(server), 'b2'.repeat(32), ['p1', 'p2'], seed)).toBe(false);
    expect(verifySeed(commitSeed(server), server, ['p1', 'p3'], seed)).toBe(false);
  });

  it('lets each player change the outcome seed', () => {
    expect(deriveSeed(server, ['p1', 'p2'])).not.toBe(deriveSeed(server, ['p1', 'p2x']));
  });
});

describe('publicView', () => {
  const teams = (): [Xomu[], Xomu[]] => [team(11), team(12)];

  it('hides foe moves and trait until they are shown', () => {
    const s = createBattle(teams(), 3);
    const v = publicView(s, 0);
    expect(active(v, 1).moves.every((m) => m === HIDDEN_MOVE)).toBe(true);
    expect(active(v, 1).trait).toBeNull();
    expect(active(v, 0).moves).toEqual(active(s, 0).moves);
    expect(v.rng).toEqual([0, 0, 0, 0]);
  });

  it('reveals a move once the foe uses it', () => {
    const s = createBattle(teams(), 3);
    const strike = legalActions(s, 1).find((a) => a.type === 'move')!;
    step(s, [{ type: 'pass' }, strike]);
    const slot = (strike as { slot: number }).slot;
    const v = publicView(s, 0);
    const foeIdx = s.sides[1].active;
    expect(v.sides[1].team[foeIdx].moves[slot]).toBe(s.sides[1].team[foeIdx].moves[slot]);
    expect(v.sides[1].team[foeIdx].moves.filter((m) => m === HIDDEN_MOVE)).toHaveLength(3);
  });
});

describe('replay', () => {
  it('rebuilds 200 recorded matches exactly from their logs', () => {
    for (let i = 0; i < 200; i++) {
      const { log, final } = playLogged(1000 + i, i % 2 ? [random, novice] : [novice, random]);
      expect(JSON.stringify(replay(log))).toBe(final);
    }
  });

  it('diverges when a single action is tampered with', () => {
    const { log, final } = playLogged(77, [novice, novice]);
    const turn = log.entries.find((e) => e.t === 'turn' && e.a[0].type === 'move')!;
    if (turn.t === 'turn') turn.a[0] = { type: 'guard' };
    let tampered = '';
    try {
      tampered = JSON.stringify(replay(log));
    } catch {
      tampered = 'invalid';
    }
    expect(tampered).not.toBe(final);
  });
});

describe('sameAction', () => {
  it('compares by meaning, not object identity', () => {
    expect(sameAction({ type: 'move', slot: 1 }, { type: 'move', slot: 1 })).toBe(true);
    expect(sameAction({ type: 'move', slot: 1, pivotTo: 2 }, { type: 'move', slot: 1 })).toBe(false);
    expect(sameAction({ type: 'switch', to: 2 }, { type: 'switch', to: 1 })).toBe(false);
    expect(sameAction({ type: 'guard' }, { type: 'guard' })).toBe(true);
  });
});

describe('replacements', () => {
  it('only offers living bench fighters', () => {
    const s = createBattle([team(5), team(6)], 9);
    s.sides[0].team[0].hp = 0;
    expect(replacements(s, 0)).toEqual([1, 2]);
  });
});
