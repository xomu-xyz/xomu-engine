// The Academy: short hand-made lessons, one idea each, played on the real rules. A lesson is
// data: a fixed position (teams, HP, Energy, seed), a scripted opponent, coach steps that
// point at the screen and may hold back every action but one, and three star goals. The
// same pure `playLesson` replays a player's line in the browser and on the server, so a
// result can be checked the way a puzzle is. Classic 3v3 lessons and Tactics-board lessons
// share the format; `kind` says which board a lesson is played on.
import {
  active, applyReplacement, cloneState, createBattle, isLegal, legalActions, needsReplacement, replacements, sameAction, step,
  type Action, type BattleState,
} from './battle';
import { intermediate, novice } from './ai';
import { ELEMENTS, type Element } from './elements';
import { seedRng } from './rng';
import { ARCHETYPES, deriveChainSpecies, type ArchetypeId, type Weather, type Xomu } from './species';
import { applyAction, newTacticsMatch, tacticsBot, type Pos, type RuleId, type TacticsAction, type TacticsState } from './tactics';
import type { PuzzleUnit } from './puzzle';

export type LessonKind = 'classic' | 'tactics';

/// one Xomu in a lesson: a class and its elements give fixed stats (no genes, rarity or trait)
export interface LessonUnit {
  cls: ArchetypeId;
  els: Element[];
  moves: string[];
  /// shown instead of the class name
  name?: string;
  /// share of max HP to start with, 1 when unset
  hp?: number;
  /// starting Energy, the usual 1 when unset
  khi?: number;
}

/// a scripted foe turn: a move id, 'guard', 'pass', or a swap to a team slot
export type FoeMove = string | { switch: number };

export interface FoePlan {
  /// one entry per battle turn, from turn 1
  script?: FoeMove[];
  /// what plays once the script runs out or a scripted move is not legal (default 'novice');
  /// 'intermediate' is the Trainer bot: it swaps out of bad matchups and guards big hits
  then?: 'novice' | 'intermediate' | 'pass';
  /// show the player the foe's next move before they pick (Into the Breach style)
  telegraph?: boolean;
}

/// a star: every lesson has three, and none count without the win
export type Goal =
  | { kind: 'win' }
  /// the battle ends on or before this turn
  | { kind: 'turns'; max: number }
  /// at most this many of your Xomu faint (0: a flawless win)
  | { kind: 'faints'; max: number }
  /// your team ends with at least this share of its total HP
  | { kind: 'hp'; min: number };

/// what a classic coach step can point at; BattleView tags each with data-spot
export type ClassicSpot =
  | 'hud:me' | 'hud:foe' | 'team:foe' | 'energy' | 'guard' | 'rps' | 'turn' | 'intent' | 'foe' | 'dock' | 'habit'
  | `move:${string}` | `bench:${number}` | `pick:${number}`;
/// Tactics-board targets, for the Tactics track; Tactics.tsx tags each with data-spot
export type TacticsSpot = 'energy' | 'end' | 'cast' | 'turn' | 'board' | `tile:${number},${number}` | `unit:${number}` | `skill:${string}`;

/// a player decision on the classic board; 'replace' answers a faint
export type ClassicInput = Action | { type: 'replace'; to: number };
/// the only decision a gate lets through
export type ClassicGate = { type: 'move'; move: string } | { type: 'guard' } | { type: 'switch'; to: number } | { type: 'replace'; to: number };
export type TacticsGate = Partial<TacticsAction> & { type: TacticsAction['type'] };

export interface CoachStep<G = ClassicGate, S = ClassicSpot> {
  /// the battle turn it shows on; turn 1 is before the first move. On the Tactics board it is
  /// your own turn: 1 is your first
  turn: number;
  /// 'action' (default) while picking a move, 'replace' while picking who comes in next
  phase?: 'action' | 'replace';
  /// Tactics board only: how many of your actions this turn come before it (0 when unset)
  step?: number;
  /// English, short, warm; one idea
  text: string;
  /// the part of the screen to spotlight
  spot?: S;
  /// until this is played nothing else can be; a step without a gate waits for "Next"
  gate?: G;
}

interface LessonBase {
  /// stable: progress is stored under it
  id: string;
  chapter: string;
  /// position within the chapter, from 1
  order: number;
  title: string;
  /// the one idea it teaches, a few words
  concept: string;
  /// a line for the path map and the lesson intro
  blurb: string;
  goals: [Goal, Goal, Goal];
  /// the mentor's line on the result screen after a win
  outro: string;
  /// Class Mastery: the class whose track it sits on, and its tier (1 Meet, 2 Use it, 3 Master)
  track?: ArchetypeId;
  tier?: 1 | 2 | 3;
}

export interface ClassicLesson extends LessonBase {
  kind: 'classic';
  /// fixes every damage roll and tie-break
  seed: number;
  maxTurns?: number;
  mine: LessonUnit[];
  foes: LessonUnit[];
  foe: FoePlan;
  /// the day's Market Weather, on both teams as a ranked match has it
  weather?: Weather;
  coach: CoachStep<ClassicGate, ClassicSpot>[];
  /// one three-star line, for tests
  solution: ClassicInput[];
}

export interface TacticsLesson extends LessonBase {
  kind: 'tactics';
  seed: number;
  mine: PuzzleUnit[];
  foes: PuzzleUnit[];
  rocks?: Pos[];
  /// your Energy on the first turn
  energy?: number;
  /// the board turn the lesson starts on (odd: you act on odd turns), 1 when unset; later turns
  /// skip the opening, so the Altar can already be awake
  turn?: number;
  rule?: RuleId;
  /// the bot that answers: 0 random, 1 greedy, 2 lookahead
  foeLevel: 0 | 1 | 2;
  coach: CoachStep<TacticsGate, TacticsSpot>[];
  solution: TacticsAction[];
}

export type Lesson = ClassicLesson | TacticsLesson;

export interface Chapter {
  id: string;
  /// shown as "Chapter n"; tracks beside the chapters (Tactics) leave it out
  n?: number;
  title: string;
  blurb: string;
  /// the creature who teaches it, and their name
  mentor: { name: string; cls: ArchetypeId; els: Element[] };
  /// finishing every lesson earns this
  badge?: string;
  /// a chapter that must be finished before this one opens
  after?: string;
  /// lessons sit on one short track per class (Class Mastery) instead of one path
  tracks?: boolean;
}

/// a Class Mastery track: the class teaches itself, in its own voice
export interface ClassTrack {
  cls: ArchetypeId;
  /// the mentor's name and look
  name: string;
  els: Element[];
  /// the move the track is about
  signature: string;
  /// one line on what the class does
  blurb: string;
}

export interface LessonResult {
  won: boolean;
  stars: 0 | 1 | 2 | 3;
  /// which of the three goals were met
  met: [boolean, boolean, boolean];
  turns: number;
  faints: number;
  /// the line broke the rules or ran past the end; nothing counts
  illegal?: boolean;
}

/// the lobby's answer to a ranked queue from a player who has neither finished Basics nor played rated
export const RANKED_LOCKED = 'Finish Basics in the Academy to unlock Ranked.';

/// longest line a server will replay
export const MAX_LESSON_LINE = 120;

const FAILED: LessonResult = { won: false, stars: 0, met: [false, false, false], turns: 0, faints: 0, illegal: true };

export function lessonXomu(u: { cls: ArchetypeId; els: Element[]; moves: string[]; name?: string }, i: number): Xomu {
  const cls = Math.max(0, ARCHETYPES.findIndex((a) => a.id === u.cls));
  const species = deriveChainSpecies({
    id: `lesson:${u.cls}:${u.els.join('-')}`,
    name: u.name ?? ARCHETYPES[cls].name,
    symbol: 'XMU',
    class: cls,
    elements: u.els.map((e) => ELEMENTS.indexOf(e)),
  });
  return { species, genes: { hp: 8, atk: 8, def: 8, spd: 8 }, rarity: 'common', market: 0, moves: u.moves, seed: i, nickname: u.name };
}

export const lessonTeams = (l: ClassicLesson): [Xomu[], Xomu[]] => {
  const sky = (x: Xomu): Xomu => (l.weather ? { ...x, weather: l.weather } : x);
  return [l.mine.map((u, i) => sky(lessonXomu(u, i))), l.foes.map((u, i) => sky(lessonXomu(u, i + 10)))];
};

/// the lesson's opening position, with HP and Energy set
export function lessonBattle(l: ClassicLesson, opts: { log?: boolean } = {}): BattleState {
  const s = createBattle(lessonTeams(l), l.seed, { log: opts.log, maxTurns: l.maxTurns });
  [l.mine, l.foes].forEach((units, side) => units.forEach((u, i) => {
    const f = s.sides[side].team[i];
    if (u.hp !== undefined) f.hp = Math.max(1, Math.round(f.maxHp * u.hp));
    if (u.khi !== undefined) f.khi = u.khi;
  }));
  return s;
}

function resolveFoe(s: BattleState, m: FoeMove): Action | null {
  if (typeof m === 'object') return { type: 'switch', to: m.switch };
  if (m === 'guard') return { type: 'guard' };
  if (m === 'pass') return { type: 'pass' };
  const slot = active(s, 1).moves.indexOf(m);
  return slot < 0 ? null : { type: 'move', slot };
}

/// what the foe plays this turn; pure, so the screen can show it in advance
export function foeAction(l: ClassicLesson, s: BattleState): Action {
  const scripted = l.foe.script?.[s.turn - 1];
  const a = scripted === undefined ? null : resolveFoe(s, scripted);
  if (a && (a.type === 'pass' || isLegal(s, 1, a))) return a;
  if (l.foe.then === 'pass') return { type: 'pass' };
  return (l.foe.then === 'intermediate' ? intermediate : novice).choose(s, 1, seedRng(l.seed + s.turn));
}

/// one turn of a lesson in place: the player's action against the script, then the foe's
/// replacement if one of theirs fainted
export function lessonTurn(l: ClassicLesson, s: BattleState, a: Action) {
  step(s, [a, foeAction(l, s)]);
  if (needsReplacement(s, 1)) applyReplacement(s, 1, (l.foe.then === 'intermediate' ? intermediate : novice).replace(s, 1, seedRng(0)));
}

const legalFor = (s: BattleState, a: ClassicInput): boolean =>
  a.type === 'replace' ? needsReplacement(s, 0) && replacements(s, 0).includes(a.to) : !needsReplacement(s, 0) && legalActions(s, 0).some((b) => sameAction(a, b));

/// whether a gate lets this input through
export function gateAllows(g: ClassicGate | undefined, a: ClassicInput, s: BattleState): boolean {
  if (!g) return true;
  if (g.type !== a.type) return false;
  if (g.type === 'move') return a.type === 'move' && active(s, 0).moves[a.slot] === g.move;
  if (g.type === 'switch' || g.type === 'replace') return (a as { to: number }).to === g.to;
  return true;
}

export function goalMet(g: Goal, r: { won: boolean; turns: number; faints: number; hp: number }): boolean {
  if (!r.won) return false;
  switch (g.kind) {
    case 'win': return true;
    case 'turns': return r.turns <= g.max;
    case 'faints': return r.faints <= g.max;
    case 'hp': return r.hp >= g.min;
  }
}

export function goalText(g: Goal): string {
  switch (g.kind) {
    case 'win': return 'Win the battle';
    case 'turns': return `Win in ${g.max} ${g.max === 1 ? 'turn' : 'turns'} or fewer`;
    case 'faints': return g.max === 0 ? "Win without losing a Xomu" : `Lose no more than ${g.max} Xomu`;
    case 'hp': return `Finish with ${Math.round(g.min * 100)}% of your team's HP or more`;
  }
}

function score(l: Lesson, won: boolean, turns: number, faints: number, hp: number): LessonResult {
  const met = l.goals.map((g) => goalMet(g, { won, turns, faints, hp })) as [boolean, boolean, boolean];
  return { won, stars: met.filter(Boolean).length as LessonResult['stars'], met, turns, faints };
}

/// the result of a finished (or abandoned) classic battle
export function classicResult(l: ClassicLesson, s: BattleState): LessonResult {
  const team = s.sides[0].team;
  const hp = team.reduce((x, f) => x + f.hp, 0) / team.reduce((x, f) => x + f.maxHp, 0);
  return score(l, s.winner === 0, s.turn - 1, team.filter((f) => f.hp === 0).length, hp);
}

function playClassic(l: ClassicLesson, line: ClassicInput[]): LessonResult {
  const s = lessonBattle(l);
  for (const a of line) {
    if (s.winner !== null || !legalFor(s, a)) return FAILED;
    if (a.type === 'replace') applyReplacement(s, 0, a.to);
    else lessonTurn(l, s, a);
  }
  return classicResult(l, s);
}

/// one line found by `searchLesson`: the inputs, the move ids they played, and how it scored
export interface LessonLine {
  line: ClassicInput[];
  played: string[];
  result: LessonResult;
}

/// walks every line of up to `depth` player inputs from the lesson's start (each legal move,
/// guard, swap and replacement) and hands each finished or cut-off line to `visit`. Authoring
/// and tests use it to show a lesson's solution is needed: few lines earn three stars, and
/// those that do play the move the lesson teaches.
export function searchLesson(l: ClassicLesson, depth: number, visit: (x: LessonLine) => void) {
  const line: ClassicInput[] = [];
  const played: string[] = [];
  const walk = (s: BattleState) => {
    if (s.winner !== null || line.length >= depth) return visit({ line: [...line], played: [...played], result: classicResult(l, s) });
    const replacing = needsReplacement(s, 0);
    const inputs: ClassicInput[] = replacing ? replacements(s, 0).map((to) => ({ type: 'replace', to })) : legalActions(s, 0);
    for (const a of inputs) {
      const c = cloneState(s);
      line.push(a);
      if (a.type === 'move') played.push(active(c, 0).moves[a.slot]);
      if (a.type === 'replace') applyReplacement(c, 0, a.to);
      else lessonTurn(l, c, a);
      walk(c);
      if (a.type === 'move') played.pop();
      line.pop();
    }
  };
  walk(lessonBattle(l));
}

// ---------- Tactics-board lessons ----------

/// the board with your side to act, Energy set and HP worn as the lesson says
export function tacticsLessonState(l: TacticsLesson): TacticsState {
  const s = newTacticsMatch([l.mine.map(lessonXomu), l.foes.map((u, i) => lessonXomu(u, i + 10))], l.seed, {
    deploy: [l.mine.map((u) => u.at), l.foes.map((u) => u.at)],
    rocks: l.rocks,
    rule: l.rule ?? 'brawl',
  });
  s.toAct = 0;
  s.first = 0;
  s.turn = l.turn ?? 1;
  if (l.energy !== undefined) s.energy = [l.energy, s.energy[1]];
  [...l.mine, ...l.foes].forEach((u, i) => {
    const unit = s.units[i];
    if (u.hp !== undefined) unit.hp = Math.max(1, Math.round(unit.maxHp * u.hp));
    if (u.facing) unit.facing = u.facing;
    if (u.mark) (unit.mark = u.mark, unit.markTurns = 3);
    if (u.status) (unit.status = u.status, unit.statusTurns = 2);
  });
  return s;
}

/// the foe's whole turn, by the lesson's bot
export function tacticsFoeTurn(l: TacticsLesson, s: TacticsState, bot = tacticsBot(l.foeLevel, l.seed)): TacticsState {
  for (let i = 0; i < 40 && s.winner === null && s.toAct === 1; i++) s = applyAction(s, 1, bot.choose(s, 1)).state;
  return s.winner === null && s.toAct === 1 ? applyAction(s, 1, { type: 'end' }).state : s;
}

function playTactics(l: TacticsLesson, line: TacticsAction[]): LessonResult {
  let s = tacticsLessonState(l);
  const bot = tacticsBot(l.foeLevel, l.seed);
  try {
    for (const a of line) {
      if (s.winner !== null || a.type === 'forfeit') return FAILED;
      s = tacticsFoeTurn(l, applyAction(s, 0, a).state, bot);
    }
  } catch {
    return FAILED;
  }
  return tacticsResult(l, s);
}

/// your own turns played so far on a lesson board: 1 during your first
export const tacticsTurn = (l: TacticsLesson, s: TacticsState) => Math.floor((s.turn - (l.turn ?? 1)) / 2) + 1;

/// the result of a finished (or abandoned) Tactics lesson; turns count your own turns
export function tacticsResult(l: TacticsLesson, s: TacticsState): LessonResult {
  const mine = s.units.filter((u) => u.side === 0);
  const hp = mine.reduce((x, u) => x + Math.max(0, u.hp), 0) / mine.reduce((x, u) => x + u.maxHp, 0);
  return score(l, s.winner === 0, tacticsTurn(l, s), mine.filter((u) => u.fainted).length, hp);
}

/// whether a Tactics gate lets this action through: every field the gate names must match
export function tacticsGateAllows(g: TacticsGate | undefined, a: TacticsAction): boolean {
  if (!g) return true;
  if (g.type !== a.type) return false;
  const want = g as Record<string, unknown>;
  const got = a as Record<string, unknown>;
  return Object.keys(want).every((k) => JSON.stringify(want[k]) === JSON.stringify(got[k]));
}

/// the coach steps of a Tactics lesson at one point: your turn number and actions taken in it
export const tacticsCoachAt = (l: TacticsLesson, turn: number, step: number) => l.coach.filter((c) => c.turn === turn && (c.step ?? 0) === step);

/// replays a player's line from the lesson's start; pure and deterministic
export function playLesson(l: Lesson, line: unknown): LessonResult {
  if (!Array.isArray(line) || line.length > MAX_LESSON_LINE || !line.every((a) => a && typeof a === 'object' && typeof a.type === 'string')) return FAILED;
  try {
    return l.kind === 'classic' ? playClassic(l, line as ClassicInput[]) : playTactics(l, line as TacticsAction[]);
  } catch {
    return FAILED;
  }
}

// ---------- progress ----------

/// best stars per lesson id
export type Stars = Record<string, number>;

export const lessonsOf = (pool: readonly Lesson[], chapter: string) => pool.filter((l) => l.chapter === chapter).sort((a, b) => a.order - b.order);

/// every lesson of the chapter won at least once
export const chapterDone = (pool: readonly Lesson[], chapter: string, stars: Stars) => {
  const ls = lessonsOf(pool, chapter);
  return ls.length > 0 && ls.every((l) => (stars[l.id] ?? 0) > 0);
};

/// a chapter opens once the one it follows is finished
export function chapterOpen(pool: readonly Lesson[], chapters: readonly Chapter[], id: string, stars: Stars): boolean {
  const c = chapters.find((x) => x.id === id);
  return !c?.after || chapterDone(pool, c.after, stars);
}

/// a lesson opens once the one before it on its path (or class track) is won, and its chapter is open
export function unlocked(pool: readonly Lesson[], l: Lesson, stars: Stars, chapters?: readonly Chapter[]): boolean {
  if (chapters && !chapterOpen(pool, chapters, l.chapter, stars)) return false;
  const prev = lessonsOf(pool, l.chapter).filter((x) => x.order < l.order && x.track === l.track).pop();
  return !prev || (stars[prev.id] ?? 0) > 0;
}

/// the first lesson not yet won, in path order, in a chapter that is open; track chapters are
/// picked from, not walked
export function nextLesson(pool: readonly Lesson[], chapters: readonly Chapter[], stars: Stars): Lesson | null {
  for (const c of chapters)
    if (!c.tracks && chapterOpen(pool, chapters, c.id, stars)) for (const l of lessonsOf(pool, c.id)) if (!(stars[l.id] ?? 0)) return l;
  return null;
}

/// the title for winning every lesson of every chapter
export const ACADEMY_MASTER = 'Academy Master';

/// every chapter finished, Class Mastery included
export const academyMastered = (pool: readonly Lesson[], chapters: readonly Chapter[], stars: Stars) =>
  chapters.every((c) => chapterDone(pool, c.id, stars));

/// a class track's lessons, Meet to Master
export const trackOf = (pool: readonly Lesson[], cls: ArchetypeId) => pool.filter((l) => l.track === cls).sort((a, b) => (a.tier ?? 0) - (b.tier ?? 0));

/// every tier of the class won: the player has earned its Master title
export const trackMastered = (pool: readonly Lesson[], cls: ArchetypeId, stars: Stars) => {
  const ls = trackOf(pool, cls);
  return ls.length > 0 && ls.every((l) => (stars[l.id] ?? 0) > 0);
};

/// the title a mastered class gives, e.g. "Fox Master"
export const masterTitle = (cls: ArchetypeId) => `${ARCHETYPES.find((a) => a.id === cls)?.name ?? cls} Master`;

/// what other players may see of someone's Academy: titles earned, nothing about lessons or stars
export interface AcademyTitles {
  /// every chapter finished
  master: boolean;
  /// chapter badges earned, in path order (e.g. "Academy Graduate")
  badges: string[];
  /// classes whose track is mastered, in class order; `masterTitle` names each
  classes: ArchetypeId[];
}

export const academyTitles = (pool: readonly Lesson[], chapters: readonly Chapter[], stars: Stars): AcademyTitles => ({
  master: academyMastered(pool, chapters, stars),
  badges: chapters.filter((c) => c.badge && chapterDone(pool, c.id, stars)).map((c) => c.badge!),
  classes: ARCHETYPES.map((a) => a.id).filter((cls) => trackMastered(pool, cls, stars)),
});

/// the one title to show beside a name: Academy Master, else the latest badge, else a class title
export const topTitle = (t: AcademyTitles): string | null =>
  t.master ? ACADEMY_MASTER : t.badges.length > 1 ? t.badges[t.badges.length - 1] : t.classes.length ? masterTitle(t.classes[0]) : t.badges[0] ?? null;
