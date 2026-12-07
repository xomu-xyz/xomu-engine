import { describe, expect, it } from 'vitest';
import {
  active, CLASSIC_ELEMENTS, createBattle, deriveSpecies, legalActions, momentsOf, randInt, seedRng, step,
  type Action, type BattleEvent, type BattleState, type ClassicElement, type Xomu,
} from '../src';

// a finished battle with just what momentsOf reads
function ended(winner: 0 | 1 | 2, teams: [[string, number, number][], [string, number, number][]], turn = 9): BattleState {
  return {
    turn, winner,
    sides: teams.map((t) => ({ team: t.map(([name, maxHp, hp]) => ({ name, maxHp, hp })) })),
  } as unknown as BattleState;
}
const mv = (turn: number, side: 0 | 1, who: string): BattleEvent => ({ turn, side, kind: 'move', text: 'Strike', who });
const hit = (turn: number, side: 0 | 1, who: string, n: number): BattleEvent => ({ turn, side, kind: 'damage', text: who, n });
const ko = (turn: number, side: 0 | 1, who: string): BattleEvent => ({ turn, side, kind: 'faint', text: who });

describe('battle highlights', () => {
  it('names a knockout in one hit and a run of knockouts', () => {
    const s = ended(0, [[['Ember', 100, 60], ['Moss', 100, 100], ['Gale', 100, 100]], [['Tide', 80, 0], ['Rock', 90, 0], ['Volt', 70, 0]]]);
    const ev = [
      mv(1, 0, 'Ember'), hit(1, 1, 'Tide', 80), ko(1, 1, 'Tide'),
      mv(2, 0, 'Ember'), hit(2, 1, 'Rock', 50), mv(3, 0, 'Ember'), hit(3, 1, 'Rock', 40), ko(3, 1, 'Rock'),
      mv(4, 0, 'Ember'), hit(4, 1, 'Volt', 70), ko(4, 1, 'Volt'),
    ];
    const h = momentsOf(s, ev);
    expect(h.moments[0]).toMatchObject({ kind: 'sweep', side: 0, text: 'Ember swept the whole team alone' });
    expect(h.moments.map((m) => m.kind)).toContain('one_shot');
    expect(h.headline).toBe('Ember swept the whole team alone');
  });

  it('does not call a worn-down knockout a one-hit knockout', () => {
    const s = ended(0, [[['Ember', 100, 100]], [['Tide', 80, 0]]]);
    const h = momentsOf(s, [mv(1, 0, 'Ember'), hit(1, 1, 'Tide', 40), mv(1, 0, 'Ember'), hit(1, 1, 'Tide', 40), ko(1, 1, 'Tide')]);
    expect(h.moments.some((m) => m.kind === 'one_shot')).toBe(false);
  });

  it('finds a comeback from one against three, won on low HP', () => {
    const s = ended(1, [[['A', 100, 0], ['B', 100, 0], ['C', 100, 0]], [['X', 100, 0], ['Y', 100, 0], ['Z', 120, 15]]]);
    const ev = [
      mv(1, 0, 'A'), ko(1, 1, 'X'), mv(2, 0, 'A'), ko(2, 1, 'Y'),
      mv(3, 1, 'Z'), ko(3, 0, 'A'), mv(4, 1, 'Z'), ko(4, 0, 'B'), mv(5, 1, 'Z'), ko(5, 0, 'C'),
    ];
    const h = momentsOf(s, ev);
    expect(h.moments[0]).toMatchObject({ kind: 'comeback', side: 1, text: 'Came back from 1 against 3' });
    expect(h.moments.map((m) => m.kind)).toEqual(expect.arrayContaining(['last_stand', 'sweep']));
    expect(h.moments.length).toBeLessThanOrEqual(3);
  });

  it('falls back to the turn count when nothing stands out', () => {
    const h = momentsOf(ended(2, [[['A', 100, 50]], [['B', 100, 50]]], 31), []);
    expect(h.moments).toEqual([]);
    expect(h.headline).toBe('A draw after 31 turns');
  });

  it('reads real battles without breaking', () => {
    const t = (mint: string, top: ClassicElement): Xomu => ({
      species: deriveSpecies({ mint, symbol: mint.toUpperCase(), name: mint, p: Object.fromEntries(CLASSIC_ELEMENTS.map((e) => [e, e === top ? 1 : 0.3])) as Record<ClassicElement, number> }),
      genes: { hp: 8, atk: 8, def: 8, spd: 8 }, rarity: 'common', market: 0, moves: [`${top}_strike`, `${top}_break`, 'n_strike', 'n_focus'],
    });
    for (let seed = 1; seed <= 20; seed++) {
      const s = createBattle([[t('a', 'fire'), t('b', 'water'), t('c', 'wood')], [t('d', 'metal'), t('e', 'earth'), t('f', 'fire')]], seed, { log: true });
      const r = seedRng(seed);
      while (s.winner === null) {
        for (const side of [0, 1] as const) if (active(s, side).hp === 0) s.sides[side].active = s.sides[side].team.findIndex((f) => f.hp > 0);
        const pick = (side: 0 | 1): Action => { const l = legalActions(s, side); return l[randInt(r, l.length)]; };
        step(s, [pick(0), pick(1)]);
      }
      const h = momentsOf(s, s.log ?? []);
      expect(h.headline.length).toBeGreaterThan(0);
      expect(new Set(h.moments.map((m) => m.kind)).size).toBe(h.moments.length);
    }
  });
});
