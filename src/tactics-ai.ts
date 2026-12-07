import { MOVES } from './moves';
import { randInt, seedRng } from './rng';
import {
  ALTAR_FROM, ALTAR_TURNS, COLS, DIRS, FACINGS, GUARD_CUT, LINE_RANGE, MAX_ENERGY, ROWS, TURN_ENERGY,
  affordable, altarCount, canMove, cloneTactics, coneTiles, hitDamage, legalActions, routesOf, simulate, skillShape, skillTargets,
  type Pos, type SideId, type TacticsAction, type TacticsState, type TacticsUnit,
} from './tactics';

export interface TacticsPolicy {
  name: string;
  choose(s: TacticsState, side: SideId): TacticsAction;
}

const END: TacticsAction = { type: 'end' };
const other = (side: SideId): SideId => (side === 0 ? 1 : 0);
const UNIT = 1;
const HP_W = 1.5;
const ENERGY_W = 0.08;
// threats are guesses: the foe may not focus, so they weigh less than damage already dealt
const EXPOSURE_W = 0.5;
const REPLY_W = 0.8;
const TOP_K = 10;

const unitValue = (u: TacticsUnit, hp = u.hp) => (hp <= 0 ? 0 : UNIT + (HP_W * hp) / u.maxHp);
const nextEnergy = (s: TacticsState, side: SideId) => Math.min(MAX_ENERGY, s.energy[side] + TURN_ENERGY + (s.altar[side] > 0 ? 1 : 0));

/// static score from `side`'s point of view; the drift terms only steer its own units
export function evaluateTactics(s: TacticsState, side: SideId): number {
  if (s.winner !== null) return s.winner === side ? 1000 : s.winner === 2 ? 0 : -1000;
  const foe = other(side);
  let v = ENERGY_W * (s.energy[side] - s.energy[foe]);
  const foes = s.units.filter((u) => u.side === foe && !u.fainted);
  const on = altarCount(s);
  let mineOn = on[side] > on[foe];
  let foeOn = on[foe] > on[side];
  for (const u of s.units) {
    if (u.fainted) continue;
    const mine = u.side === side;
    let x = unitValue(u) + (0.5 * u.shield) / u.maxHp + 0.05 * u.buffs.length - (u.status ? 0.1 : 0);
    if (mine) {
      const altar = Math.min(Math.abs(u.x - 2), Math.abs(u.x - 3)) + Math.abs(u.y - 3);
      const near = foes.reduce((d, f) => Math.min(d, Math.abs(f.x - u.x) + Math.abs(f.y - u.y)), 99);
      x -= 0.06 * altar + 0.04 * Math.min(near, 10);
    }
    v += mine ? x : -x;
  }
  // the foe scores if it still holds when our turn ends, and a third straight hold wins, so treat
  // that like a loss; our own hold only counts if it survives their turn. A dormant Altar is just a good spot
  if (s.turn < ALTAR_FROM - 1) mineOn = foeOn = false;
  if (mineOn) v += 0.6 * (s.altar[side] + 1);
  if (foeOn) v -= s.altar[foe] >= ALTAR_TURNS - 1 ? 50 : 0.6 * (s.altar[foe] + 1);
  return v;
}

interface Attack {
  cost: number;
  cover: Uint8Array;
  est: Map<number, number>;
}

interface Threat {
  id: number;
  attacks: Attack[];
}

// where each foe could strike next turn with each affordable attack, and how hard
function threats(s: TacticsState, side: SideId): Threat[] {
  const foe = other(side);
  const energy = nextEnergy(s, foe);
  const out: Threat[] = [];
  for (const e of s.units) {
    if (e.side !== foe || e.fainted) continue;
    const spots: Pos[] = [[e.x, e.y], ...routesOf(s, e.id, true).map((r) => r.to)];
    const attacks: Attack[] = [];
    for (const id of e.moves) {
      const m = MOVES[id];
      if (!m || m.power <= 0 || m.cost > energy) continue;
      const cover = new Uint8Array(COLS * ROWS);
      const mark = (x: number, y: number) => {
        if (x >= 0 && x < COLS && y >= 0 && y < ROWS) cover[y * COLS + x] = 1;
      };
      const shape = skillShape(m);
      for (const [x, y] of spots) {
        if (shape === 'cone') for (const f of FACINGS) for (const [cx, cy] of coneTiles(x, y, f)) mark(cx, cy);
        else for (const f of FACINGS) for (let k = 1; k <= (shape === 'line' ? LINE_RANGE : 1); k++) mark(x + DIRS[f][0] * k, y + DIRS[f][1] * k);
      }
      const est = new Map<number, number>();
      for (const u of s.units)
        if (u.side === side && !u.fainted) est.set(u.id, hitDamage(s, e.id, u.id, id, [u.x + DIRS[u.facing][0], u.y + DIRS[u.facing][1]]));
      attacks.push({ cost: m.cost, cover, est });
    }
    if (attacks.length) out.push({ id: e.id, attacks });
  }
  return out;
}

function lossOf(u: TacticsUnit, hp: number, dmg: number): number {
  return unitValue(u, hp) - unitValue(u, hp - Math.min(hp, Math.max(0, dmg - u.shield)));
}

// each foe spends its Energy on its single best hit, in unit order
function exposure(s: TacticsState, side: SideId, threat: Threat[]): number {
  let energy = nextEnergy(s, other(side));
  const mine = s.units.filter((u) => u.side === side && !u.fainted);
  const hp = new Map(mine.map((u) => [u.id, u.hp]));
  let total = 0;
  for (const t of threat) {
    if (s.units[t.id].fainted) continue;
    let best = 0;
    let pick: { cost: number; id: number; d: number } | null = null;
    for (const a of t.attacks) {
      if (a.cost > energy) continue;
      for (const u of mine) {
        if (!a.cover[u.y * COLS + u.x]) continue;
        const d = (a.est.get(u.id) ?? 0) * (u.stance ? GUARD_CUT : 1);
        const v = lossOf(u, hp.get(u.id)!, d) - ENERGY_W * a.cost;
        if (v > best) {
          best = v;
          pick = { cost: a.cost, id: u.id, d };
        }
      }
    }
    if (!pick) continue;
    energy -= pick.cost;
    hp.set(pick.id, hp.get(pick.id)! - pick.d);
    total += best;
  }
  return total * EXPOSURE_W;
}

// 1-ply: each foe in turn takes its single best hit against what is left of us
function replyLoss(s: TacticsState, side: SideId): number {
  const foe = other(side);
  let energy = nextEnergy(s, foe);
  const hp = new Map<number, number>();
  for (const u of s.units) if (u.side === side && !u.fainted) hp.set(u.id, u.hp);
  let total = 0;
  for (const e of s.units) {
    if (e.side !== foe || e.fainted) continue;
    const home: Pos = [e.x, e.y];
    let best = 0;
    let pick: { cost: number; hits: [number, number][] } | null = null;
    for (const [x, y] of [home, ...routesOf(s, e.id, true).map((r) => r.to)]) {
      // scratch move on a state we own; restored below
      e.x = x;
      e.y = y;
      for (const id of e.moves) {
        const m = MOVES[id];
        if (!m || m.power <= 0 || m.cost > energy) continue;
        const shape = skillShape(m);
        for (const t of skillTargets(s, e.id, id)) {
          const victims = shape === 'cone'
            ? coneTiles(x, y, t[0] > x ? 'right' : t[0] < x ? 'left' : t[1] > y ? 'down' : 'up')
                .map(([cx, cy]) => s.units.find((u) => !u.fainted && u.side === side && u.x === cx && u.y === cy))
            : [s.units.find((u) => !u.fainted && u.side === side && u.x === t[0] && u.y === t[1])];
          let v = -ENERGY_W * m.cost;
          const hits: [number, number][] = [];
          for (const u of victims) {
            if (!u) continue;
            const left = hp.get(u.id) ?? 0;
            if (left <= 0) continue;
            let d = hitDamage(s, e.id, u.id, id);
            if (u.stance && m.intent !== 'break') d *= GUARD_CUT;
            v += lossOf(u, left, d);
            d = Math.min(left, Math.max(0, d - u.shield));
            hits.push([u.id, d]);
          }
          if (v > best) {
            best = v;
            pick = { cost: m.cost, hits };
          }
        }
      }
    }
    e.x = home[0];
    e.y = home[1];
    if (!pick) continue;
    energy -= pick.cost;
    for (const [id, d] of pick.hits) hp.set(id, (hp.get(id) ?? 0) - d);
    total += best;
  }
  return total * REPLY_W;
}

function actsFor(s: TacticsState, u: TacticsUnit): TacticsAction[] {
  const out: TacticsAction[] = [];
  for (const id of u.moves) {
    const m = MOVES[id];
    if (!m || !affordable(s, m)) continue;
    for (const target of skillTargets(s, u.id, id)) out.push({ type: 'skill', unit: u.id, move: id, target });
  }
  out.push({ type: 'guard', unit: u.id });
  return out;
}

interface Cand {
  score: number;
  action: TacticsAction;
  after: TacticsState;
}

// plans one unit at a time (move then act) and returns that plan's first step
function think(s: TacticsState, side: SideId, level: 1 | 2): TacticsAction {
  if (s.winner !== null || s.toAct !== side) return END;
  const threat = threats(s, side);
  const judge = (x: TacticsState) => evaluateTactics(x, side) - exposure(x, side, threat);
  const cands: Cand[] = [];
  const add = (action: TacticsAction, after: TacticsState) => cands.push({ score: judge(after), action, after });
  for (const u of s.units) {
    if (u.side !== side || u.fainted) continue;
    const starts: [TacticsAction | null, TacticsState][] = [[null, s]];
    if (canMove(u))
      for (const r of routesOf(s, u.id)) {
        const mv: TacticsAction = { type: 'move', unit: u.id, to: r.to };
        const s1 = cloneTactics(s);
        simulate(s1, mv);
        starts.push([mv, s1]);
        add(mv, s1);
      }
    if (u.acted) continue;
    for (const [mv, s1] of starts)
      for (const a of actsFor(s1, s1.units[u.id])) {
        const s2 = cloneTactics(s1);
        simulate(s2, a);
        add(mv ?? a, s2);
      }
  }
  if (!cands.length) return END;
  cands.sort((a, b) => b.score - a.score);
  let pool = cands;
  let baseline = judge(s);
  if (level === 2) {
    const deep = (x: TacticsState) => evaluateTactics(x, side) - (x.winner === null ? replyLoss(x, side) : 0);
    pool = cands.slice(0, TOP_K).map((c) => ({ ...c, score: deep(c.after) }));
    pool.sort((a, b) => b.score - a.score);
    baseline = deep(cloneTactics(s));
  }
  return pool[0].score > baseline + 1e-9 ? pool[0].action : END;
}

/// 0 random legal (never forfeits), 1 greedy, 2 greedy with a 1-ply check of the foe's reply
export function tacticsBot(level: 0 | 1 | 2, seed = 1): TacticsPolicy {
  if (level === 0) {
    const rng = seedRng(seed);
    return {
      name: 'random',
      choose(s, side) {
        const legal = legalActions(s, side).filter((a) => a.type !== 'forfeit');
        return legal.length ? legal[randInt(rng, legal.length)] : END;
      },
    };
  }
  return { name: level === 1 ? 'greedy' : 'lookahead', choose: (s, side) => think(s, side, level) };
}
