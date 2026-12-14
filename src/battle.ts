import { STRONG, effectiveness, generates, type Element } from './elements';
import { GUARD, MOVES, STANCES, effect, hasEffect, type Intent, type Move, type StatKey, type StatusId } from './moves';
import { randFloat, seedRng, type Rng } from './rng';
import { finalStats, type ArchetypeId, type Xomu } from './species';
import { TRAITS, type TraitId } from './traits';
import type { RuleOverrides } from './rules';

export const MAX_KHI = 5;
export const START_KHI = 1;
// the strike / break / guard triangle
export const GUARD_ULT = 0.3;
export const GUARD_KHI = 2;
/// a Strike into Counter is dodged and this share of it comes back, in every mode
export const COUNTER_REFLECT = 0.8;
export const BREAK_VS_GUARD = 2;
export const BREAK_INTERRUPTED = 0.5;

export interface Fighter {
  name: string;
  speciesId: string;
  elements: Element[];
  archetype: ArchetypeId;
  maxHp: number;
  hp: number;
  atk: number;
  def: number;
  spd: number;
  moves: string[];
  khi: number;
  status: StatusId | null;
  statusTurns: number;
  buffs: { stat: StatKey; mult: number; turns: number }[];
  shield: number;
  evolved: boolean;
  lastAction: string | null;
  stunned: boolean;
  stunNext: boolean;
  trait: TraitId | null;
  counterReady: boolean;
  sturdyUsed: boolean;
  // which move slots and whether the trait have been shown to the foe
  revealed: boolean[];
  traitRevealed: boolean;
}

export interface Side {
  team: Fighter[];
  active: number;
  switchedIn: boolean;
  leaderBonus: number;
}

export interface BattleEvent {
  turn: number;
  side: 0 | 1;
  kind: 'move' | 'damage' | 'switch' | 'faint' | 'status' | 'field' | 'heal' | 'blocked' | 'countered' | 'absorbed' | 'stun' | 'evolve' | 'trait';
  text?: string;
  n?: number;
  who?: string;
  move?: string;
}

export interface BattleState {
  turn: number;
  maxTurns: number;
  sides: [Side, Side];
  field: { element: Element; turns: number } | null;
  rng: Rng;
  winner: 0 | 1 | 2 | null; // 2 = draw
  log: BattleEvent[] | null;
  /// balance overrides (see rules.ts), set only by an internal tuner not in this repo
  rules?: RuleOverrides;
}

export type Action =
  | { type: 'move'; slot: number; pivotTo?: number }
  | { type: 'guard' }
  | { type: 'switch'; to: number }
  | { type: 'pass' };

interface Ctx {
  action: Action;
  actor: number;
  move: Move | null;
  stance: Intent | null;
  hitByStrike: boolean;
  guardPaid: boolean;
}

export function makeFighter(x: Xomu, o?: RuleOverrides): Fighter {
  const s = finalStats(x, o);
  return {
    name: x.species.name, speciesId: x.species.id, elements: x.species.elements, archetype: x.species.archetype,
    maxHp: s.hp, hp: s.hp, atk: s.atk, def: s.def, spd: s.spd, moves: x.moves,
    khi: (o?.startKhi ?? START_KHI) + (x.trait === 'head_start' ? 1 : 0),
    status: null, statusTurns: 0, buffs: [], shield: 0, evolved: false, lastAction: null, stunned: false, stunNext: false,
    trait: x.trait ?? null, counterReady: false, sturdyUsed: false,
    revealed: x.moves.map(() => false), traitRevealed: false,
  };
}

export function createBattle(
  teams: [Xomu[], Xomu[]], seed: number, opts: { log?: boolean; maxTurns?: number; rules?: RuleOverrides } = {},
): BattleState {
  const rules = opts.rules;
  for (const i of [0, 1]) if (!teams[i]?.length) throw new Error(`side ${i} needs at least one Xomu`);
  return {
    turn: 1,
    maxTurns: opts.maxTurns ?? 30,
    sides: [0, 1].map((i) => ({ team: teams[i].map((x) => makeFighter(x, rules)), active: 0, switchedIn: false, leaderBonus: 0 })) as [Side, Side],
    field: null,
    rng: seedRng(seed),
    winner: null,
    log: opts.log ? [] : null,
    // the key only exists when overrides were given, so shipped states keep their exact shape
    ...(rules ? { rules } : {}),
  };
}

export function cloneState(s: BattleState): BattleState {
  return {
    turn: s.turn,
    maxTurns: s.maxTurns,
    sides: s.sides.map((sd) => ({
      team: sd.team.map((f) => ({ ...f, buffs: f.buffs.map((b) => ({ ...b })), revealed: [...f.revealed] })),
      active: sd.active,
      switchedIn: sd.switchedIn,
      leaderBonus: sd.leaderBonus,
    })) as [Side, Side],
    field: s.field ? { ...s.field } : null,
    rng: [...s.rng] as Rng,
    winner: s.winner,
    log: null,
    ...(s.rules ? { rules: s.rules } : {}),
  };
}

export const active = (s: BattleState, side: 0 | 1): Fighter => s.sides[side].team[s.sides[side].active];
const other = (side: 0 | 1): 0 | 1 => (side === 0 ? 1 : 0);

function emit(s: BattleState, side: 0 | 1, kind: BattleEvent['kind'], text?: string, n?: number, who?: string, move?: string) {
  s.log?.push({ turn: s.turn, side, kind, text, n, who, move });
}

export function reveal(f: Fighter, moveId: string) {
  const i = f.moves.indexOf(moveId);
  if (i >= 0) f.revealed[i] = true;
}

export function moveOf(f: Fighter, slot: number): Move | null {
  const id = f.moves[slot];
  return id ? MOVES[id] ?? null : null;
}

function bench(s: BattleState, side: 0 | 1): number[] {
  const sd = s.sides[side];
  return sd.team.map((f, i) => (i !== sd.active && f.hp > 0 ? i : -1)).filter((i) => i >= 0);
}

export function stanceAllowed(f: Fighter, m: Move): boolean {
  if (f.stunned) return false;
  if (hasEffect(m, 'repeatable')) return true;
  return f.lastAction !== m.id && !(m.intent === 'guard' && f.lastAction === 'guard');
}

export function legalActions(s: BattleState, side: 0 | 1): Action[] {
  const f = active(s, side);
  const out: Action[] = [];
  const free = bench(s, side);
  f.moves.forEach((id, slot) => {
    const m = MOVES[id];
    if (!m || f.khi < m.cost) return;
    if (STANCES.includes(m.intent) && !stanceAllowed(f, m)) return;
    if (hasEffect(m, 'evolve') && f.evolved) return;
    if (hasEffect(m, 'pivot') && free.length) free.forEach((to) => out.push({ type: 'move', slot, pivotTo: to }));
    else out.push({ type: 'move', slot });
  });
  if (stanceAllowed(f, GUARD)) out.push({ type: 'guard' });
  if (f.status !== 'root') free.forEach((to) => out.push({ type: 'switch', to }));
  if (!out.length) out.push({ type: 'pass' });
  return out;
}

export function sameAction(a: Action, b: Action): boolean {
  switch (a.type) {
    case 'move': return b.type === 'move' && a.slot === b.slot && a.pivotTo === b.pivotTo;
    case 'switch': return b.type === 'switch' && a.to === b.to;
    default: return a.type === b.type;
  }
}

export function isLegal(s: BattleState, side: 0 | 1, a: Action): boolean {
  if (a.type === 'pass') return true;
  return legalActions(s, side).some((b) => sameAction(a, b));
}

export function buffMult(f: Fighter, stat: StatKey): number {
  let m = 1;
  for (const b of f.buffs) if (b.stat === stat) m *= b.mult;
  return m;
}

export function effSpeed(s: Pick<BattleState, 'field'>, f: Fighter): number {
  let v = f.spd * buffMult(f, 'spd');
  if (f.status === 'chill') v *= 0.65;
  if (f.status === 'shock') v *= 0.9;
  if (f.status === 'soak') v *= 0.8;
  if (s.field?.element === 'ice' && !f.elements.includes('ice')) v *= 0.8;
  if (f.trait === 'swift') v *= 1.1;
  return v;
}

export function priorityOf(s: Pick<BattleState, 'field'>, f: Fighter, m: Move): number {
  const quick = f.trait === 'first_strike' && m.intent === 'strike' && m.cost === 0 ? 1 : 0;
  return m.priority + quick + (s.field?.element === 'wind' && m.element === 'wind' ? 1 : 0);
}

function fieldMult(s: Pick<BattleState, 'field' | 'rules'>, m: Move): number {
  const fe = s.field?.element;
  if (!fe || m.element === 'neutral') return 1;
  if (m.element === fe) return s.rules?.fieldBoost ?? 1.3;
  if (fe === 'water' && m.element === 'thunder') return 1.2;
  if (STRONG[fe].includes(m.element)) return 0.8;
  return 1;
}

/// `max` is the Energy cap; only the internal balance tuner passes a different one
export function gainKhi(f: Fighter, n: number, max = MAX_KHI) {
  if (f.status === 'shock' && n > 0) return;
  f.khi = Math.max(0, Math.min(max, f.khi + n));
}

function heal(s: BattleState, side: 0 | 1, f: Fighter, amount: number) {
  const before = f.hp;
  f.hp = Math.min(f.maxHp, f.hp + Math.floor(amount));
  if (f.hp > before) emit(s, side, 'heal', f.name, f.hp - before);
}

function hurt(s: BattleState, side: 0 | 1, f: Fighter, dmg: number, pierce = false) {
  let d = Math.max(0, Math.floor(dmg));
  if (!pierce && f.shield > 0) {
    const absorbed = Math.min(f.shield, d);
    f.shield -= absorbed;
    d -= absorbed;
  }
  f.hp = Math.max(0, f.hp - d);
  emit(s, side, 'damage', f.name, d);
  if (f.hp === 0) {
    emit(s, side, 'faint', f.name);
    if (f.trait === 'legacy') s.sides[side].leaderBonus = 2;
  }
}

function traitFired(s: BattleState, side: 0 | 1, f: Fighter) {
  f.traitRevealed = true;
  emit(s, side, 'trait', TRAITS.find((t) => t.id === f.trait)?.name ?? '', undefined, f.name);
}

export function calcDamage(s: BattleState, atkSide: 0 | 1, a: Fighter, t: Fighter, m: Move): number {
  return rollDamage(s, a, t, m, s.sides[other(atkSide)].switchedIn);
}

/// one damage roll; `foeSwitched` says whether the target just came in (for punishSwitch)
export function rollDamage(s: Pick<BattleState, 'field' | 'rng' | 'rules'>, a: Fighter, t: Fighter, m: Move, foeSwitched: boolean): number {
  const o = s.rules;
  let atk = a.atk * buffMult(a, 'atk');
  if (a.status === 'burn') atk *= 0.85;
  let def = t.def * buffMult(t, 'def');
  if (t.status === 'corrode') def *= 0.8;
  let mult = effectiveness(m.element, t.elements, o) * fieldMult(s, m);
  if (o?.elementPower && m.element !== 'neutral') mult *= o.elementPower[m.element] ?? 1;
  if (m.element !== 'neutral' && a.elements.includes(m.element)) {
    mult *= a.trait === 'attunement' ? (o?.stab === undefined ? 1.35 : o.stab + 0.15) : o?.stab ?? 1.2;
  } else if (m.element !== 'neutral' && a.trait === 'versatile') mult *= 1.15;
  if (a.trait === 'berserk' && a.hp < a.maxHp * 0.35) mult *= 1.3;
  if (a.trait === 'terraformer' && s.field?.element === m.element) mult *= 1.1;
  if (a.trait === 'executioner' && t.hp < t.maxHp * 0.4) mult *= 1.25;
  if (a.trait === 'focus' && m.intent === 'ult') mult *= 1.25;
  if (a.trait === 'ambusher' && foeSwitched) mult *= 1.15;
  if (a.counterReady) mult *= 1.3;
  if (t.status === 'soak' && m.element === 'thunder') mult *= 1.3;
  if (a.status === 'chill') mult *= 0.9;
  if (a.status === 'blind') mult *= 0.75;
  const ps = effect(m, 'punishSwitch');
  if (ps && foeSwitched) mult *= ps.mult;
  const variance = 0.95 + randFloat(s.rng) * 0.1;
  // sqrt damps stat gaps so reads matter more than numbers
  return Math.max(1, Math.floor(m.power * Math.sqrt(atk / def) * (o?.damageScale ?? 2) * mult * variance));
}

function doSwitch(s: BattleState, side: 0 | 1, to: number) {
  const sd = s.sides[side];
  const out = sd.team[sd.active];
  const inn = sd.team[to];
  if (out.trait === 'regenerate' && out.hp > 0) heal(s, side, out, out.maxHp / 10);
  sd.active = to;
  sd.switchedIn = true;
  inn.lastAction = null;
  emit(s, side, 'switch', inn.name);
  const cap = s.rules?.maxKhi ?? MAX_KHI;
  if (generates(out.elements, inn.elements)) gainKhi(inn, 1, cap);
  if (inn.trait === 'momentum') gainKhi(inn, 1, cap);
  if (sd.leaderBonus) {
    gainKhi(inn, sd.leaderBonus, cap);
    sd.leaderBonus = 0;
  }
}

function bestByLowestHp(s: BattleState, side: 0 | 1): number {
  const team = s.sides[side].team;
  return bench(s, side).sort((a, b) => team[a].hp / team[a].maxHp - team[b].hp / team[b].maxHp || a - b)[0];
}

function execute(s: BattleState, side: 0 | 1, ctx: Ctx, opp: Ctx) {
  const sd = s.sides[side];
  const a = sd.team[ctx.actor];
  const m = ctx.move!;
  a.khi -= m.cost;
  a.lastAction = m.id;
  reveal(a, m.id);
  emit(s, side, 'move', m.name, undefined, a.name, m.id);
  const tSide = other(side);
  const t = active(s, tSide);
  const tStance = opp.actor === s.sides[tSide].active ? opp.stance : null;
  const o = s.rules;
  const cap = o?.maxKhi ?? MAX_KHI;

  if (m.power > 0 && t.hp > 0) {
    let dmg = calcDamage(s, side, a, t, m);
    const blows = m.intent === 'strike' || m.intent === 'ult';
    if (m.intent === 'break' && ctx.hitByStrike) dmg *= o?.breakInterrupted ?? BREAK_INTERRUPTED;
    let hits = true;
    if (tStance === 'guard') {
      if (blows) {
        const full = dmg;
        dmg *= m.intent === 'ult' ? o?.guardUlt ?? GUARD_ULT : a.trait === 'piercing' ? 0.25 : 0;
        emit(s, tSide, 'blocked', t.name);
        if (!opp.guardPaid) { gainKhi(t, o?.guardKhi ?? GUARD_KHI, cap); opp.guardPaid = true; }
        if (t.trait === 'riposte' && !t.counterReady) { t.counterReady = true; traitFired(s, tSide, t); }
        const refl = opp.move ? effect(opp.move, 'reflect') : undefined;
        if (refl) hurt(s, side, a, full * refl.pct);
      } else if (m.intent === 'break') {
        dmg *= o?.breakVsGuard ?? BREAK_VS_GUARD;
        if (t.trait === 'unshakable') traitFired(s, tSide, t);
        else {
          t.stunNext = true;
          gainKhi(t, -1, cap);
          emit(s, tSide, 'stun', t.name);
        }
      }
    } else if (tStance === 'counter') {
      if (blows) {
        emit(s, tSide, 'countered', t.name);
        hurt(s, side, a, dmg * (o?.counterReflect ?? COUNTER_REFLECT));
        hits = false;
      } else dmg *= 1.3;
    } else if (tStance === 'absorb' && effectiveness(m.element, t.elements, o) > 1) {
      emit(s, tSide, 'absorbed', t.name);
      heal(s, tSide, t, dmg);
      hits = false;
    }
    if (hits) {
      const pierce = hasEffect(m, 'pierceShield');
      const cover = pierce ? 0 : t.shield;
      if (t.trait === 'last_stand' && !t.sturdyUsed && t.hp === t.maxHp && dmg >= t.hp + cover) {
        dmg = t.hp + cover - 1;
        t.sturdyUsed = true;
        traitFired(s, tSide, t);
      }
      const before = t.hp;
      hurt(s, tSide, t, dmg, pierce);
      const dealt = before - t.hp;
      if (blows) opp.hitByStrike = true;
      if (a.trait === 'lifesteal' && dealt > 0 && a.hp > 0) heal(s, side, a, dealt * 0.15);
      if (t.trait === 'thorns' && blows && dealt > 0 && a.hp > 0) hurt(s, side, a, dealt * 0.15, true);
    }
    a.counterReady = false;
  }
  if (a.hp > 0) gainKhi(a, m.gain, cap);

  for (const e of m.effects) {
    switch (e.k) {
      case 'status':
        if (t.hp > 0 && t.status === null && t.trait !== 'immunity') {
          t.status = e.status;
          t.statusTurns = e.turns;
          emit(s, tSide, 'status', e.status);
        }
        break;
      case 'field':
        if (m.element !== 'neutral') {
          s.field = { element: m.element, turns: a.trait === 'terraformer' ? e.turns + 2 : e.turns };
          emit(s, side, 'field', m.element);
        }
        break;
      case 'heal':
        if (a.hp > 0) heal(s, side, a, a.maxHp * e.pct);
        break;
      case 'teamHeal':
        sd.team.forEach((f) => f.hp > 0 && heal(s, side, f, f.maxHp * e.pct));
        break;
      case 'shield':
        a.shield = Math.max(a.shield, Math.floor(a.maxHp * e.pct));
        break;
      case 'buff':
        a.buffs.push({ stat: e.stat, mult: e.mult, turns: e.turns });
        break;
      case 'khi':
        gainKhi(a, e.n, cap);
        break;
      case 'drain': {
        const n = Math.min(e.n, t.khi);
        if (t.hp > 0 && n > 0) {
          t.khi -= n;
          gainKhi(a, n, cap);
        }
        break;
      }
      case 'cleanse':
        a.status = null;
        a.statusTurns = 0;
        break;
      case 'evolve':
        if (!a.evolved) {
          a.evolved = true;
          a.atk = Math.round(a.atk * e.mult);
          a.def = Math.round(a.def * e.mult);
          a.spd = Math.round(a.spd * e.mult);
          emit(s, side, 'evolve', a.name);
        }
        break;
      case 'force':
        if (t.hp > 0 && bench(s, tSide).length) doSwitch(s, tSide, bestByLowestHp(s, tSide));
        break;
      case 'pivot': {
        const free = bench(s, side);
        if (a.hp > 0 && free.length) {
          const to = ctx.action.type === 'move' && ctx.action.pivotTo !== undefined && free.includes(ctx.action.pivotTo)
            ? ctx.action.pivotTo : free[0];
          doSwitch(s, side, to);
        }
        break;
      }
    }
  }
}

function endOfTurn(s: BattleState) {
  for (const side of [0, 1] as const) {
    const f = active(s, side);
    if (f.hp > 0) {
      const dot = f.status === 'burn' ? 1 / 12 : f.status === 'poison' ? 1 / 10 : f.status === 'root' ? 1 / 16 : 0;
      if (dot) hurt(s, side, f, f.maxHp * dot, true);
      if (s.field?.element === 'wood' && f.hp > 0) heal(s, side, f, f.maxHp / 16);
      if (s.field?.element === 'earth' && f.hp > 0 && !f.elements.some((e) => e === 'earth' || e === 'metal'))
        hurt(s, side, f, f.maxHp / 16, true);
      // Miasma: everything but poison types chokes a little each turn
      if (s.field?.element === 'poison' && f.hp > 0 && !f.elements.includes('poison')) hurt(s, side, f, f.maxHp / 20, true);
    }
    if (f.status && --f.statusTurns <= 0) f.status = null;
    f.buffs = f.buffs.filter((b) => --b.turns > 0);
    f.stunned = f.stunNext;
    f.stunNext = false;
  }
  if (s.field && --s.field.turns <= 0) s.field = null;

  const alive = s.sides.map((sd) => sd.team.filter((f) => f.hp > 0).length);
  if (!alive[0] && !alive[1]) s.winner = 2;
  else if (!alive[0]) s.winner = 1;
  else if (!alive[1]) s.winner = 0;
  s.turn++;
  if (s.winner === null && s.turn > s.maxTurns) {
    const frac = s.sides.map((sd) => sd.team.reduce((x, f) => x + f.hp / f.maxHp, 0));
    s.winner = frac[0] > frac[1] ? 0 : frac[1] > frac[0] ? 1 : 2;
  }
}

export function needsReplacement(s: BattleState, side: 0 | 1): boolean {
  return s.winner === null && active(s, side).hp === 0 && bench(s, side).length > 0;
}

export function replacements(s: BattleState, side: 0 | 1): number[] {
  return bench(s, side);
}

export function applyReplacement(s: BattleState, side: 0 | 1, to: number) {
  if (!needsReplacement(s, side) || !bench(s, side).includes(to)) throw new Error('bad replacement');
  doSwitch(s, side, to);
  s.sides[side].switchedIn = false;
}

// resolves one simultaneous turn in place; trusted skips legality checks
export function step(s: BattleState, actions: [Action, Action], trusted = false) {
  if (s.winner !== null) return;
  const ctx = ([0, 1] as const).map((side): Ctx => {
    const legal = trusted || isLegal(s, side, actions[side]);
    const action = legal ? actions[side] : { type: 'pass' as const };
    const f = active(s, side);
    let move: Move | null = null;
    if (action.type === 'move') move = moveOf(f, action.slot);
    else if (action.type === 'guard') move = GUARD;
    return { action, actor: s.sides[side].active, move, stance: null, hitByStrike: false, guardPaid: false };
  }) as [Ctx, Ctx];
  s.sides[0].switchedIn = false;
  s.sides[1].switchedIn = false;

  const switchers = ([0, 1] as const).filter((i) => ctx[i].action.type === 'switch');
  switchers.sort((x, y) => effSpeed(s, active(s, y)) - effSpeed(s, active(s, x)));
  for (const i of switchers) {
    const a = ctx[i].action as { type: 'switch'; to: number };
    active(s, i).lastAction = 'switch';
    doSwitch(s, i, a.to);
  }

  for (const i of [0, 1] as const) {
    const m = ctx[i].move;
    if (m && STANCES.includes(m.intent)) {
      const f = active(s, i);
      f.khi -= m.cost;
      f.lastAction = m.id;
      reveal(f, m.id);
      ctx[i].stance = m.intent;
      emit(s, i, 'move', m.name, undefined, f.name, m.id);
    }
  }

  const order = ([0, 1] as const).filter((i) => ctx[i].move && !ctx[i].stance);
  const tie = randFloat(s.rng);
  order.sort((x, y) => {
    const p = priorityOf(s, active(s, y), ctx[y].move!) - priorityOf(s, active(s, x), ctx[x].move!);
    if (p) return p;
    const v = effSpeed(s, active(s, y)) - effSpeed(s, active(s, x));
    if (v) return v;
    return tie < 0.5 ? x - y : y - x;
  });
  for (const i of order) {
    const sd = s.sides[i];
    if (sd.active !== ctx[i].actor || sd.team[ctx[i].actor].hp === 0) continue;
    execute(s, i, ctx[i], ctx[other(i)]);
  }
  endOfTurn(s);
}

export const HIDDEN_MOVE = '?';

// what one player may see: foe moves and trait stay hidden until used, the rng stays on the server
export function publicView(s: BattleState, viewer: 0 | 1): BattleState {
  const v = cloneState(s);
  v.rng = [0, 0, 0, 0];
  const foe = v.sides[other(viewer)];
  foe.team = foe.team.map((f) => ({
    ...f,
    moves: f.moves.map((id, i) => (f.revealed[i] ? id : HIDDEN_MOVE)),
    trait: f.traitRevealed ? f.trait : null,
    counterReady: f.traitRevealed && f.counterReady,
  }));
  return v;
}
