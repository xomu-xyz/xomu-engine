import {
  active, applyReplacement, cloneState, legalActions, moveOf, needsReplacement, replacements, step,
  type Action, type BattleState, type Fighter,
} from './battle';
import { effectiveness } from './elements';
import { MOVES } from './moves';
import { randFloat, type Rng } from './rng';

export interface Policy {
  name: string;
  choose(s: BattleState, side: 0 | 1, rng: Rng): Action;
  replace(s: BattleState, side: 0 | 1, rng: Rng): number;
}

const PASS: Action = { type: 'pass' };
const opp = (side: 0 | 1): 0 | 1 => (side === 0 ? 1 : 0);

function bestEff(a: Fighter, t: Fighter): number {
  let best = 0;
  for (const id of a.moves) {
    const m = MOVES[id];
    if (m && m.power > 0) best = Math.max(best, effectiveness(m.element, t.elements));
  }
  return best;
}

function matchup(a: Fighter, t: Fighter): number {
  return bestEff(a, t) - bestEff(t, a);
}

function replaceByMatchup(s: BattleState, side: 0 | 1): number {
  const team = s.sides[side].team;
  const foe = active(s, opp(side));
  let best = -1;
  let score = -Infinity;
  for (const i of replacements(s, side)) {
    const v = matchup(team[i], foe) + 0.3 * (team[i].hp / team[i].maxHp);
    if (v > score) { score = v; best = i; }
  }
  return best;
}

function settle(s: BattleState) {
  for (const side of [0, 1] as const) if (needsReplacement(s, side)) applyReplacement(s, side, replaceByMatchup(s, side));
}

// damage this action would do if the foe stood still
function immediateDamage(s: BattleState, side: 0 | 1, a: Action): number {
  const c = cloneState(s);
  const foe = opp(side);
  const before = active(c, foe).hp;
  const foeIdx = c.sides[foe].active;
  const acts: [Action, Action] = side === 0 ? [a, PASS] : [PASS, a];
  step(c, acts, true);
  return before - c.sides[foe].team[foeIdx].hp;
}

function greedy(s: BattleState, side: 0 | 1, legal: Action[]): Action {
  let best = legal[0];
  let dmg = -1;
  for (const a of legal) {
    if (a.type !== 'move') continue;
    const d = immediateDamage(s, side, a);
    if (d > dmg) { dmg = d; best = a; }
  }
  return best;
}

export const novice: Policy = {
  name: 'novice',
  choose: (s, side) => greedy(s, side, legalActions(s, side)),
  replace: (s, side) => replacements(s, side)[0],
};

export const intermediate: Policy = {
  name: 'intermediate',
  choose(s, side, rng) {
    const legal = legalActions(s, side);
    const me = active(s, side);
    const foe = active(s, opp(side));
    const switches = legal.filter((a): a is Extract<Action, { type: 'switch' }> => a.type === 'switch');
    if (matchup(me, foe) < -0.4 && switches.length && me.lastAction !== 'switch' && randFloat(rng) < 0.6) {
      const team = s.sides[side].team;
      const best = switches.reduce((x, y) => (matchup(team[y.to], foe) > matchup(team[x.to], foe) ? y : x));
      if (matchup(team[best.to], foe) > matchup(me, foe)) return best;
    }
    const foeUlt = foe.moves.some((id) => MOVES[id]?.intent === 'ult' && foe.khi >= MOVES[id].cost);
    const guard = legal.find((a) => a.type === 'guard');
    if (foeUlt && guard && randFloat(rng) < 0.5) return guard;
    // foe cannot guard twice in a row, so break is wasted
    if (foe.lastAction === 'guard') return greedy(s, side, legal.filter((a) => a.type !== 'move' || moveOf(me, a.slot)?.intent !== 'break'));
    return greedy(s, side, legal);
  },
  replace: (s, side) => replaceByMatchup(s, side),
};

function value(s: BattleState, side: 0 | 1): number {
  let v = 0;
  for (const f of s.sides[side].team) if (f.hp > 0) v += 0.35 + 0.65 * (f.hp / f.maxHp) + 0.08 * f.khi;
  const me = active(s, side);
  const foe = active(s, opp(side));
  if (me.hp > 0 && foe.hp > 0) v += 0.12 * matchup(me, foe);
  if (foe.status) v += 0.04;
  return v;
}

export function evaluate(s: BattleState, side: 0 | 1): number {
  if (s.winner !== null) return s.winner === side ? 100 : s.winner === 2 ? 0 : -100;
  return value(s, side) - value(s, opp(side));
}

// average strategy of regret matching on a zero-sum matrix
export function solveMatrix(m: number[][], iters = 200): { row: number[]; col: number[] } {
  const n = m.length;
  const k = m[0].length;
  const rr = new Array(n).fill(0);
  const cr = new Array(k).fill(0);
  const rs = new Array(n).fill(0);
  const cs = new Array(k).fill(0);
  const strat = (reg: number[]) => {
    const pos = reg.map((x) => Math.max(0, x));
    const sum = pos.reduce((a, b) => a + b, 0);
    return sum > 0 ? pos.map((x) => x / sum) : reg.map(() => 1 / reg.length);
  };
  for (let it = 0; it < iters; it++) {
    const r = strat(rr);
    const c = strat(cr);
    for (let i = 0; i < n; i++) rs[i] += r[i];
    for (let j = 0; j < k; j++) cs[j] += c[j];
    const ru = m.map((row) => row.reduce((a, x, j) => a + x * c[j], 0));
    const rev = ru.reduce((a, u, i) => a + u * r[i], 0);
    for (let i = 0; i < n; i++) rr[i] += ru[i] - rev;
    const cu = Array.from({ length: k }, (_, j) => -m.reduce((a, row, i) => a + row[j] * r[i], 0));
    const cev = cu.reduce((a, u, j) => a + u * c[j], 0);
    for (let j = 0; j < k; j++) cr[j] += cu[j] - cev;
  }
  const norm = (xs: number[]) => {
    const total = xs.reduce((a, b) => a + b, 0);
    return xs.map((x) => (x / total < 0.03 ? 0 : x / total));
  };
  return { row: norm(rs), col: norm(cs) };
}

function sample(rng: Rng, p: number[]): number {
  const total = p.reduce((a, b) => a + b, 0);
  let r = randFloat(rng) * total;
  for (let i = 0; i < p.length; i++) if ((r -= p[i]) < 0) return i;
  return p.length - 1;
}

type Cat = 'strike' | 'break' | 'guard' | 'tech' | 'switch';

function catOfId(id: string | null): Cat | null {
  if (!id) return null;
  if (id === 'guard') return 'guard';
  if (id === 'switch') return 'switch';
  const m = MOVES[id];
  if (!m) return null;
  if (m.intent === 'strike' || m.intent === 'ult') return 'strike';
  if (m.intent === 'break') return 'break';
  if (m.intent === 'tech') return 'tech';
  return 'guard';
}

function catOf(s: BattleState, side: 0 | 1, a: Action): Cat {
  if (a.type === 'guard') return 'guard';
  if (a.type === 'switch') return 'switch';
  if (a.type === 'pass') return 'tech';
  return catOfId(active(s, side).moves[a.slot]) ?? 'tech';
}

// one-ply simultaneous search; reads the foe's habits like a strong human
export function expert(noise = 0, model = true): () => Policy {
  return () => {
    const counts: Record<Cat, number> = { strike: 1, break: 1, guard: 1, tech: 1, switch: 1 };
    let seen = 0;
    let prev: { turn: number; active: number } | null = null;
    const observe = (s: BattleState, side: 0 | 1) => {
      const sd = s.sides[opp(side)];
      if (prev && prev.turn === s.turn - 1) {
        const cat = catOfId(sd.team[prev.active].lastAction);
        if (cat) { counts[cat]++; seen++; }
      }
      prev = { turn: s.turn, active: sd.active };
    };
    return {
      name: `expert${noise ? `-${noise}` : ''}${model ? '' : '-nash'}`,
      choose(s, side, rng) {
        observe(s, side);
        const mine = legalActions(s, side);
        if (noise && randFloat(rng) < noise) return mine[Math.floor(randFloat(rng) * mine.length)];
        const foe = opp(side);
        const theirs = legalActions(s, foe);
        const m = mine.map((a) =>
          theirs.map((b) => {
            const c = cloneState(s);
            step(c, side === 0 ? [a, b] : [b, a], true);
            settle(c);
            return evaluate(c, side);
          }),
        );
        const eq = solveMatrix(m);
        if (!model || randFloat(rng) < 0.25) return mine[sample(rng, eq.row)];
        const cats = theirs.map((b) => catOf(s, foe, b));
        const per = cats.reduce((acc, c) => ({ ...acc, [c]: (acc[c] ?? 0) + 1 }), {} as Record<Cat, number>);
        const habit = cats.map((c) => counts[c] / per[c]);
        const hs = habit.reduce((a, b) => a + b, 0);
        const lam = Math.min(0.8, seen / (seen + 3));
        const q = habit.map((h, j) => lam * (h / hs) + (1 - lam) * eq.col[j]);
        let best = 0;
        let bestV = -Infinity;
        m.forEach((row, i) => {
          const v = row.reduce((acc, x, j) => acc + x * q[j], 0);
          if (v > bestV) { bestV = v; best = i; }
        });
        return mine[best];
      },
      replace: (s, side) => replaceByMatchup(s, side),
    };
  };
}

export const random: Policy = {
  name: 'random',
  choose: (s, side, rng) => {
    const legal = legalActions(s, side);
    return legal[Math.floor(randFloat(rng) * legal.length)];
  },
  replace: (s, side, rng) => {
    const r = replacements(s, side);
    return r[Math.floor(randFloat(rng) * r.length)];
  },
};

export const LADDER: (() => Policy)[] = [() => novice, () => intermediate, expert(0.15), expert(0)];
