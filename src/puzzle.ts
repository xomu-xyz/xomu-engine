// Daily Puzzle: a fixed Xomu Tactics position where you get one turn to knock out every
// foe. Everyone plays the same board on the same day, like Wordle. The engine has no
// variance, so a puzzle's solutions are fixed and a script can check each one has some.
import { ARCHETYPES, deriveChainSpecies, type ArchetypeId, type Xomu } from './species';
import { ELEMENTS, type Element } from './elements';
import type { StatusId } from './moves';
import { applyAction, newTacticsMatch, type Facing, type Pos, type TacticsAction, type TacticsState } from './tactics';

export interface PuzzleUnit {
  cls: ArchetypeId;
  els: Element[];
  moves: string[];
  at: Pos;
  /// share of max HP left, 1 when unset
  hp?: number;
  facing?: Facing;
  mark?: Element;
  status?: StatusId;
}

export interface Puzzle {
  id: number;
  title: string;
  /// a nudge shown after a miss: what the solution leans on
  hint: string;
  energy: number;
  mine: PuzzleUnit[];
  foes: PuzzleUnit[];
  rocks?: Pos[];
  /// one winning line, for tests and the reveal after giving up
  solution: TacticsAction[];
}

// the pool itself lives in '@xomu/engine/puzzles' so apps load it only with the puzzle screen

/// a first puzzle for players who have never solved one: one Xomu, one hit, and the foe
/// already carries a Fire mark, so a Thunder hit sets off Overload. Without the reaction the
/// hit falls short, which is the lesson
export const WARMUP: Puzzle = {
  id: -1,
  title: 'Set off Overload',
  hint: 'The rooster carries a Fire mark. Hit it with Thunder to set off Overload.',
  energy: 3,
  mine: [{ cls: 'eagle', els: ['thunder'], moves: ['thunder_strike', 'thunder_tech', 'thunder_util'], at: [2, 3] }],
  foes: [{ cls: 'rooster', els: ['wood'], moves: ['wood_strike'], at: [3, 3], hp: 0.095, facing: 'up', mark: 'fire' }],
  rocks: [],
  solution: [{ type: 'skill', unit: 0, move: 'thunder_strike', target: [3, 3] }],
};

/// the first daily puzzle; puzzle n is played n days later, then the pool repeats
export const PUZZLE_EPOCH = Date.UTC(2026, 9, 30);
export const dayIndex = (t: number) => Math.floor((t - PUZZLE_EPOCH) / 86_400_000);

export function puzzleXomu(u: PuzzleUnit, i: number): Xomu {
  const species = deriveChainSpecies({
    id: `puzzle:${u.cls}:${u.els.join('-')}`,
    name: ARCHETYPES.find((a) => a.id === u.cls)?.name ?? u.cls,
    symbol: 'PZL',
    class: Math.max(0, ARCHETYPES.findIndex((a) => a.id === u.cls)),
    elements: u.els.map((e) => ELEMENTS.indexOf(e)),
  });
  return { species, genes: { hp: 8, atk: 8, def: 8, spd: 8 }, rarity: 'common', market: 0, moves: u.moves, seed: i };
}

/// the puzzle's board with you to act, Energy set and the foes worn down
export function puzzleState(p: Puzzle): TacticsState {
  const s = newTacticsMatch([p.mine.map(puzzleXomu), p.foes.map(puzzleXomu)], p.id + 1, {
    deploy: [p.mine.map((u) => u.at), p.foes.map((u) => u.at)],
    rocks: p.rocks,
    // the Altar never matters in one turn
    rule: 'brawl',
  });
  s.toAct = 0;
  s.first = 0;
  s.turn = 3;
  s.energy = [p.energy, 0];
  [...p.mine, ...p.foes].forEach((u, i) => {
    const unit = s.units[i];
    if (u.hp !== undefined) unit.hp = Math.max(1, Math.round(unit.maxHp * u.hp));
    if (u.facing) unit.facing = u.facing;
    if (u.mark) {
      unit.mark = u.mark;
      unit.markTurns = 3;
    }
    if (u.status) {
      unit.status = u.status;
      unit.statusTurns = 2;
    }
  });
  return s;
}

/// a puzzle is solved once every foe is down before the turn ends
export const puzzleSolved = (s: TacticsState) => s.winner === 0;

/// plays a line of actions, null if any is illegal
export function playLine(s: TacticsState, line: TacticsAction[]): TacticsState | null {
  try {
    for (const a of line) s = applyAction(s, 0, a).state;
    return s;
  } catch {
    return null;
  }
}

export function puzzleOf(pool: Puzzle[], t: number): Puzzle {
  const n = pool.length;
  return pool[((dayIndex(t) % n) + n) % n];
}

