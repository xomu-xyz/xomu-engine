import { effectiveness, type Element, type MoveElement } from './elements';
import { MOVES, STANCES, hasEffect, type Move, type StatKey, type StatusId } from './moves';
import { COUNTER_REFLECT, GUARD_KHI } from './battle';
import { randInt, seedRng, type Rng } from './rng';
import { finalStats, type ArchetypeId, type Xomu } from './species';
import type { TraitId } from './traits';

export * from './tactics-ai';

// Xomu Tactics: a 6x7 grid battle. Pure and deterministic: no variance, and the
// seeded rng only breaks the initiative tie, so a match replays from its action log.

export type SideId = 0 | 1;
export type Pos = [number, number];
export type Facing = 'up' | 'down' | 'left' | 'right';
export type Stance = 'guard' | 'counter' | 'absorb';
export type Flank = 'front' | 'side' | 'back';
export type WinReason = 'ko' | 'altar' | 'time' | 'forfeit';

/// a side's standing bonuses: Tower boons and tougher floors. Multipliers default to 1
export interface SideMods {
  hp?: number;
  atk?: number;
  def?: number;
  /// extra Energy at the start of the match
  energy?: number;
  /// added to every reaction's multiplier, e.g. 0.2 makes Melt x1.7
  reaction?: number;
  /// extra steps for every Xomu
  steps?: number;
}

/// the week's twist on the rules, the same for both sides
export type RuleId = 'surge' | 'rush' | 'sudden' | 'brawl';
export const RULES: Record<RuleId, { name: string; blurb: string }> = {
  surge: { name: 'Element Surge', blurb: 'Every reaction hits 30% harder.' },
  rush: { name: 'Overdrive', blurb: 'Both sides gain 1 more Energy every turn.' },
  sudden: { name: 'Sudden Death', blurb: 'From round 5 every Xomu loses 6% of its HP at the end of its turn.' },
  brawl: { name: 'Brawl', blurb: 'No Coin Altar: knock every foe out. From round 8 every Xomu starts losing HP.' },
};
export const SURGE = 0.3;
/// weeks start on Monday 00:00 UTC; the first rule week is the one holding 2026-11-02
export const WEEK_EPOCH = Date.UTC(2026, 10, 2);
export const WEEK_MS = 7 * 86_400_000;
const RULE_ORDER: RuleId[] = ['surge', 'rush', 'brawl', 'sudden'];
export const weekNumber = (t: number) => Math.floor((t - WEEK_EPOCH) / WEEK_MS);
/// this week's rule, the same everywhere
export function ruleOf(t: number): RuleId {
  const n = RULE_ORDER.length;
  return RULE_ORDER[((weekNumber(t) % n) + n) % n];
}
export const SUDDEN_FROM = 9;
export const SUDDEN_LOSS = 0.06;
/// Brawl has no Altar to end it, so its sudden death comes later instead
export const BRAWL_SUDDEN_FROM = 15;

export const COLS = 6;
export const ROWS = 7;
/// the Coin Altar: the two centre tiles and the six touching them. Whoever has more Xomu on it
/// at their own turn end holds it, so filling the centre two is not enough to lock it
export const ALTAR: readonly Pos[] = [[2, 2], [3, 2], [1, 3], [2, 3], [3, 3], [4, 3], [2, 4], [3, 4]];
export const MAX_UNITS = 4;
export const MAX_ENERGY = 6;
export const TURN_ENERGY = 2;
/// [first player, second player]; the turn gain starts from each side's second turn
export const START_ENERGY = [2, 4] as const;
export const MAX_TURNS = 30;
export const ALTAR_TURNS = 3;
/// Altar holds only count at the end of this turn and later, so nobody wins by a rush
export const ALTAR_FROM = 6;
/// battle HP times this: a free strike takes about an eighth of a unit, so fights last several rounds
export const HP_SCALE = 3.3;
/// Guard banks this much, once per turn, the same as in Quick Battle; a second Guard that turn
/// still braces but banks nothing, so four Guards cannot fund an Ultimate on their own
export const GUARD_ENERGY = GUARD_KHI;
export const FIELD_TURNS = 3;
export const LINE_RANGE = 3;
export const FIELD_RANGE = 2;
export const HEX_RANGE = 3;
export const TEAM_RANGE = 2;
export const BACK_HIT = 1.3;
export const SIDE_HIT = 1.15;
export const GUARD_CUT = 0.5;
export const GUARD_COUNTER = 0.3;
/// a melee Strike into Counter is dodged and comes back at this share, the same as in Quick Battle
export { COUNTER_REFLECT };
/// a counter swings like a basic strike: power 40, neutral, no flank
export const COUNTER_POWER = 40;
export const COLLISION = 0.1;
/// an element mark lasts through the foe's turn and into the marker's next one
export const MARK_TURNS = 3;

// ---------- element reactions ----------
// Every elemental hit leaves its element on the target as a mark. A hit of a reacting element
// on a marked target sets off a reaction and uses the mark up, Genshin style. Statuses carry
// their element too, so Soak then a Thunder hit is Electrocharge.
export type ReactionId = 'vaporize' | 'melt' | 'electrocharge' | 'freeze' | 'overload' | 'superconduct' | 'swirl' | 'crystallize' | 'wildfire' | 'bloom' | 'eclipse'
  | 'shatter' | 'conduct' | 'blight' | 'haunt';
export const REACTIONS: Record<ReactionId, { name: string; mult: number; blurb: string }> = {
  vaporize: { name: 'Vaporize', mult: 1.5, blurb: 'Fire and Water: the hit deals x1.5.' },
  melt: { name: 'Melt', mult: 1.5, blurb: 'Fire and Ice: the hit deals x1.5.' },
  electrocharge: { name: 'Electrocharge', mult: 1.25, blurb: 'Thunder and Water: x1.25, and a quarter of it arcs to foes next to the target.' },
  freeze: { name: 'Freeze', mult: 1.1, blurb: 'Ice and Water: x1.1, and the target cannot move next turn.' },
  overload: { name: 'Overload', mult: 1.25, blurb: 'Thunder and Fire: x1.25, blasts foes next to the target and knocks it back.' },
  superconduct: { name: 'Superconduct', mult: 1.15, blurb: 'Thunder and Ice: x1.15, and the target loses 20% DEF for 2 turns.' },
  swirl: { name: 'Swirl', mult: 1.3, blurb: 'Wind on Fire, Water, Ice or Thunder: x1.3, and the element spreads to foes next to the target.' },
  crystallize: { name: 'Crystallize', mult: 1.1, blurb: 'Earth or Crystal on Fire, Water, Ice or Thunder: x1.1, and the attacker gains a shield.' },
  wildfire: { name: 'Wildfire', mult: 1.4, blurb: 'Fire and Wood: x1.4, and the target burns.' },
  bloom: { name: 'Bloom', mult: 1.2, blurb: 'Wood and Water: x1.2, and the attacker heals 10%.' },
  eclipse: { name: 'Eclipse', mult: 1.5, blurb: 'Light and Dark: the hit deals x1.5.' },
  // the four newer elements and Metal react too, so every element has a combo
  shatter: { name: 'Shatter', mult: 1.5, blurb: 'Sound or Metal on Ice or Crystal: the hit deals x1.5.' },
  conduct: { name: 'Conduct', mult: 1.25, blurb: 'Thunder on Metal: x1.25, and the target is Shocked for 2 turns.' },
  blight: { name: 'Blight', mult: 1.3, blurb: 'Poison on Wood: x1.3, and the target is Poisoned for 2 turns.' },
  haunt: { name: 'Haunt', mult: 1.3, blurb: 'Spirit and Dark: x1.3, and steals 1 Energy from the foe.' },
};
/// the elements Swirl spreads and Crystallize turns to shields
const CARRIED: readonly Element[] = ['fire', 'water', 'ice', 'thunder'];
/// statuses that carry their source element as a mark
export const STATUS_ELEMENT: Partial<Record<StatusId, Element>> = {
  burn: 'fire', soak: 'water', chill: 'ice', shock: 'thunder', root: 'wood', poison: 'poison', corrode: 'metal', blind: 'dark',
};

/// the reaction an attack of `attack` sets off on a target marked with `aura`, if any
export function reactionOf(attack: MoveElement, aura: Element | null): ReactionId | null {
  if (!aura || attack === 'neutral') return null;
  const pair = (a: Element, b: Element) => (attack === a && aura === b) || (attack === b && aura === a);
  if (pair('fire', 'water')) return 'vaporize';
  if (pair('fire', 'ice')) return 'melt';
  if (pair('thunder', 'water')) return 'electrocharge';
  if (pair('ice', 'water')) return 'freeze';
  if (pair('thunder', 'fire')) return 'overload';
  if (pair('thunder', 'ice')) return 'superconduct';
  if (pair('fire', 'wood')) return 'wildfire';
  if (pair('wood', 'water')) return 'bloom';
  if (pair('light', 'dark')) return 'eclipse';
  if (pair('spirit', 'dark')) return 'haunt';
  // one way only: the status these leave carries the attacker's element, so a two-way pair would chain
  if (attack === 'thunder' && aura === 'metal') return 'conduct';
  if (attack === 'poison' && aura === 'wood') return 'blight';
  if ((attack === 'sound' || attack === 'metal') && (aura === 'ice' || aura === 'crystal')) return 'shatter';
  if (attack === 'wind' && CARRIED.includes(aura)) return 'swirl';
  if ((attack === 'earth' || attack === 'crystal') && CARRIED.includes(aura)) return 'crystallize';
  return null;
}
/// splash shares of a reaction hit on foes next to the target
export const ARC = 0.25;
export const BLAST = 0.2;
export const SWIRL_SPLASH = 0.2;
export const CRYSTAL_SHIELD = 0.12;
export const BLOOM_HEAL = 0.1;
export const HAUNT_DRAIN = 1;

/// front row first, so the first two picks lead; side 1 mirrors side 0
export const DEPLOY: readonly [readonly Pos[], readonly Pos[]] = [
  [[2, 5], [3, 5], [1, 6], [4, 6]],
  [[3, 1], [2, 1], [4, 0], [1, 0]],
];

export const DIRS: Record<Facing, Pos> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
export const FACINGS: readonly Facing[] = ['up', 'down', 'left', 'right'];
const ORTH: readonly Pos[] = [[0, -1], [0, 1], [-1, 0], [1, 0]];
const DIAG: readonly Pos[] = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
const KING = [...ORTH, ...DIAG];
const KNIGHT: readonly Pos[] = [[1, -2], [-1, -2], [2, -1], [-2, -1], [2, 1], [-2, 1], [1, 2], [-1, 2]];

export type GaitKind = 'walk' | 'king' | 'diag' | 'charge' | 'hop' | 'knight' | 'fly';
export interface Gait {
  kind: GaitKind;
  n: number;
  passAllies?: boolean;
  swap?: boolean;
  swims?: boolean;
}

const walk = (n: number, extra: Partial<Gait> = {}): Gait => ({ kind: 'walk', n, ...extra });
export const GAITS: Record<ArchetypeId, Gait> = {
  tiger: walk(3), fox: walk(3), cat: walk(3),
  rat: walk(3, { passAllies: true }),
  dragon: { kind: 'king', n: 2 },
  dog: walk(2), deer: walk(2), buffalo: walk(2),
  koi: walk(2, { swims: true }),
  ape: walk(2, { swap: true }),
  goat: walk(1), turtle: walk(1), beetle: walk(1),
  boar: { kind: 'charge', n: 4 },
  toad: { kind: 'hop', n: 2 },
  horse: { kind: 'knight', n: 0 },
  serpent: { kind: 'diag', n: 2 },
  eagle: { kind: 'fly', n: 3 }, crane: { kind: 'fly', n: 3 }, rooster: { kind: 'fly', n: 3 },
};

export interface Terrain {
  element: Element;
  owner: SideId;
  turnsLeft: number;
}

export interface Buff {
  stat: StatKey;
  mult: number;
  turns: number;
}

export interface TacticsUnit {
  id: number;
  side: SideId;
  name: string;
  speciesId: string;
  archetype: ArchetypeId;
  elements: Element[];
  moves: string[];
  trait: TraitId | null;
  x: number;
  y: number;
  facing: Facing;
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  spd: number;
  status: StatusId | null;
  statusTurns: number;
  /// the element the last elemental hit left on it, waiting for a reaction
  mark: Element | null;
  markTurns: number;
  buffs: Buff[];
  shield: number;
  stance: Stance | null;
  moved: boolean;
  acted: boolean;
  /// Hit & Run acted before moving, so it may still move this turn
  free: boolean;
  /// fainted units keep their last tile for animation but are off the board
  fainted: boolean;
  evolved: boolean;
  sturdyUsed: boolean;
  riposte: boolean;
}

export interface TacticsState {
  /// counts single-side turns, 1-based: turn 1 is the first player's first turn
  turn: number;
  maxTurns: number;
  toAct: SideId;
  first: SideId;
  energy: [number, number];
  units: TacticsUnit[];
  /// row-major, index y * COLS + x
  terrain: (Terrain | null)[];
  /// tile indexes, y * COLS + x
  rocks: number[];
  /// consecutive turns each side began holding the Altar
  altar: [number, number];
  /// the side to act already fired its one Ultimate this turn
  ultUsed: boolean;
  /// the side to act already banked its Guard Energy this turn
  guardPaid?: boolean;
  rng: Rng;
  winner: 0 | 1 | 2 | null;
  reason: WinReason | null;
  mods: [SideMods, SideMods];
  rule: RuleId | null;
}

export type TacticsAction =
  | { type: 'move'; unit: number; to: Pos }
  | { type: 'skill'; unit: number; move: string; target: Pos }
  | { type: 'guard'; unit: number }
  | { type: 'end' }
  | { type: 'forfeit' };

export type DamageSource = 'skill' | 'counter' | 'thorns' | 'collision' | 'terrain' | 'status' | 'reaction';

export type TacticsEvent =
  | { k: 'moved'; unit: number; from: Pos; to: Pos; path: Pos[]; swap?: number }
  | { k: 'skill'; unit: number; move: string; target: Pos; tiles: Pos[] }
  | { k: 'damage'; unit: number; n: number; hp: number; source: DamageSource; by?: number; flank?: Flank; eff?: number; guarded?: boolean }
  | { k: 'heal'; unit: number; n: number; hp: number }
  | { k: 'knockback'; unit: number; from: Pos; to: Pos }
  | { k: 'collision'; unit: number; with: number | null; at: Pos }
  | { k: 'faint'; unit: number }
  | { k: 'terrain'; op: 'paint' | 'expire'; element: Element; owner: SideId; tiles: Pos[] }
  /// status null means cleared; buff, shield and evolve ride on the same event
  | { k: 'status'; unit: number; status?: StatusId | null; turns?: number; buff?: Buff; shield?: number; evolved?: boolean }
  | { k: 'guard'; unit: number; stance: Stance }
  /// an element mark set (element) or used up or faded (null)
  | { k: 'mark'; unit: number; element: Element | null }
  /// fires before the damage it boosts; `aura` is the element it consumed
  | { k: 'reaction'; unit: number; by: number; reaction: ReactionId; element: Element; aura: Element }
  | { k: 'energy'; side: SideId; n: number; total: number }
  | { k: 'altar'; side: SideId; streak: number }
  | { k: 'turn'; side: SideId; turn: number }
  | { k: 'win'; winner: 0 | 1 | 2; reason: WinReason };

export interface Route {
  to: Pos;
  path: Pos[];
  swap?: number;
  /// the enemy a boar charge slams into
  ram?: number;
}

export type SkillShape = 'melee' | 'line' | 'cone' | 'field' | 'hex' | 'support' | 'self' | 'team' | 'stance';

export interface TacticsOpts {
  deploy?: [Pos[], Pos[]];
  rocks?: Pos[];
  maxTurns?: number;
  mods?: [SideMods, SideMods];
  rule?: RuleId | null;
}

export interface TacticsLogEntry {
  side: SideId;
  action: TacticsAction;
}

const other = (side: SideId): SideId => (side === 0 ? 1 : 0);
const inside = (x: number, y: number) => x >= 0 && x < COLS && y >= 0 && y < ROWS;
const at = (x: number, y: number) => y * COLS + x;
const samePos = (a: Pos, b: Pos) => a[0] === b[0] && a[1] === b[1];
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const emit = (ev: TacticsEvent[] | null, e: TacticsEvent) => {
  if (ev) ev.push(e);
};

export const isAltar = (x: number, y: number) => ALTAR.some(([ax, ay]) => ax === x && ay === y);

/// Xomu each side has on the Altar
export function altarCount(s: TacticsState): [number, number] {
  const n: [number, number] = [0, 0];
  for (const u of s.units) if (!u.fainted && isAltar(u.x, u.y)) n[u.side]++;
  return n;
}

export function unitAt(s: TacticsState, x: number, y: number): TacticsUnit | undefined {
  for (const u of s.units) if (!u.fainted && u.x === x && u.y === y) return u;
  return undefined;
}

export function terrainAt(s: TacticsState, x: number, y: number): Terrain | null {
  return inside(x, y) ? s.terrain[at(x, y)] : null;
}

const rock = (s: TacticsState, x: number, y: number) => s.rocks.includes(at(x, y));
const open = (s: TacticsState, x: number, y: number) => inside(x, y) && !rock(s, x, y) && !unitAt(s, x, y);

export function facingTo(dx: number, dy: number, fallback: Facing): Facing {
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left';
  if (dy) return dy > 0 ? 'down' : 'up';
  return fallback;
}

function makeUnit(mon: Xomu, id: number, side: SideId, [x, y]: Pos, mods: SideMods = {}): TacticsUnit {
  const base = finalStats(mon);
  const st = { ...base, hp: base.hp * (mods.hp ?? 1), atk: Math.round(base.atk * (mods.atk ?? 1)), def: Math.round(base.def * (mods.def ?? 1)) };
  return {
    id, side, name: mon.nickname ?? mon.species.name, speciesId: mon.species.id, archetype: mon.species.archetype,
    elements: [...mon.species.elements], moves: mon.moves.slice(0, 4), trait: mon.trait ?? null,
    x, y, facing: side === 0 ? 'up' : 'down',
    hp: Math.round(st.hp * HP_SCALE), maxHp: Math.round(st.hp * HP_SCALE), atk: st.atk, def: st.def, spd: st.spd,
    status: null, statusTurns: 0, mark: null, markTurns: 0, buffs: [], shield: 0, stance: null,
    moved: false, acted: false, free: false, fainted: false, evolved: false, sturdyUsed: false, riposte: false,
  };
}

// custom deploys may use any tile (puzzles, tests); ranked rooms should check home rows themselves
export function newTacticsMatch(teams: [Xomu[], Xomu[]], seed: number, opts: TacticsOpts = {}): TacticsState {
  const rng = seedRng(seed);
  const rocks = (opts.rocks ?? []).map(([x, y]) => at(x, y));
  const units: TacticsUnit[] = [];
  for (const side of [0, 1] as const) {
    const team = teams[side];
    if (!team.length || team.length > MAX_UNITS) throw new Error(`side ${side} needs 1-${MAX_UNITS} Xomu`);
    const spots = opts.deploy?.[side] ?? DEPLOY[side];
    team.forEach((mon, i) => {
      const p = spots[i];
      if (!p || !inside(p[0], p[1]) || rocks.includes(at(p[0], p[1])) || units.some((u) => u.x === p[0] && u.y === p[1]))
        throw new Error(`bad deploy tile for side ${side} unit ${i}`);
      units.push(makeUnit(mon, units.length, side, p, opts.mods?.[side]));
    });
  }
  // initiative compares unbuffed SPD from finalStats
  const spd = [0, 1].map((side) => units.reduce((a, u) => a + (u.side === side ? u.spd : 0), 0));
  const first: SideId = spd[0] > spd[1] ? 0 : spd[1] > spd[0] ? 1 : (randInt(rng, 2) as SideId);
  const mods: [SideMods, SideMods] = [{ ...opts.mods?.[0] }, { ...opts.mods?.[1] }];
  const start = (side: SideId) => Math.min(MAX_ENERGY, START_ENERGY[side === first ? 0 : 1] + (mods[side].energy ?? 0));
  const energy: [number, number] = [start(0), start(1)];
  return {
    turn: 1, maxTurns: opts.maxTurns ?? MAX_TURNS, toAct: first, first, energy, units,
    terrain: new Array(COLS * ROWS).fill(null), rocks, altar: [0, 0], ultUsed: false, rng, winner: null, reason: null,
    mods, rule: opts.rule ?? null,
  };
}

export function cloneTactics(s: TacticsState): TacticsState {
  return {
    ...s,
    mods: [{ ...s.mods[0] }, { ...s.mods[1] }],
    energy: [s.energy[0], s.energy[1]],
    units: s.units.map((u) => ({ ...u, elements: [...u.elements], moves: [...u.moves], buffs: u.buffs.map((b) => ({ ...b })) })),
    terrain: s.terrain.map((t) => (t ? { ...t } : null)),
    rocks: [...s.rocks],
    altar: [s.altar[0], s.altar[1]],
    rng: [...s.rng] as Rng,
  };
}

// ---------- movement ----------

export const canMove = (u: TacticsUnit) => !u.fainted && !u.moved && (!u.acted || u.free) && u.status !== 'root';

function steps(s: TacticsState, u: TacticsUnit, g: Gait): number {
  let n = g.n + (g.kind === 'knight' ? 0 : s.mods[u.side].steps ?? 0);
  if (u.buffs.some((b) => b.stat === 'spd' && b.mult > 1)) n++;
  if (u.trait === 'swift' && g.kind !== 'knight') n++;
  if (u.status === 'chill') n--;
  // water is read where the move starts, which is where the turn started unless an ape swapped it
  if (terrainAt(s, u.x, u.y)?.element === 'water') n += g.swims ? 1 : -1;
  return Math.max(0, n);
}

function trace(prev: Map<number, number>, i: number): Pos[] {
  const path: Pos[] = [];
  for (let c = i; prev.get(c) !== -1; c = prev.get(c)!) path.unshift([c % COLS, Math.floor(c / COLS)]);
  return path;
}

function bfs(s: TacticsState, u: TacticsUnit, n: number, nbrs: readonly Pos[], passAllies: boolean, out: Route[]) {
  const start = at(u.x, u.y);
  const prev = new Map<number, number>([[start, -1]]);
  let frontier = [start];
  for (let d = 0; d < n && frontier.length; d++) {
    const next: number[] = [];
    for (const c of frontier) {
      const cx = c % COLS;
      const cy = (c - cx) / COLS;
      for (const [dx, dy] of nbrs) {
        const x = cx + dx;
        const y = cy + dy;
        if (!inside(x, y) || prev.has(at(x, y)) || rock(s, x, y)) continue;
        const o = unitAt(s, x, y);
        if (o && !(passAllies && o.side === u.side)) continue;
        prev.set(at(x, y), c);
        next.push(at(x, y));
        if (!o) out.push({ to: [x, y], path: trace(prev, at(x, y)) });
      }
    }
    frontier = next;
  }
}

/// every move the unit could make now; `any` ignores the moved/acted flags (enemy threat ranges)
export function routesOf(s: TacticsState, unitId: number, any = false): Route[] {
  const u = s.units[unitId];
  if (!u || u.fainted || u.status === 'root' || (!any && !canMove(u))) return [];
  const g = GAITS[u.archetype];
  const n = steps(s, u, g);
  const out: Route[] = [];
  switch (g.kind) {
    case 'walk':
    case 'king':
    case 'diag':
      bfs(s, u, n, g.kind === 'walk' ? ORTH : g.kind === 'king' ? KING : DIAG, !!g.passAllies, out);
      break;
    case 'charge':
      for (const [dx, dy] of ORTH) {
        const path: Pos[] = [];
        for (let k = 1; k <= n; k++) {
          const x = u.x + dx * k;
          const y = u.y + dy * k;
          if (!open(s, x, y)) {
            // only a blocker inside the charge's reach stops it; ending at full reach is no collision
            const o = inside(x, y) ? unitAt(s, x, y) : undefined;
            if (path.length && o && o.side !== u.side) out[out.length - 1].ram = o.id;
            break;
          }
          path.push([x, y]);
          out.push({ to: [x, y], path: [...path] });
        }
      }
      break;
    case 'hop':
      for (const [dx, dy] of ORTH) {
        const x = u.x + 2 * dx;
        const y = u.y + 2 * dy;
        if (open(s, x, y)) out.push({ to: [x, y], path: [[u.x + dx, u.y + dy], [x, y]] });
      }
      break;
    case 'knight':
      for (const [dx, dy] of KNIGHT) if (open(s, u.x + dx, u.y + dy)) out.push({ to: [u.x + dx, u.y + dy], path: [[u.x + dx, u.y + dy]] });
      break;
    case 'fly':
      for (let y = 0; y < ROWS; y++)
        for (let x = 0; x < COLS; x++) {
          const d = Math.abs(x - u.x) + Math.abs(y - u.y);
          if (d >= 1 && d <= n && open(s, x, y)) out.push({ to: [x, y], path: [[x, y]] });
        }
      break;
  }
  if (g.swap)
    for (const [dx, dy] of ORTH) {
      const o = unitAt(s, u.x + dx, u.y + dy);
      if (o && o.side === u.side) out.push({ to: [o.x, o.y], path: [[o.x, o.y]], swap: o.id });
    }
  return out;
}

export function reachable(s: TacticsState, unitId: number, any = false): Pos[] {
  return routesOf(s, unitId, any).map((r) => r.to);
}

function applyMove(s: TacticsState, ev: TacticsEvent[] | null, u: TacticsUnit, r: Route) {
  const from: Pos = [u.x, u.y];
  const path = [...r.path];
  const last = path[path.length - 1];
  const prev = path.length > 1 ? path[path.length - 2] : from;
  if (r.swap !== undefined) {
    const o = s.units[r.swap];
    o.x = u.x;
    o.y = u.y;
  }
  u.x = last[0];
  u.y = last[1];
  u.facing = facingTo(last[0] - prev[0], last[1] - prev[1], u.facing);
  if (r.swap === undefined && terrainAt(s, u.x, u.y)?.element === 'ice') {
    const [dx, dy] = DIRS[u.facing];
    if (open(s, u.x + dx, u.y + dy)) {
      u.x += dx;
      u.y += dy;
      path.push([u.x, u.y]);
    }
  }
  u.moved = true;
  u.free = false;
  emit(ev, { k: 'moved', unit: u.id, from, to: [u.x, u.y], path, ...(r.swap !== undefined ? { swap: r.swap } : {}) });
  if (r.ram !== undefined) {
    const t = s.units[r.ram];
    emit(ev, { k: 'collision', unit: t.id, with: u.id, at: [t.x, t.y] });
    hurt(s, ev, t, t.maxHp * COLLISION, 'collision', { by: u.id, pierce: true });
  }
}

// ---------- skills ----------

export function skillShape(m: Move): SkillShape {
  if (STANCES.includes(m.intent)) return 'stance';
  if (m.intent === 'ult') return 'cone';
  if (m.intent === 'break') return 'melee';
  if (m.intent === 'strike') return m.element !== 'neutral' && m.id.endsWith('_tech') ? 'line' : 'melee';
  // utility techs that still hit (Whirlwind, Hex Drain) fly like projectiles
  if (m.power > 0) return 'line';
  if (hasEffect(m, 'field')) return 'field';
  // status techs reach any enemy within HEX_RANGE, no line of sight
  if (hasEffect(m, 'status')) return 'hex';
  if (hasEffect(m, 'teamHeal')) return 'team';
  if (hasEffect(m, 'evolve') || m.effects.every((e) => e.k === 'khi')) return 'self';
  return 'support';
}

/// the 3x2 block in front: distance 1 and 2, each three wide
export function coneTiles(x: number, y: number, f: Facing): Pos[] {
  const [dx, dy] = DIRS[f];
  const out: Pos[] = [];
  for (const d of [1, 2])
    for (const k of [-1, 0, 1]) {
      const tx = x + dx * d - dy * k;
      const ty = y + dy * d + dx * k;
      if (inside(tx, ty)) out.push([tx, ty]);
    }
  return out;
}

function targetsOf(s: TacticsState, u: TacticsUnit, m: Move): Pos[] {
  const out: Pos[] = [];
  const foe = (o: TacticsUnit | undefined): o is TacticsUnit => !!o && o.side !== u.side;
  switch (skillShape(m)) {
    case 'melee':
      for (const [dx, dy] of ORTH) if (foe(unitAt(s, u.x + dx, u.y + dy))) out.push([u.x + dx, u.y + dy]);
      break;
    case 'line':
      // the first unit or rock in the line stops the shot; allies just block it
      for (const [dx, dy] of ORTH)
        for (let k = 1; k <= LINE_RANGE; k++) {
          const x = u.x + dx * k;
          const y = u.y + dy * k;
          if (!inside(x, y) || rock(s, x, y)) break;
          const o = unitAt(s, x, y);
          if (o) {
            if (foe(o)) out.push([x, y]);
            break;
          }
        }
      break;
    case 'cone':
      // aimed by its front tile, in any direction that catches an enemy
      for (const f of FACINGS) {
        const [dx, dy] = DIRS[f];
        if (coneTiles(u.x, u.y, f).some(([x, y]) => foe(unitAt(s, x, y)))) out.push([u.x + dx, u.y + dy]);
      }
      break;
    case 'field':
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (Math.abs(x - u.x) + Math.abs(y - u.y) <= FIELD_RANGE) out.push([x, y]);
      break;
    case 'hex':
      for (const o of s.units) if (!o.fainted && o.side !== u.side && dist(o, u) <= HEX_RANGE) out.push([o.x, o.y]);
      break;
    case 'support':
      out.push([u.x, u.y]);
      for (const [dx, dy] of ORTH) {
        const o = unitAt(s, u.x + dx, u.y + dy);
        if (o && o.side === u.side) out.push([o.x, o.y]);
      }
      break;
    default:
      out.push([u.x, u.y]);
  }
  return out;
}

/// tiles a skill can be aimed at from where the unit stands (ignores Energy and acted flags)
export function skillTargets(s: TacticsState, unitId: number, moveId: string): Pos[] {
  const u = s.units[unitId];
  const m = MOVES[moveId];
  if (!u || u.fainted || !m || !u.moves.includes(moveId)) return [];
  return targetsOf(s, u, m);
}

function areaOf(s: TacticsState, u: TacticsUnit, m: Move, [tx, ty]: Pos): Pos[] {
  switch (skillShape(m)) {
    case 'line': {
      const out: Pos[] = [];
      const dx = Math.sign(tx - u.x);
      const dy = Math.sign(ty - u.y);
      if (!dx === !dy) return [[tx, ty]];
      for (let x = u.x + dx, y = u.y + dy; inside(x, y); x += dx, y += dy) {
        out.push([x, y]);
        if (x === tx && y === ty) break;
      }
      return out;
    }
    case 'cone':
      return coneTiles(u.x, u.y, facingTo(tx - u.x, ty - u.y, u.facing));
    case 'field': {
      const out: Pos[] = [];
      for (let y = ty - 1; y <= ty + 1; y++) for (let x = tx - 1; x <= tx + 1; x++) if (inside(x, y)) out.push([x, y]);
      return out;
    }
    case 'team': {
      const out: Pos[] = [];
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (Math.abs(x - u.x) + Math.abs(y - u.y) <= TEAM_RANGE) out.push([x, y]);
      return out;
    }
    default:
      return [[tx, ty]];
  }
}

/// tiles a skill aimed at `target` would affect, for UI highlighting
export function skillArea(s: TacticsState, unitId: number, moveId: string, target: Pos): Pos[] {
  const u = s.units[unitId];
  const m = MOVES[moveId];
  return u && m ? areaOf(s, u, m, target) : [];
}

// ---------- damage ----------

function buffMult(u: TacticsUnit, stat: StatKey): number {
  let m = 1;
  for (const b of u.buffs) if (b.stat === stat) m *= b.mult;
  return m;
}

function atkOf(u: TacticsUnit): number {
  return u.atk * buffMult(u, 'atk') * (u.status === 'burn' ? 0.85 : 1);
}

function defOf(u: TacticsUnit): number {
  return u.def * buffMult(u, 'def') * (u.status === 'corrode' ? 0.8 : 1);
}

// these terrains have their own tick or movement effect instead of the x1.2 home bonus
const ACTIVE_TERRAIN: readonly Element[] = ['fire', 'wood', 'water', 'ice', 'poison'];

export function flankOf(ax: number, ay: number, t: TacticsUnit): Flank {
  const [fx, fy] = DIRS[t.facing];
  const rx = ax - t.x;
  const ry = ay - t.y;
  const along = rx * fx + ry * fy;
  const across = Math.abs(rx * fy - ry * fx);
  if (along < 0 && -along >= across) return 'back';
  if (along > 0 && along >= across) return 'front';
  return 'side';
}

function rawHit(s: TacticsState, a: TacticsUnit, t: TacticsUnit, m: Move, ax: number, ay: number) {
  const eff = effectiveness(m.element, t.elements);
  let mult = eff;
  if (m.element !== 'neutral' && a.elements.includes(m.element)) mult *= a.trait === 'attunement' ? 1.35 : 1.2;
  else if (m.element !== 'neutral' && a.trait === 'versatile') mult *= 1.15;
  if (a.trait === 'berserk' && a.hp < a.maxHp * 0.35) mult *= 1.3;
  const ground = terrainAt(s, ax, ay)?.element;
  if (ground && !ACTIVE_TERRAIN.includes(ground) && a.elements.includes(ground)) mult *= 1.2;
  if (a.trait === 'terraformer' && ground === m.element) mult *= 1.1;
  if (a.trait === 'executioner' && t.hp < t.maxHp * 0.4) mult *= 1.25;
  if (a.trait === 'focus' && m.intent === 'ult') mult *= 1.25;
  if (a.riposte) mult *= 1.3;
  const reaction = reactionOf(m.element, auraOf(t));
  if (reaction) mult *= REACTIONS[reaction].mult + (s.mods[a.side].reaction ?? 0) + (s.rule === 'surge' ? SURGE : 0);
  if (a.status === 'chill') mult *= 0.9;
  if (a.status === 'blind') mult *= 0.75;
  const flank = flankOf(ax, ay, t);
  mult *= flank === 'back' ? BACK_HIT : flank === 'side' ? SIDE_HIT : 1;
  if (a.trait === 'ambusher' && flank !== 'front') mult *= 1.15;
  const n = Math.max(1, Math.floor(m.power * Math.sqrt(atkOf(a) / defOf(t)) * 2 * mult));
  return { n, flank, eff, reaction };
}

/// the element a unit carries for reactions: its mark, else its status's element
export function auraOf(t: TacticsUnit): Element | null {
  return t.mark ?? (t.status ? STATUS_ELEMENT[t.status] ?? null : null);
}

/// one hit before Guard and shields; `from` defaults to where the attacker stands
export function hitDamage(s: TacticsState, attackerId: number, targetId: number, moveId: string, from?: Pos): number {
  const a = s.units[attackerId];
  const t = s.units[targetId];
  const m = MOVES[moveId];
  if (!a || !t || !m || m.power <= 0) return 0;
  return rawHit(s, a, t, m, from?.[0] ?? a.x, from?.[1] ?? a.y).n;
}

function counterHit(g: TacticsUnit, a: TacticsUnit, pct: number): number {
  return Math.max(1, Math.floor(COUNTER_POWER * Math.sqrt(atkOf(g) / defOf(a)) * 2 * pct));
}

function addEnergy(s: TacticsState, ev: TacticsEvent[] | null, side: SideId, n: number) {
  const before = s.energy[side];
  s.energy[side] = Math.max(0, Math.min(MAX_ENERGY, before + n));
  if (s.energy[side] !== before) emit(ev, { k: 'energy', side, n: s.energy[side] - before, total: s.energy[side] });
}

function heal(s: TacticsState, ev: TacticsEvent[] | null, u: TacticsUnit, amount: number) {
  if (u.fainted) return;
  const before = u.hp;
  u.hp = Math.min(u.maxHp, u.hp + Math.floor(amount));
  if (u.hp > before) emit(ev, { k: 'heal', unit: u.id, n: u.hp - before, hp: u.hp });
}

interface HurtOpts {
  by?: number;
  pierce?: boolean;
  flank?: Flank;
  eff?: number;
  guarded?: boolean;
}

// collision, terrain and status damage pierce shields; any source can KO
function hurt(s: TacticsState, ev: TacticsEvent[] | null, t: TacticsUnit, raw: number, source: DamageSource, { pierce, ...info }: HurtOpts = {}): number {
  if (t.fainted) return 0;
  let d = Math.max(0, Math.floor(raw));
  if (!pierce && t.shield > 0) {
    const absorbed = Math.min(t.shield, d);
    t.shield -= absorbed;
    d -= absorbed;
  }
  if (source === 'skill' && t.trait === 'last_stand' && !t.sturdyUsed && t.hp === t.maxHp && d >= t.hp) {
    d = t.hp - 1;
    t.sturdyUsed = true;
  }
  t.hp = Math.max(0, t.hp - d);
  emit(ev, { k: 'damage', unit: t.id, n: d, hp: t.hp, source, ...info });
  if (t.hp === 0) {
    t.fainted = true;
    t.stance = null;
    emit(ev, { k: 'faint', unit: t.id });
    if (t.trait === 'legacy') addEnergy(s, ev, t.side, 2);
  }
  return d;
}

function strike(s: TacticsState, ev: TacticsEvent[] | null, a: TacticsUnit, t: TacticsUnit, m: Move, melee: boolean) {
  const { n, flank, eff, reaction } = rawHit(s, a, t, m, a.x, a.y);
  const stance = m.intent === 'break' ? null : t.stance;
  // the stances keep their Quick Battle promise: Counter dodges a melee Strike and sends it back,
  // Absorb turns a super-effective hit into healing; anything else into a stance is halved
  const bounced = stance === 'counter' && melee && m.intent === 'strike';
  const eaten = stance === 'absorb' && eff > 1;
  const lands = !bounced && !eaten;
  const aura = auraOf(t);
  if (lands && reaction && aura) {
    emit(ev, { k: 'reaction', unit: t.id, by: a.id, reaction, element: m.element as Element, aura });
    // the mark goes first; a status only carries the reaction when there is no mark
    if (t.mark === aura) setMark(ev, t, null);
    else {
      t.status = null;
      t.statusTurns = 0;
      emit(ev, { k: 'status', unit: t.id, status: null });
    }
  }
  const d = !lands ? 0 : stance ? Math.floor(n * GUARD_CUT) : n;
  const dealt = d ? hurt(s, ev, t, d, 'skill', { by: a.id, pierce: hasEffect(m, 'pierceShield'), flank, eff, guarded: !!stance }) : 0;
  if (lands && reaction && aura) react(s, ev, a, t, reaction, aura, n);
  else if (lands && m.element !== 'neutral' && !t.fainted) setMark(ev, t, m.element, MARK_TURNS);
  if (eaten) heal(s, ev, t, n);
  if (bounced && !a.fainted) hurt(s, ev, a, n * COUNTER_REFLECT, 'counter', { by: t.id });
  if (stance && t.trait === 'riposte') t.riposte = true;
  if (dealt > 0 && a.trait === 'lifesteal') heal(s, ev, a, dealt * 0.15);
  if (!melee) return;
  if (t.trait === 'thorns' && dealt > 0) hurt(s, ev, a, dealt * 0.15, 'thorns', { by: t.id, pierce: true });
  if (stance === 'guard' && !t.fainted && !a.fainted) hurt(s, ev, a, counterHit(t, a, GUARD_COUNTER), 'counter', { by: t.id });
}

function setMark(ev: TacticsEvent[] | null, t: TacticsUnit, element: Element | null, turns = 0) {
  if (t.mark === element && (!element || t.markTurns >= turns)) return;
  t.mark = element;
  t.markTurns = element ? turns : 0;
  emit(ev, { k: 'mark', unit: t.id, element });
}

/// foes standing next to a unit
function besides(s: TacticsState, t: TacticsUnit): TacticsUnit[] {
  return ORTH.map(([dx, dy]) => unitAt(s, t.x + dx, t.y + dy)).filter((o): o is TacticsUnit => !!o && o.side === t.side);
}

/// what a reaction does beyond its damage multiplier; `n` is the hit before Guard
function react(s: TacticsState, ev: TacticsEvent[] | null, a: TacticsUnit, t: TacticsUnit, r: ReactionId, aura: Element, n: number) {
  switch (r) {
    case 'electrocharge':
      for (const o of besides(s, t)) hurt(s, ev, o, n * ARC, 'reaction', { by: a.id });
      break;
    case 'overload':
      for (const o of besides(s, t)) hurt(s, ev, o, n * BLAST, 'reaction', { by: a.id });
      if (!t.fainted) knock(s, ev, t, Math.sign(t.x - a.x), Math.sign(t.y - a.y), 1);
      break;
    case 'freeze':
      if (!t.fainted && t.trait !== 'immunity') {
        t.status = 'root';
        t.statusTurns = 1;
        emit(ev, { k: 'status', unit: t.id, status: 'root', turns: 1 });
      }
      break;
    case 'superconduct':
      inflict(ev, t, 'corrode', 2);
      break;
    case 'wildfire':
      inflict(ev, t, 'burn', 2);
      break;
    case 'swirl':
      for (const o of besides(s, t)) {
        hurt(s, ev, o, n * SWIRL_SPLASH, 'reaction', { by: a.id });
        if (!o.fainted) setMark(ev, o, aura, MARK_TURNS);
      }
      break;
    case 'crystallize':
      if (!a.fainted) {
        a.shield = Math.max(a.shield, Math.floor(a.maxHp * CRYSTAL_SHIELD));
        emit(ev, { k: 'status', unit: a.id, shield: a.shield });
      }
      break;
    case 'bloom':
      heal(s, ev, a, a.maxHp * BLOOM_HEAL);
      break;
    case 'conduct':
      inflict(ev, t, 'shock', 2);
      break;
    case 'blight':
      inflict(ev, t, 'poison', 2);
      break;
    case 'haunt': {
      const n = Math.min(HAUNT_DRAIN, s.energy[t.side]);
      if (n) {
        addEnergy(s, ev, t.side, -n);
        addEnergy(s, ev, a.side, n);
      }
      break;
    }
    default:
      break;
  }
}

function knock(s: TacticsState, ev: TacticsEvent[] | null, t: TacticsUnit, dx: number, dy: number, n: number) {
  for (let i = 0; i < n && !t.fainted; i++) {
    const x = t.x + dx;
    const y = t.y + dy;
    if (open(s, x, y)) {
      emit(ev, { k: 'knockback', unit: t.id, from: [t.x, t.y], to: [x, y] });
      t.x = x;
      t.y = y;
      continue;
    }
    const o = inside(x, y) ? unitAt(s, x, y) : undefined;
    emit(ev, { k: 'collision', unit: t.id, with: o?.id ?? null, at: [x, y] });
    hurt(s, ev, t, t.maxHp * COLLISION, 'collision', { pierce: true });
    if (o) hurt(s, ev, o, o.maxHp * COLLISION, 'collision', { pierce: true });
    return;
  }
}

function inflict(ev: TacticsEvent[] | null, t: TacticsUnit, status: StatusId, turns: number) {
  if (t.fainted || t.status || t.trait === 'immunity') return;
  t.status = status;
  t.statusTurns = turns;
  emit(ev, { k: 'status', unit: t.id, status, turns });
}

function enterStance(s: TacticsState, ev: TacticsEvent[] | null, u: TacticsUnit, stance: Stance) {
  u.stance = stance;
  emit(ev, { k: 'guard', unit: u.id, stance });
  // only true Guards bank Energy; Mirage and Devour pay for their extra effect instead
  if (stance === 'guard' && u.status !== 'shock' && !s.guardPaid) {
    s.guardPaid = true;
    addEnergy(s, ev, u.side, GUARD_ENERGY);
  }
}

function paint(s: TacticsState, ev: TacticsEvent[] | null, cx: number, cy: number, element: Element, owner: SideId, turns: number) {
  const tiles: Pos[] = [];
  for (let y = cy - 1; y <= cy + 1; y++)
    for (let x = cx - 1; x <= cx + 1; x++) {
      if (!inside(x, y)) continue;
      s.terrain[at(x, y)] = { element, owner, turnsLeft: turns };
      tiles.push([x, y]);
    }
  emit(ev, { k: 'terrain', op: 'paint', element, owner, tiles });
}

// Mapped from battle: status/heal/teamHeal/shield/buff/khi/drain/cleanse/evolve; force = +1 knockback,
// pivot = may still move after acting, spd buff = +1 step, chill = -1 step, shock = no Energy from this unit.
// Not mapped (no switching or global field here): punishSwitch, reflect, repeatable, the field's turn count.
function resolveSkill(s: TacticsState, ev: TacticsEvent[] | null, u: TacticsUnit, m: Move, target: Pos) {
  const side = u.side;
  const [tx, ty] = target;
  const shape = skillShape(m);
  u.facing = facingTo(tx - u.x, ty - u.y, u.facing);
  u.acted = true;
  u.free = hasEffect(m, 'pivot') && !u.moved;
  if (m.cost) addEnergy(s, ev, side, -m.cost);
  if (m.intent === 'ult') s.ultUsed = true;
  emit(ev, { k: 'skill', unit: u.id, move: m.id, target: [tx, ty], tiles: areaOf(s, u, m, target) });
  const energized = u.status !== 'shock';
  if (shape === 'stance') return enterStance(s, ev, u, m.intent as Stance);
  if (shape === 'field') {
    if (m.element !== 'neutral') paint(s, ev, tx, ty, m.element, side, FIELD_TURNS + (u.trait === 'terraformer' ? 2 : 0));
    return;
  }
  const foes =
    shape === 'cone'
      ? coneTiles(u.x, u.y, u.facing).map(([x, y]) => unitAt(s, x, y)).filter((t): t is TacticsUnit => !!t && t.side !== side)
      : shape === 'melee' || shape === 'line' || shape === 'hex'
        ? [unitAt(s, tx, ty)].filter((t): t is TacticsUnit => !!t && t.side !== side)
        : [];
  if (m.power > 0) {
    for (const t of foes) strike(s, ev, u, t, m, shape === 'melee');
    u.riposte = false;
    const shove = (m.intent === 'break' ? 1 : 0) + (hasEffect(m, 'force') ? 1 : 0);
    if (shove) for (const t of foes) knock(s, ev, t, Math.sign(t.x - u.x), Math.sign(t.y - u.y), shove);
  }
  // damaging moves buff the user, like in battle; support moves buff whoever they target
  const allies = shape === 'support' ? [unitAt(s, tx, ty)].filter((a): a is TacticsUnit => !!a && a.side === side) : u.fainted ? [] : [u];
  for (const e of m.effects) {
    switch (e.k) {
      case 'status':
        for (const t of foes) inflict(ev, t, e.status, e.turns);
        break;
      case 'heal':
        for (const a of allies) heal(s, ev, a, a.maxHp * e.pct);
        break;
      case 'teamHeal':
        for (const a of s.units) if (a.side === side && !a.fainted && dist(a, u) <= TEAM_RANGE) heal(s, ev, a, a.maxHp * e.pct);
        break;
      case 'shield':
        for (const a of allies) {
          a.shield = Math.max(a.shield, Math.floor(a.maxHp * e.pct));
          emit(ev, { k: 'status', unit: a.id, shield: a.shield });
        }
        break;
      case 'buff':
        for (const a of allies) {
          const buff = { stat: e.stat, mult: e.mult, turns: e.turns };
          a.buffs.push(buff);
          emit(ev, { k: 'status', unit: a.id, buff: { ...buff } });
        }
        break;
      case 'cleanse':
        for (const a of allies)
          if (a.status) {
            a.status = null;
            a.statusTurns = 0;
            emit(ev, { k: 'status', unit: a.id, status: null });
          }
        break;
      case 'evolve':
        if (!u.evolved && !u.fainted) {
          u.evolved = true;
          u.atk = Math.round(u.atk * e.mult);
          u.def = Math.round(u.def * e.mult);
          u.spd = Math.round(u.spd * e.mult);
          emit(ev, { k: 'status', unit: u.id, evolved: true });
        }
        break;
      case 'khi':
        if (energized) addEnergy(s, ev, side, e.n);
        break;
      case 'drain': {
        const n = Math.min(e.n, s.energy[other(side)]);
        if (n > 0 && foes.some((t) => !t.fainted)) {
          addEnergy(s, ev, other(side), -n);
          addEnergy(s, ev, side, n);
        }
        break;
      }
    }
  }
  if (m.gain && energized && !u.fainted) addEnergy(s, ev, side, m.gain);
}

// ---------- turn flow ----------

function finish(s: TacticsState, ev: TacticsEvent[] | null, winner: 0 | 1 | 2, reason: WinReason) {
  s.winner = winner;
  s.reason = reason;
  emit(ev, { k: 'win', winner, reason });
}

function checkKo(s: TacticsState, ev: TacticsEvent[] | null): boolean {
  if (s.winner !== null) return true;
  const alive = [0, 1].map((side) => s.units.some((u) => u.side === side && !u.fainted));
  if (alive[0] && alive[1]) return false;
  finish(s, ev, alive[0] ? 0 : alive[1] ? 1 : 2, 'ko');
  return true;
}

/// total HP% compared exactly with integers; fainted units count as 0
export function hpLeader(s: TacticsState): 0 | 1 | 2 {
  const hp = [0, 0];
  const max = [0, 0];
  for (const u of s.units) {
    hp[u.side] += u.hp;
    max[u.side] += u.maxHp;
  }
  const a = hp[0] * max[1];
  const b = hp[1] * max[0];
  return a > b ? 0 : b > a ? 1 : 2;
}

function startTurn(s: TacticsState, ev: TacticsEvent[] | null, side: SideId) {
  s.toAct = side;
  s.ultUsed = false;
  s.guardPaid = false;
  for (const u of s.units)
    if (u.side === side) {
      u.moved = false;
      u.acted = false;
      u.free = false;
      u.stance = null;
    }
  if (s.turn > 2) addEnergy(s, ev, side, TURN_ENERGY + (s.altar[side] > 0 ? 1 : 0) + (s.rule === 'rush' ? 1 : 0));
  emit(ev, { k: 'turn', side, turn: s.turn });
}

function endTurn(s: TacticsState, ev: TacticsEvent[] | null) {
  const side = s.toAct;
  // the owner's terrain ticks for whoever stands on it, then ages
  s.terrain.forEach((t, i) => {
    if (!t || t.owner !== side) return;
    const x = i % COLS;
    const y = (i - x) / COLS;
    const u = unitAt(s, x, y);
    if (u) {
      if (t.element === 'fire' && !u.elements.includes('fire')) hurt(s, ev, u, u.maxHp * 0.08, 'terrain', { pierce: true });
      else if (t.element === 'poison' && !u.elements.includes('poison')) hurt(s, ev, u, u.maxHp * 0.06, 'terrain', { pierce: true });
      else if (t.element === 'wood' && u.side === side) heal(s, ev, u, u.maxHp * 0.08);
    }
    if (--t.turnsLeft <= 0) {
      s.terrain[i] = null;
      emit(ev, { k: 'terrain', op: 'expire', element: t.element, owner: t.owner, tiles: [[x, y]] });
    }
  });
  for (const u of s.units) {
    if (u.side !== side || u.fainted) continue;
    const dot = u.status === 'burn' ? 1 / 12 : u.status === 'poison' ? 1 / 10 : u.status === 'root' ? 1 / 16 : 0;
    if (dot) hurt(s, ev, u, u.maxHp * dot, 'status', { pierce: true });
    if (u.status && --u.statusTurns <= 0) {
      u.status = null;
      emit(ev, { k: 'status', unit: u.id, status: null });
    }
    u.buffs = u.buffs.filter((b) => --b.turns > 0);
    if ((s.rule === 'sudden' && s.turn >= SUDDEN_FROM) || (s.rule === 'brawl' && s.turn >= BRAWL_SUDDEN_FROM)) hurt(s, ev, u, u.maxHp * SUDDEN_LOSS, 'status', { pierce: true });
  }
  // marks fade on every turn end, whichever side carries them
  for (const u of s.units) if (!u.fainted && u.mark && --u.markTurns <= 0) setMark(ev, u, null);
  if (checkKo(s, ev)) return;
  // the side about to act scores only if it kept the Altar through the foe's whole turn
  const next = other(side);
  const on = altarCount(s);
  s.altar[next] = s.rule !== 'brawl' && s.turn >= ALTAR_FROM && on[next] > on[side] ? s.altar[next] + 1 : 0;
  emit(ev, { k: 'altar', side: next, streak: s.altar[next] });
  if (s.altar[next] >= ALTAR_TURNS) return finish(s, ev, next, 'altar');
  s.turn++;
  if (s.turn > s.maxTurns) return finish(s, ev, hpLeader(s), 'time');
  startTurn(s, ev, next);
}

function act(s: TacticsState, ev: TacticsEvent[] | null, a: TacticsAction) {
  switch (a.type) {
    case 'end':
      return endTurn(s, ev);
    case 'forfeit':
      return finish(s, ev, other(s.toAct), 'forfeit');
    case 'move': {
      const u = s.units[a.unit];
      applyMove(s, ev, u, routesOf(s, u.id, true).find((r) => samePos(r.to, a.to))!);
      break;
    }
    case 'guard': {
      const u = s.units[a.unit];
      u.acted = true;
      u.free = false;
      enterStance(s, ev, u, 'guard');
      break;
    }
    case 'skill':
      resolveSkill(s, ev, s.units[a.unit], MOVES[a.move], a.target);
      break;
  }
  checkKo(s, ev);
}

/// in-place, unchecked, no auto end of turn: for bots searching ahead
export function simulate(s: TacticsState, a: TacticsAction) {
  act(s, null, a);
}

function illegal(s: TacticsState, side: SideId, a: TacticsAction): string | null {
  if (a.type === 'end') return null;
  if (a.type === 'forfeit') return null;
  const u = s.units[a.unit];
  if (!u || u.side !== side || u.fainted) return 'no such unit';
  if (a.type === 'move') return reachable(s, u.id).some((p) => samePos(p, a.to)) ? null : 'cannot move there';
  if (u.acted) return 'unit already acted';
  if (a.type === 'guard') return null;
  const m = MOVES[a.move];
  if (!m || !u.moves.includes(a.move)) return 'unknown skill';
  if (m.cost > s.energy[side]) return 'not enough Energy';
  if (m.intent === 'ult' && s.ultUsed) return 'one Ultimate per turn';
  return targetsOf(s, u, m).some((p) => samePos(p, a.target)) ? null : 'bad target';
}

/// enough Energy, and not a second Ultimate this turn
export const affordable = (s: TacticsState, m: Move) => m.cost <= s.energy[s.toAct] && !(m.intent === 'ult' && s.ultUsed);

export function legalActions(s: TacticsState, side: SideId): TacticsAction[] {
  if (s.winner !== null || side !== s.toAct) return [];
  const out: TacticsAction[] = [];
  for (const u of s.units) {
    if (u.side !== side || u.fainted) continue;
    for (const to of reachable(s, u.id)) out.push({ type: 'move', unit: u.id, to });
    if (u.acted) continue;
    for (const id of u.moves) {
      const m = MOVES[id];
      if (!m || !affordable(s, m)) continue;
      for (const target of targetsOf(s, u, m)) out.push({ type: 'skill', unit: u.id, move: id, target });
    }
    out.push({ type: 'guard', unit: u.id });
  }
  out.push({ type: 'end' }, { type: 'forfeit' });
  return out;
}

// forfeit is accepted from either side at any time so a room can resolve disconnects
export function applyAction(state: TacticsState, side: SideId, action: TacticsAction): { state: TacticsState; events: TacticsEvent[] } {
  if (state.winner !== null) throw new Error('match is over');
  const s = cloneTactics(state);
  const events: TacticsEvent[] = [];
  if (action.type === 'forfeit') {
    finish(s, events, other(side), 'forfeit');
    return { state: s, events };
  }
  if (side !== s.toAct) throw new Error('not your turn');
  const err = illegal(s, side, action);
  if (err) throw new Error(`illegal ${action.type}: ${err}`);
  act(s, events, action);
  if (s.winner === null && action.type !== 'end' && s.units.every((u) => u.side !== s.toAct || u.fainted || (u.acted && !u.free)))
    endTurn(s, events);
  return { state: s, events };
}

export interface PreviewHit {
  unit: number;
  damage: number;
  heal: number;
  hp: number;
  ko: boolean;
  /// where a knockback leaves it
  to?: Pos;
}

/// predicted outcome of a skill from where the unit stands, without touching the state (exact: no variance)
export function previewSkill(state: TacticsState, unitId: number, moveId: string, target: Pos): { hits: PreviewHit[]; events: TacticsEvent[] } {
  const u0 = state.units[unitId];
  const m = MOVES[moveId];
  if (!u0 || u0.fainted || !m || !u0.moves.includes(moveId) || !targetsOf(state, u0, m).some((p) => samePos(p, target)))
    return { hits: [], events: [] };
  const s = cloneTactics(state);
  const events: TacticsEvent[] = [];
  resolveSkill(s, events, s.units[unitId], m, target);
  const hits = new Map<number, PreviewHit>();
  const hit = (id: number) => {
    let h = hits.get(id);
    if (!h) hits.set(id, (h = { unit: id, damage: 0, heal: 0, hp: s.units[id].hp, ko: s.units[id].fainted }));
    return h;
  };
  for (const e of events) {
    if (e.k === 'damage') hit(e.unit).damage += e.n;
    else if (e.k === 'heal') hit(e.unit).heal += e.n;
    else if (e.k === 'knockback') hit(e.unit).to = e.to;
  }
  return { hits: [...hits.values()], events };
}

export function replayTactics(teams: [Xomu[], Xomu[]], seed: number, log: TacticsLogEntry[], opts: TacticsOpts = {}): TacticsState {
  let s = newTacticsMatch(teams, seed, opts);
  for (const e of log) s = applyAction(s, e.side, e.action).state;
  return s;
}
