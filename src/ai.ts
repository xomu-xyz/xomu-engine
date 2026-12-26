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
