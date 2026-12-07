// Coin Squad 2v2: two players a side, each with their own two Xomu, one of each on the
// field at once. Damage, stances, traits and statuses are the 1v1 rules; only targeting is new
import { effectiveness, generates, type Element } from './elements';
import {
  BREAK_INTERRUPTED, BREAK_VS_GUARD, COUNTER_REFLECT, GUARD_KHI, GUARD_ULT, HIDDEN_MOVE, effSpeed, gainKhi, makeFighter, priorityOf, reveal, rollDamage,
  stanceAllowed, type BattleEvent, type Fighter, type Side,
} from './battle';
import { GUARD, MOVES, STANCES, effect, hasEffect, type Intent, type Move } from './moves';
import { randFloat, seedRng, type Rng } from './rng';
import type { Xomu } from './species';
import { TRAITS } from './traits';

export const SQUAD_TEAM = 2;
/// a move that hits both foes deals this much to each
export const SPREAD_MULT = 0.75;
/// moves that sweep the whole foe side in 2v2
export const SPREAD: ReadonlySet<string> = new Set(['earth_tech', 'wind_tech', 'sound_tech', 'poison_ult', 'spirit_ult']);

export type Slot = 0 | 1;
/// seats run 0..3: side 0 slot 0, side 0 slot 1, side 1 slot 0, side 1 slot 1
export type SeatId = 0 | 1 | 2 | 3;
export const SEATS: readonly SeatId[] = [0, 1, 2, 3];
export const sideOf = (seat: number): 0 | 1 => (seat < 2 ? 0 : 1);
export const slotOf = (seat: number): Slot => (seat % 2) as Slot;
export const seatAt = (side: 0 | 1, slot: Slot): SeatId => (side * 2 + slot) as SeatId;
export const allyOf = (seat: number): SeatId => (seat ^ 1) as SeatId;

export interface SquadEvent extends Omit<BattleEvent, 'kind'> {
  kind: BattleEvent['kind'] | 'cover';
  slot: Slot;
}

export interface SquadState {
  format: '2v2';
  turn: number;
  maxTurns: number;
  /// [side][slot]: each player's own team with its one active Xomu
  sides: [[Side, Side], [Side, Side]];
  field: { element: Element; turns: number } | null;
  rng: Rng;
  winner: 0 | 1 | 2 | null;
  log: SquadEvent[] | null;
}

/// `target` picks a foe slot for a single-target move; `ally` aims a support move at the
/// teammate; a Guard with `cover` also takes single-target hits meant for the teammate
export type SquadAction =
  | { type: 'move'; slot: number; pivotTo?: number; target?: Slot; ally?: boolean }
  | { type: 'guard'; cover?: boolean }
  | { type: 'switch'; to: number }
  | { type: 'pass' };

interface Ctx {
  action: SquadAction;
  actor: number;
  move: Move | null;
  stance: Intent | null;
  cover: boolean;
  hitByStrike: boolean;
  guardPaid: boolean;
}

export type SquadTeams = [[Xomu[], Xomu[]], [Xomu[], Xomu[]]];

export function createSquad(teams: SquadTeams, seed: number, opts: { log?: boolean; maxTurns?: number } = {}): SquadState {
  const side = (t: [Xomu[], Xomu[]]) => t.map((team) => ({ team: team.map((x) => makeFighter(x)), active: 0, switchedIn: false, leaderBonus: 0 })) as [Side, Side];
  return {
    format: '2v2',
    turn: 1,
    maxTurns: opts.maxTurns ?? 30,
    sides: [side(teams[0]), side(teams[1])],
    field: null,
    rng: seedRng(seed),
    winner: null,
    log: opts.log ? [] : null,
  };
}

const cloneSide = (sd: Side): Side => ({
  team: sd.team.map((f) => ({ ...f, buffs: f.buffs.map((b) => ({ ...b })), revealed: [...f.revealed] })),
  active: sd.active,
  switchedIn: sd.switchedIn,
  leaderBonus: sd.leaderBonus,
});

export function cloneSquad(s: SquadState): SquadState {
  return {
    ...s,
    sides: s.sides.map((p) => p.map(cloneSide)) as SquadState['sides'],
    field: s.field ? { ...s.field } : null,
    rng: [...s.rng] as Rng,
    log: null,
  };
}

export const seatSide = (s: SquadState, seat: number): Side => s.sides[sideOf(seat)][slotOf(seat)];
export const fighterAt = (s: SquadState, seat: number): Fighter => {
  const sd = seatSide(s, seat);
  return sd.team[sd.active];
};
/// a seat with a Xomu standing on the field
export const onField = (s: SquadState, seat: number): boolean => fighterAt(s, seat).hp > 0;

function emit(s: SquadState, seat: number, kind: SquadEvent['kind'], text?: string, n?: number, who?: string, move?: string) {
  s.log?.push({ turn: s.turn, side: sideOf(seat), slot: slotOf(seat), kind, text, n, who, move });
}

function bench(s: SquadState, seat: number): number[] {
  const sd = seatSide(s, seat);
  return sd.team.map((f, i) => (i !== sd.active && f.hp > 0 ? i : -1)).filter((i) => i >= 0);
}

/// a move that reaches the foe: anything with power, or a status, drain or force
export function targetsFoe(m: Move): boolean {
  return m.power > 0 || m.effects.some((e) => e.k === 'status' || e.k === 'drain' || e.k === 'force');
}

/// a support Skill that may be aimed at the teammate instead: heals, shields, buffs, cleanse
export function allySupport(m: Move): boolean {
  return m.intent === 'tech' && m.power === 0 && m.effects.length > 0 && m.effects.every((e) => e.k === 'heal' || e.k === 'shield' || e.k === 'buff' || e.k === 'cleanse');
}

export const isSpread = (m: Move) => SPREAD.has(m.id);

export function legalSquad(s: SquadState, seat: number): SquadAction[] {
  const f = fighterAt(s, seat);
  if (f.hp === 0 || s.winner !== null) return [{ type: 'pass' }];
  const out: SquadAction[] = [];
  const free = bench(s, seat);
  const foes = ([0, 1] as const).filter((sl) => onField(s, seatAt(sideOf(seat) === 0 ? 1 : 0, sl)));
  const mate = onField(s, allyOf(seat));
  f.moves.forEach((id, slot) => {
    const m = MOVES[id];
    if (!m || f.khi < m.cost) return;
    if (STANCES.includes(m.intent) && !stanceAllowed(f, m)) return;
    if (hasEffect(m, 'evolve') && f.evolved) return;
    const aims: { target?: Slot; ally?: boolean }[] = targetsFoe(m) && !isSpread(m) ? foes.map((target) => ({ target })) : [{}];
    if (mate && allySupport(m)) aims.push({ ally: true });
    for (const aim of aims) {
      if (hasEffect(m, 'pivot') && free.length) free.forEach((to) => out.push({ type: 'move', slot, pivotTo: to, ...aim }));
      else out.push({ type: 'move', slot, ...aim });
    }
  });
  if (stanceAllowed(f, GUARD)) {
    out.push({ type: 'guard' });
    if (mate) out.push({ type: 'guard', cover: true });
  }
  if (f.status !== 'root') free.forEach((to) => out.push({ type: 'switch', to }));
  if (!out.length) out.push({ type: 'pass' });
  return out;
}

export function sameSquadAction(a: SquadAction, b: SquadAction): boolean {
  switch (a.type) {
    case 'move':
      return b.type === 'move' && a.slot === b.slot && a.pivotTo === b.pivotTo && a.target === b.target && !!a.ally === !!b.ally;
    case 'guard': return b.type === 'guard' && !!a.cover === !!b.cover;
    case 'switch': return b.type === 'switch' && a.to === b.to;
    default: return a.type === b.type;
  }
}

export function isLegalSquad(s: SquadState, seat: number, a: SquadAction): boolean {
  if (!a || typeof a !== 'object') return false;
  if (a.type === 'pass') return true;
  return legalSquad(s, seat).some((b) => sameSquadAction(a, b));
}

function heal(s: SquadState, seat: number, f: Fighter, amount: number) {
  const before = f.hp;
  f.hp = Math.min(f.maxHp, f.hp + Math.floor(amount));
  if (f.hp > before) emit(s, seat, 'heal', f.name, f.hp - before);
}

function hurt(s: SquadState, seat: number, f: Fighter, dmg: number, pierce = false) {
  let d = Math.max(0, Math.floor(dmg));
  if (!pierce && f.shield > 0) {
    const absorbed = Math.min(f.shield, d);
    f.shield -= absorbed;
    d -= absorbed;
  }
  f.hp = Math.max(0, f.hp - d);
  emit(s, seat, 'damage', f.name, d);
  if (f.hp === 0) {
    emit(s, seat, 'faint', f.name);
    if (f.trait === 'legacy') seatSide(s, seat).leaderBonus = 2;
  }
}

function traitFired(s: SquadState, seat: number, f: Fighter) {
  f.traitRevealed = true;
  emit(s, seat, 'trait', TRAITS.find((t) => t.id === f.trait)?.name ?? '', undefined, f.name);
}

function doSwitch(s: SquadState, seat: number, to: number) {
  const sd = seatSide(s, seat);
  const out = sd.team[sd.active];
  const inn = sd.team[to];
  if (out.trait === 'regenerate' && out.hp > 0) heal(s, seat, out, out.maxHp / 10);
  sd.active = to;
  sd.switchedIn = true;
  inn.lastAction = null;
  emit(s, seat, 'switch', inn.name);
  if (generates(out.elements, inn.elements)) gainKhi(inn, 1);
  if (inn.trait === 'momentum') gainKhi(inn, 1);
  if (sd.leaderBonus) {
    gainKhi(inn, sd.leaderBonus);
    sd.leaderBonus = 0;
  }
}

/// who a move lands on: both foes for a spread move, else the chosen foe, moved to the other
/// one when it is down, and onto a covering teammate's Guard when one stands beside it
function targetsOf(s: SquadState, seat: number, ctx: Ctx[], m: Move): number[] {
  if (!targetsFoe(m)) return [];
  const foe = sideOf(seat) === 0 ? 1 : 0;
  const up = ([0, 1] as const).map((sl) => seatAt(foe, sl)).filter((x) => onField(s, x));
  if (!up.length) return [];
  if (isSpread(m)) return up;
  const want = seatAt(foe, ctx[seat].action.type === 'move' ? ctx[seat].action.target ?? 0 : 0);
  let t = up.includes(want) ? want : up[0];
  const guard = allyOf(t);
  if (up.includes(guard) && ctx[guard].cover && ctx[guard].stance === 'guard' && ctx[guard].actor === seatSide(s, guard).active) {
    emit(s, guard, 'cover', fighterAt(s, guard).name);
    t = guard;
  }
  return [t];
}

function execute(s: SquadState, seat: number, ctx: Ctx[]) {
  const sd = seatSide(s, seat);
  const c = ctx[seat];
  const a = sd.team[c.actor];
  const m = c.move!;
  a.khi -= m.cost;
  a.lastAction = m.id;
  reveal(a, m.id);
  emit(s, seat, 'move', m.name, undefined, a.name, m.id);
  const targets = targetsOf(s, seat, ctx, m);
  const spread = targets.length > 1 ? SPREAD_MULT : 1;
  const blows = m.intent === 'strike' || m.intent === 'ult';

  if (m.power > 0) {
    for (const ts of targets) {
      const t = fighterAt(s, ts);
      const opp = ctx[ts];
      if (t.hp === 0 || a.hp === 0) continue;
      const tStance = opp.actor === seatSide(s, ts).active ? opp.stance : null;
      let dmg = rollDamage(s, a, t, m, seatSide(s, ts).switchedIn) * spread;
      if (m.intent === 'break' && c.hitByStrike) dmg *= BREAK_INTERRUPTED;
      let hits = true;
      if (tStance === 'guard') {
        if (blows) {
          const full = dmg;
          dmg *= m.intent === 'ult' ? GUARD_ULT : a.trait === 'piercing' ? 0.25 : 0;
          emit(s, ts, 'blocked', t.name);
          if (!opp.guardPaid) { gainKhi(t, GUARD_KHI); opp.guardPaid = true; }
          if (t.trait === 'riposte' && !t.counterReady) { t.counterReady = true; traitFired(s, ts, t); }
          const refl = opp.move ? effect(opp.move, 'reflect') : undefined;
          if (refl) hurt(s, seat, a, full * refl.pct);
        } else if (m.intent === 'break') {
          dmg *= BREAK_VS_GUARD;
          if (t.trait === 'unshakable') traitFired(s, ts, t);
          else if (!t.stunNext) {
            t.stunNext = true;
            gainKhi(t, -1);
            emit(s, ts, 'stun', t.name);
          }
        }
      } else if (tStance === 'counter') {
        if (blows) {
          emit(s, ts, 'countered', t.name);
          hurt(s, seat, a, dmg * COUNTER_REFLECT);
          hits = false;
        } else dmg *= 1.3;
      } else if (tStance === 'absorb' && effectiveness(m.element, t.elements) > 1) {
        emit(s, ts, 'absorbed', t.name);
        heal(s, ts, t, dmg);
        hits = false;
      }
      if (hits) {
        if (t.trait === 'last_stand' && !t.sturdyUsed && t.hp === t.maxHp && dmg >= t.hp + t.shield) {
          dmg = t.hp + t.shield - 1;
          t.sturdyUsed = true;
          traitFired(s, ts, t);
        }
        const before = t.hp;
        hurt(s, ts, t, dmg, hasEffect(m, 'pierceShield'));
        const dealt = before - t.hp;
        if (blows) opp.hitByStrike = true;
        if (a.trait === 'lifesteal' && dealt > 0 && a.hp > 0) heal(s, seat, a, dealt * 0.15);
        if (t.trait === 'thorns' && blows && dealt > 0 && a.hp > 0) hurt(s, seat, a, dealt * 0.15, true);
      }
    }
    a.counterReady = false;
  }
  if (a.hp > 0) gainKhi(a, m.gain);

  // support lands on the teammate when aimed there and it still stands
  const mateSeat = allyOf(seat);
  const toMate = c.action.type === 'move' && !!c.action.ally && onField(s, mateSeat);
  const [rSeat, r] = toMate ? [mateSeat, fighterAt(s, mateSeat)] : [seat, a];
  for (const e of m.effects) {
    switch (e.k) {
      case 'status':
        for (const ts of targets) {
          const t = fighterAt(s, ts);
          if (t.hp > 0 && t.status === null && t.trait !== 'immunity') {
            t.status = e.status;
            t.statusTurns = e.turns;
            emit(s, ts, 'status', e.status);
          }
        }
        break;
      case 'field':
        if (m.element !== 'neutral') {
          s.field = { element: m.element, turns: a.trait === 'terraformer' ? e.turns + 2 : e.turns };
          emit(s, seat, 'field', m.element);
        }
        break;
      case 'heal':
        if (r.hp > 0) heal(s, rSeat, r, r.maxHp * e.pct);
        break;
      case 'teamHeal':
        // both Xomu on the field for this side
        for (const x of [seat, mateSeat]) {
          const f = fighterAt(s, x);
          if (f.hp > 0) heal(s, x, f, f.maxHp * e.pct);
        }
        break;
      case 'shield':
        if (r.hp > 0) r.shield = Math.max(r.shield, Math.floor(r.maxHp * e.pct));
        break;
      case 'buff':
        if (r.hp > 0) r.buffs.push({ stat: e.stat, mult: e.mult, turns: e.turns });
        break;
      case 'khi':
        gainKhi(a, e.n);
        break;
      case 'drain':
        for (const ts of targets) {
          const t = fighterAt(s, ts);
          const n = Math.min(e.n, t.khi);
          if (t.hp > 0 && n > 0) {
            t.khi -= n;
            gainKhi(a, n);
          }
        }
        break;
      case 'cleanse':
        r.status = null;
        r.statusTurns = 0;
        break;
      case 'evolve':
        if (!a.evolved) {
          a.evolved = true;
          a.atk = Math.round(a.atk * e.mult);
          a.def = Math.round(a.def * e.mult);
          a.spd = Math.round(a.spd * e.mult);
          emit(s, seat, 'evolve', a.name);
        }
        break;
      case 'force':
        for (const ts of targets) {
          const free = bench(s, ts);
          if (fighterAt(s, ts).hp > 0 && free.length) doSwitch(s, ts, free[0]);
        }
        break;
      case 'pivot': {
        const free = bench(s, seat);
        if (a.hp > 0 && free.length) {
          const to = c.action.type === 'move' && c.action.pivotTo !== undefined && free.includes(c.action.pivotTo) ? c.action.pivotTo : free[0];
          doSwitch(s, seat, to);
        }
        break;
      }
    }
  }
}

function endOfTurn(s: SquadState) {
  for (const seat of SEATS) {
    const f = fighterAt(s, seat);
    if (f.hp > 0) {
      const dot = f.status === 'burn' ? 1 / 12 : f.status === 'poison' ? 1 / 10 : f.status === 'root' ? 1 / 16 : 0;
      if (dot) hurt(s, seat, f, f.maxHp * dot, true);
      if (s.field?.element === 'wood' && f.hp > 0) heal(s, seat, f, f.maxHp / 16);
      if (s.field?.element === 'earth' && f.hp > 0 && !f.elements.some((e) => e === 'earth' || e === 'metal')) hurt(s, seat, f, f.maxHp / 16, true);
      if (s.field?.element === 'poison' && f.hp > 0 && !f.elements.includes('poison')) hurt(s, seat, f, f.maxHp / 20, true);
    }
    if (f.status && --f.statusTurns <= 0) f.status = null;
    f.buffs = f.buffs.filter((b) => --b.turns > 0);
    f.stunned = f.stunNext;
    f.stunNext = false;
  }
  if (s.field && --s.field.turns <= 0) s.field = null;
  // a side is beaten when all four of its Xomu are down
  const alive = s.sides.map((p) => p.reduce((n, sd) => n + sd.team.filter((f) => f.hp > 0).length, 0));
  if (!alive[0] && !alive[1]) s.winner = 2;
  else if (!alive[0]) s.winner = 1;
  else if (!alive[1]) s.winner = 0;
  s.turn++;
  if (s.winner === null && s.turn > s.maxTurns) {
    const frac = s.sides.map((p) => p.reduce((x, sd) => x + sd.team.reduce((y, f) => y + f.hp / f.maxHp, 0), 0));
    s.winner = frac[0] > frac[1] ? 0 : frac[1] > frac[0] ? 1 : 2;
  }
}

export function needsSquadReplacement(s: SquadState, seat: number): boolean {
  return s.winner === null && fighterAt(s, seat).hp === 0 && bench(s, seat).length > 0;
}

export const squadReplacements = (s: SquadState, seat: number) => bench(s, seat);

export function applySquadReplacement(s: SquadState, seat: number, to: number) {
  if (!needsSquadReplacement(s, seat) || !bench(s, seat).includes(to)) throw new Error('bad replacement');
  doSwitch(s, seat, to);
  seatSide(s, seat).switchedIn = false;
}

/// resolves one simultaneous turn for all four seats; trusted skips legality checks
export function stepSquad(s: SquadState, actions: readonly SquadAction[], trusted = false) {
  if (s.winner !== null) return;
  const ctx = SEATS.map((seat): Ctx => {
    const raw = actions[seat] ?? { type: 'pass' };
    const action: SquadAction = onField(s, seat) && (trusted || isLegalSquad(s, seat, raw)) ? raw : { type: 'pass' };
    const f = fighterAt(s, seat);
    const move = action.type === 'move' ? MOVES[f.moves[action.slot]] ?? null : action.type === 'guard' ? GUARD : null;
    return { action, actor: seatSide(s, seat).active, move, stance: null, cover: false, hitByStrike: false, guardPaid: false };
  });
  for (const seat of SEATS) seatSide(s, seat).switchedIn = false;

  const switchers = SEATS.filter((i) => ctx[i].action.type === 'switch');
  switchers.sort((x, y) => effSpeed(s, fighterAt(s, y)) - effSpeed(s, fighterAt(s, x)) || x - y);
  for (const i of switchers) {
    const a = ctx[i].action as { type: 'switch'; to: number };
    fighterAt(s, i).lastAction = 'switch';
    doSwitch(s, i, a.to);
    ctx[i].actor = seatSide(s, i).active;
  }

  for (const i of SEATS) {
    const m = ctx[i].move;
    if (m && STANCES.includes(m.intent)) {
      const f = fighterAt(s, i);
      f.khi -= m.cost;
      f.lastAction = m.id;
      reveal(f, m.id);
      ctx[i].stance = m.intent;
      ctx[i].cover = ctx[i].action.type === 'guard' && !!(ctx[i].action as { cover?: boolean }).cover;
      emit(s, i, 'move', m.name, undefined, f.name, m.id);
    }
  }

  // one tie-break draw per seat, always taken, so replays stay in step
  const tie = SEATS.map(() => randFloat(s.rng));
  const order = SEATS.filter((i) => ctx[i].move && !ctx[i].stance);
  order.sort((x, y) => {
    const p = priorityOf(s, fighterAt(s, y), ctx[y].move!) - priorityOf(s, fighterAt(s, x), ctx[x].move!);
    if (p) return p;
    const v = effSpeed(s, fighterAt(s, y)) - effSpeed(s, fighterAt(s, x));
    if (v) return v;
    return tie[y] - tie[x];
  });
  for (const i of order) {
    const sd = seatSide(s, i);
    if (sd.active !== ctx[i].actor || sd.team[ctx[i].actor].hp === 0) continue;
    execute(s, i, ctx);
  }
  endOfTurn(s);
}

/// what one side may see: the foes' moves and traits stay hidden until used; teammates share
/// everything; the rng never leaves the server
export function publicSquadView(s: SquadState, viewer: 0 | 1): SquadState {
  const v = cloneSquad(s);
  v.rng = [0, 0, 0, 0];
  for (const sd of v.sides[viewer === 0 ? 1 : 0]) {
    sd.team = sd.team.map((f) => ({
      ...f,
      moves: f.moves.map((id, i) => (f.revealed[i] ? id : HIDDEN_MOVE)),
      trait: f.traitRevealed ? f.trait : null,
      counterReady: f.traitRevealed && f.counterReady,
    }));
  }
  return v;
}

/// the UI always draws its own side as side 0
export function mirrorSquad(s: SquadState): SquadState {
  const w = s.winner;
  return { ...s, sides: [s.sides[1], s.sides[0]], winner: w === 0 ? 1 : w === 1 ? 0 : w };
}

// ---------- replay ----------

export type SquadLogEntry = { t: 'turn'; a: SquadAction[] } | { t: 'replace'; seat: number; to: number };

/// everything needed to rebuild a 2v2 match exactly
export interface SquadLog {
  v: 1;
  format: '2v2';
  teams: SquadTeams;
  seed: number;
  maxTurns: number;
  entries: SquadLogEntry[];
  /// rulesVersion() of the engine that played it
  rules?: string;
}

export function newSquadLog(teams: SquadTeams, seed: number, maxTurns = 30): SquadLog {
  return { v: 1, format: '2v2', teams, seed, maxTurns, entries: [] };
}

export function replaySquad(log: SquadLog, opts: { log?: boolean } = {}): SquadState {
  const s = createSquad(log.teams, log.seed, { maxTurns: log.maxTurns, log: opts.log });
  for (const e of log.entries) {
    if (e.t === 'turn') stepSquad(s, e.a);
    else applySquadReplacement(s, e.seat, e.to);
  }
  return s;
}

// ---------- bots ----------

export interface SquadPolicy {
  name: string;
  choose(s: SquadState, seat: number, rng: Rng): SquadAction;
}

const PASS: SquadAction = { type: 'pass' };
const hpFrac = (f: Fighter) => f.hp / f.maxHp;

/// what one action is worth if everyone else stood still: damage to foes, help to the
/// teammate, a status or buff landed, Energy banked
function worth(s: SquadState, seat: number, a: SquadAction, needy = false): number {
  const c = cloneSquad(s);
  const acts = SEATS.map((i) => (i === seat ? a : PASS));
  const before = SEATS.map((i) => ({ hp: hpFrac(fighterAt(c, i)), status: fighterAt(c, i).status, buffs: fighterAt(c, i).buffs.length, shield: fighterAt(c, i).shield }));
  const me = fighterAt(c, seat);
  const khi = me.khi;
  stepSquad(c, acts, true);
  const side = sideOf(seat);
  let v = 0;
  for (const i of SEATS) {
    const f = fighterAt(c, i);
    const b = before[i];
    const d = hpFrac(f) - b.hp;
    if (sideOf(i) === side) v += (needy ? 0.4 + 0.8 * (1 - b.hp) : 0.6) * Math.max(0, d) + (f.buffs.length > b.buffs ? 0.06 : 0) + (f.shield > b.shield ? 0.08 : 0);
    else v += -d + (f.status && !b.status ? 0.12 : 0) + (f.hp === 0 && b.hp > 0 ? 0.3 : 0);
  }
  return v + 0.03 * (fighterAt(c, seat).khi - khi);
}

function foeCanUlt(s: SquadState, seat: number): boolean {
  const foe = sideOf(seat) === 0 ? 1 : 0;
  return ([0, 1] as const).some((sl) => {
    const f = fighterAt(s, seatAt(foe, sl));
    return f.hp > 0 && f.moves.some((id) => MOVES[id]?.intent === 'ult' && f.khi >= MOVES[id].cost);
  });
}

/// the one-step greedy bot the squads first shipped with: best immediate value, Guards when an
/// Ultimate is loaded. Kept as the yardstick the sims measure the squad bot against
export function greedySquadBot(level: 0 | 1 | 2 = 1): SquadPolicy {
  return {
    name: `greedy-${['rookie', 'veteran', 'master'][level]}`,
    choose(s, seat, rng) {
      const legal = legalSquad(s, seat);
      if (legal.length === 1) return legal[0];
      if (level === 0 && randFloat(rng) < 0.25) return legal[Math.floor(randFloat(rng) * legal.length)];
      const guard = legal.find((a) => a.type === 'guard' && !a.cover);
      if (guard && foeCanUlt(s, seat) && randFloat(rng) < (level === 2 ? 0.45 : 0.3)) return guard;
      let best = legal[0];
      let bestV = -Infinity;
      for (const a of legal) {
        if (a.type === 'switch' || a.type === 'pass') continue;
        const v = a.type === 'guard' ? (a.cover ? 0.04 : 0.08) : worth(s, seat, a) + randFloat(rng) * (level === 2 ? 0.02 : 0.08);
        if (v > bestV) { bestV = v; best = a; }
      }
      return best;
    },
  };
}

/// the hardest blow `a` could land on `t` this turn, as a share of t's max HP. A throwaway rng,
/// so sizing up a threat never moves the real one
function blow(s: SquadState, a: Fighter, t: Fighter, intents: readonly Intent[] = ['strike', 'ult', 'break']): number {
  if (a.hp === 0 || t.hp === 0 || a.stunned) return 0;
  const probe = { field: s.field, rng: [...s.rng] as Rng };
  let best = 0;
  for (const id of a.moves) {
    const m = MOVES[id];
    if (!m || m.power <= 0 || a.khi < m.cost || !intents.includes(m.intent)) continue;
    best = Math.max(best, rollDamage(probe, a, t, m, false) * (isSpread(m) ? SPREAD_MULT : 1));
  }
  return best / t.maxHp;
}

const foesOf = (s: SquadState, seat: number) => ([0, 1] as const).map((sl) => seatAt(sideOf(seat) === 0 ? 1 : 0, sl)).filter((x) => onField(s, x));
const hitsHard = (s: SquadState, seat: number, from: number) => blow(s, fighterAt(s, from), fighterAt(s, seat), ['strike', 'ult']);

/// the foe both teammates go after: the one closest to falling, weighted by how hard it hits
/// back. No dice, so two squad bots on one side always agree without talking
export function squadFocus(s: SquadState, seat: number): Slot | null {
  const foes = foesOf(s, seat);
  if (!foes.length) return null;
  const mine = [seat, allyOf(seat)].filter((x) => onField(s, x));
  const score = (x: number) => {
    const f = fighterAt(s, x);
    const reach = Math.max(0, ...mine.map((m) => blow(s, fighterAt(s, m), f)));
    const danger = Math.max(0, ...mine.map((m) => hitsHard(s, m, x)));
    return (reach >= hpFrac(f) ? 1 : 0) + (1 - hpFrac(f)) * 0.6 + danger * 0.5;
  };
  return slotOf(foes.reduce((a, b) => (score(b) > score(a) + 1e-9 ? b : a)));
}

/// the greedy pick with no dice: what a seat most likely does next, for the look-ahead
function likely(s: SquadState, seat: number): SquadAction {
  const legal = legalSquad(s, seat);
  if (legal.length === 1) return legal[0];
  let best = legal[0];
  let bestV = -Infinity;
  for (const a of legal) {
    if (a.type === 'switch' || a.type === 'pass') continue;
    const v = a.type === 'guard' ? (a.cover ? 0.04 : 0.08) : worth(s, seat, a);
    if (v > bestV) { bestV = v; best = a; }
  }
  return best;
}

/// how good a board is for one side: every Xomu standing, its HP on a curve that makes the last
/// hit on a weak foe and a heal on a weak teammate count most, minus the same for the foes
function boardFor(s: SquadState, side: 0 | 1): number {
  const of = (sd: Side[]) => sd.reduce((n, x) => n + x.team.reduce((m, f, i) => {
    if (f.hp === 0) return m;
    const now = i === x.active;
    return m + 0.35 + Math.sqrt(f.hp / f.maxHp) + Math.min(0.3, f.shield / f.maxHp) * 0.6 + (now ? 0.025 * f.khi + 0.04 * f.buffs.length - (f.status ? 0.06 : 0) - (f.stunned ? 0.08 : 0) : 0);
  }, 0), 0);
  return of(s.sides[side]) - of(s.sides[side === 0 ? 1 : 0]);
}

/// a teammate bot. Each pick is played out against what the other three most likely do (their
/// greedy picks), and again against foes that Guard, so Strikes into a Guard and Breaks that get
/// interrupted cost what they should. On top: both teammates go after the same foe, Cover goes
/// up when the foes can finish the teammate, and support lands where HP is lowest. The rookie
/// still misplays now and then; the dice only break near-ties, so a seed replays exactly
export function squadBot(level: 0 | 1 | 2 = 1): SquadPolicy {
  return {
    name: ['rookie', 'veteran', 'master'][level],
    choose(s, seat, rng) {
      const legal = legalSquad(s, seat);
      if (legal.length === 1) return legal[0];
      if (level === 0 && randFloat(rng) < 0.25) return legal[Math.floor(randFloat(rng) * legal.length)];
      const side = sideOf(seat);
      const foes = foesOf(s, seat);
      const focus = squadFocus(s, seat);
      const me = fighterAt(s, seat);
      const guess = SEATS.map((x) => (x === seat || !onField(s, x) ? PASS : likely(s, x)));
      const guarded = guess.map((g, x) => {
        if (sideOf(x) === side || g === PASS) return g;
        return legalSquad(s, x).find((b) => b.type === 'guard' && !b.cover) ?? g;
      });
      // and foes that read a Guard coming: a Break at whoever they meant to hit
      const breaking = guess.map((g, x) => {
        if (sideOf(x) === side || g === PASS) return g;
        const f = fighterAt(s, x);
        const want = g.type === 'move' ? g.target : slotOf(seat);
        const opts = legalSquad(s, x).filter((b) => b.type === 'move' && MOVES[f.moves[b.slot]]?.intent === 'break');
        return opts.find((b) => b.type === 'move' && b.target === want) ?? opts[0] ?? g;
      });
      const base = boardFor(s, side);
      const play = (acts: SquadAction[]) => {
        const c = cloneSquad(s);
        stepSquad(c, acts, true);
        return boardFor(c, side) - base;
      };
      const noise = level === 2 ? 0.01 : 0.04;
      let best = legal[0];
      let bestV = -Infinity;
      for (const a of legal) {
        if (a.type === 'pass') continue;
        const with_ = (g: SquadAction[]) => g.map((x, i) => (i === seat ? a : x));
        let v = 0.6 * play(with_(guess)) + 0.25 * play(with_(guarded)) + 0.15 * play(with_(breaking));
        if (a.type === 'move') {
          const m = MOVES[me.moves[a.slot]];
          if (m && targetsFoe(m) && !isSpread(m) && foes.length === 2 && a.target === focus) v += 0.04;
        }
        v += randFloat(rng) * noise;
        if (v > bestV) { bestV = v; best = a; }
      }
      return best;
    },
  };
}

/// an idle or departed player's Xomu: Guard when it can, else its first option
export function idleSquadAction(s: SquadState, seat: number): SquadAction {
  const legal = legalSquad(s, seat);
  return legal.find((a) => a.type === 'guard' && !a.cover) ?? legal[0];
}
