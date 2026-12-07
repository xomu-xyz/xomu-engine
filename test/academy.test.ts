import { describe, expect, it } from 'vitest';
import {
  ACADEMY_MASTER, ARCHETYPES, academyTitles, topTitle, CHAPTERS, LESSONS, MOVES, TRACKS, academyMastered, active, applyReplacement, chapterOpen, lessonTurn, chapterDone, foeAction,
  gateAllows, legalActions, lessonBattle, lessonsOf, masterTitle, needsReplacement, nextLesson, playLesson, puzzles, replacements, searchLesson, tactics,
  tacticsCoachAt, tacticsGateAllows, tacticsLessonState, tacticsTurn, trackMastered, trackOf, unlocked,
  type ClassicInput, type ClassicLesson, type LessonLine, type TacticsLesson,
} from '../src';

const M = (slot: number): ClassicInput => ({ type: 'move', slot });
/// a careless line for each lesson: the first move every turn, never swapping
const WRONG: Record<string, ClassicInput[]> = {
  'basics-1': [M(0), M(0), M(0)],
  'basics-2': [M(0), M(0), M(0), M(0), M(0)],
  'basics-3': [M(0), M(0)],
  'basics-4': [M(0), M(0), M(0)],
  'basics-5': [M(0), { type: 'replace', to: 2 }, M(0), M(0), M(0)],
  'basics-6': [M(0), M(0), M(0), M(0), M(0), M(0), { type: 'replace', to: 1 }, M(0), M(0), M(0), M(0), { type: 'replace', to: 2 }, M(0)],
};

/// Class Mastery's careless line: the first move that is not the class's signature, every turn
function careless(l: ClassicLesson): ClassicInput[] {
  const sig = TRACKS.find((t) => t.cls === l.track)!.signature;
  const s = lessonBattle(l);
  const line: ClassicInput[] = [];
  while (s.winner === null && line.length < 12) {
    if (needsReplacement(s, 0)) {
      const to = replacements(s, 0)[0];
      line.push({ type: 'replace', to });
      applyReplacement(s, 0, to);
      continue;
    }
    const a = legalActions(s, 0).find((x) => x.type === 'move' && active(s, 0).moves[x.slot] !== sig) ?? legalActions(s, 0)[0];
    line.push(a);
    lessonTurn(l, s, a);
  }
  return line;
}

const MASTERY = LESSONS.filter((l): l is ClassicLesson => l.chapter === 'mastery' && l.kind === 'classic');
for (const l of MASTERY) WRONG[l.id] = careless(l);

/// the later chapters' careless line: the first legal action every turn, the first Xomu in after a faint
function firstEvery(l: ClassicLesson): ClassicInput[] {
  const s = lessonBattle(l);
  const line: ClassicInput[] = [];
  while (s.winner === null && line.length < 14) {
    if (needsReplacement(s, 0)) {
      const to = replacements(s, 0)[0];
      line.push({ type: 'replace', to });
      applyReplacement(s, 0, to);
      continue;
    }
    const a = legalActions(s, 0)[0];
    line.push(a);
    lessonTurn(l, s, a);
  }
  return line;
}
const LATER = ['elements', 'team', 'advanced'];
for (const l of LESSONS) if (l.kind === 'classic' && LATER.includes(l.chapter)) WRONG[l.id] = firstEvery(l);
// on the board the careless player just ends the turn
for (const l of LESSONS) if (l.kind === 'tactics') WRONG[l.id] = [{ type: 'end' }] as never;

/// what every three-star line of a lesson must do: the idea it teaches. Lessons left out are either
/// walked through by gates that already force the idea, or (the final exams) too long to search
const MUST: Record<string, (x: LessonLine) => boolean> = {
  'elements-1': (x) => ['wood_strike', 'earth_strike', 'fire_strike'].every((m) => x.played.includes(m)),
  // arrive by the feeding circle: Wood into Fire, then Fire into Earth
  'elements-2': (x) => swapsTo(x, 1) && swapsTo(x, 2) && before(x, 'fire_ult', 'earth_tech'),
  'elements-3': (x) => before(x, 'water_util', 'thunder_tech'),
  // the big hit comes first
  'elements-4': (x) => x.played[0] === 'dark_tech' && x.line[0].type === 'move',
  'elements-5': (x) => swapsTo(x, 1) && swapsTo(x, 0) && x.played.includes('spirit_tech') && x.played.includes('poison_tech'),
  'elements-6': (x) => x.played.includes('fire_strike') && x.played.includes('ice_strike'),
  // the healer dances and the tank comes in to take the Break
  'team-1': (x) => x.played.includes('sig_crane') && swapsTo(x, 1),
  'team-2': (x) => before(x, 'metal_util', 'sig_beetle'),
  'team-3': (x) => x.played.includes('sig_ape'),
  'team-4': (x) => x.played.includes('sound_util'),
  'team-5': (x) => x.played.includes('thunder_tech'),
  // Guard on the Strike turns, attack on the Break turns
  'advanced-1': (x) => x.line.filter((a) => a.type === 'guard').length === 2,
  'advanced-2': (x) => before(x, 'fire_break', 'fire_ult'),
  'advanced-3': (x) => before(x, 'water_util', 'thunder_ult'),
  'advanced-4': (x) => x.played.includes('sig_deer'),
};
/// the line swaps (by choice) to this team slot
function swapsTo(x: LessonLine, to: number) {
  return x.line.some((a) => a.type === 'switch' && a.to === to);
}
/// both moves are played, the first one earlier
function before(x: LessonLine, a: string, b: string) {
  const i = x.played.indexOf(a);
  return i >= 0 && x.played.indexOf(b) > i;
}

/// the board rule each one-turn Tactics lesson teaches, read from the engine's events
type Ev = tactics.TacticsEvent;
const BOARD_RULE: Record<string, (evs: Ev[]) => boolean> = {
  'tactics-1': (evs) => evs.some((e) => e.k === 'moved' && e.unit === 0),
  'tactics-2': (evs) => evs.some((e) => e.k === 'damage' && e.source === 'skill' && e.flank === 'side'),
  'tactics-3': (evs) => evs.some((e) => e.k === 'damage' && e.flank === 'back'),
  'tactics-4': (evs) => evs.some((e) => e.k === 'collision'),
  'tactics-5': (evs) => evs.some((e) => e.k === 'reaction' && e.reaction === 'overload'),
  // the free hit has to land first to pay for the second
  'tactics-6': (evs) => evs.filter((e) => e.k === 'skill').map((e) => (e as { move: string }).move).join() === 'metal_strike,fire_tech',
};

/// every first-turn line of up to `depth` actions that wins before the turn ends
function boardWins(l: TacticsLesson, depth: number, visit: (evs: Ev[]) => void) {
  const walk = (s: tactics.TacticsState, d: number, evs: Ev[]) => {
    for (const a of tactics.legalActions(s, 0)) {
      if (a.type === 'forfeit' || a.type === 'end') continue;
      const r = tactics.applyAction(s, 0, a);
      if (r.state.winner === 0) visit([...evs, ...r.events]);
      else if (r.state.toAct === 0 && d > 1) walk(r.state, d - 1, [...evs, ...r.events]);
    }
  };
  walk(tacticsLessonState(l), depth, []);
}

describe('academy lessons', () => {
  it('has unique ids, known chapters and contiguous order', () => {
    expect(new Set(LESSONS.map((l) => l.id)).size).toBe(LESSONS.length);
    for (const c of CHAPTERS) lessonsOf(LESSONS, c.id).forEach((l, i) => expect(l.order).toBe(i + 1));
    for (const l of LESSONS) expect(CHAPTERS.some((c) => c.id === l.chapter)).toBe(true);
    expect(lessonsOf(LESSONS, 'basics')).toHaveLength(6);
  });

  for (const l of LESSONS) {
    describe(l.id, () => {
      it('the intended line earns three stars', () => {
        expect(playLesson(l, l.solution)).toMatchObject({ won: true, stars: 3 });
      });

      it('a careless line does not', () => {
        const r = playLesson(l, WRONG[l.id]);
        expect(r.illegal).toBeUndefined();
        expect(r.stars).toBeLessThan(3);
      });

      it('every coach gate is on the intended line and points at a real move', () => {
        if (l.kind === 'tactics') return expectBoardGates(l);
        for (const c of l.coach) {
          if (c.spot?.startsWith('move:')) expect(MOVES[c.spot.slice(5)]).toBeDefined();
          if (c.gate?.type === 'move') expect([...l.mine.flatMap((u) => u.moves)]).toContain(c.gate.move);
        }
        expectGatesOnSolution(l);
      });

      it('the scripted foe plays every scripted move on the intended line', () => {
        if (l.kind !== 'classic' || !l.foe.script) return;
        const s = lessonBattle(l);
        for (const a of l.solution) {
          if (a.type === 'replace') {
            applyReplacement(s, 0, a.to);
            continue;
          }
          const want = l.foe.script[s.turn - 1];
          const got = foeAction(l, s);
          if (typeof want === 'string' && want !== 'guard' && want !== 'pass') expect(got).toEqual({ type: 'move', slot: s.sides[1].team[s.sides[1].active].moves.indexOf(want) });
          else if (want === 'guard') expect(got).toEqual({ type: 'guard' });
          else if (typeof want === 'object') expect(got).toEqual({ type: 'switch', to: want.switch });
          lessonTurn(l, s, a);
        }
      });

      it('a gate only ever ends a run of coach steps', () => {
        const points = new Map<string, boolean[]>();
        for (const c of l.coach) {
          const k = `${c.turn}:${c.phase ?? 'action'}:${c.step ?? 0}`;
          points.set(k, [...(points.get(k) ?? []), !!c.gate]);
        }
        for (const gates of points.values()) expect(gates.slice(0, -1)).not.toContain(true);
      });

      it('replays the same result every time', () => {
        expect(playLesson(l, l.solution)).toEqual(playLesson(l, l.solution));
      });

      if (MUST[l.id] && l.kind === 'classic')
        it('gives three stars only to lines that use the idea it teaches', () => {
          let perfect = 0;
          searchLesson(l, l.solution.length, (x) => {
            if (x.result.stars < 3) return;
            perfect++;
            expect(MUST[l.id](x), JSON.stringify(x.line)).toBe(true);
          });
          expect(perfect).toBeGreaterThan(0);
        });

      if (BOARD_RULE[l.id] && l.kind === 'tactics')
        it('wins in one turn only through the board rule it teaches', () => {
          let wins = 0;
          boardWins(l, 3, (evs) => {
            wins++;
            expect(BOARD_RULE[l.id](evs)).toBe(true);
          });
          expect(wins).toBeGreaterThan(0);
        });
    });
  }

  describe('later chapters', () => {
    it('gives every chapter a mentor and a badge, and opens them in order', () => {
      for (const c of CHAPTERS) {
        expect(c.mentor.name, c.id).toBeTruthy();
        expect(c.badge, c.id).toBeTruthy();
        if (c.after) expect(CHAPTERS.some((x) => x.id === c.after)).toBe(true);
      }
      expect(CHAPTERS.map((c) => c.id)).toEqual(['basics', 'elements', 'mastery', 'team', 'advanced', 'tactics']);
      expect(lessonsOf(LESSONS, 'elements')).toHaveLength(6);
      expect(lessonsOf(LESSONS, 'team')).toHaveLength(5);
      expect(lessonsOf(LESSONS, 'advanced')).toHaveLength(5);
      expect(lessonsOf(LESSONS, 'tactics').every((l) => l.kind === 'tactics')).toBe(true);
      const done = (...ids: string[]) => Object.fromEntries(ids.flatMap((c) => lessonsOf(LESSONS, c)).map((l) => [l.id, 1]));
      expect(chapterOpen(LESSONS, CHAPTERS, 'elements', {})).toBe(false);
      expect(chapterOpen(LESSONS, CHAPTERS, 'tactics', done('basics'))).toBe(true);
      expect(chapterOpen(LESSONS, CHAPTERS, 'team', done('basics'))).toBe(false);
      expect(chapterOpen(LESSONS, CHAPTERS, 'advanced', done('basics', 'elements'))).toBe(false);
      expect(chapterOpen(LESSONS, CHAPTERS, 'advanced', done('basics', 'elements', 'team'))).toBe(true);
    });

    it('walks the path chapter by chapter, skipping chapters that are still shut', () => {
      const done = (...ids: string[]) => Object.fromEntries(ids.flatMap((c) => lessonsOf(LESSONS, c)).map((l) => [l.id, 1]));
      expect(nextLesson(LESSONS, CHAPTERS, done('basics'))?.id).toBe('elements-1');
      expect(nextLesson(LESSONS, CHAPTERS, done('basics', 'elements'))?.id).toBe('team-1');
      // Tactics opens beside the classic path and comes up once that path is done
      expect(nextLesson(LESSONS, CHAPTERS, done('basics', 'elements', 'team', 'advanced'))?.id).toBe('tactics-1');
      expect(nextLesson(LESSONS, CHAPTERS, done('basics', 'elements', 'team', 'advanced', 'tactics'))).toBeNull();
    });

    it('names an Academy Master only once every chapter is finished', () => {
      const all = Object.fromEntries(LESSONS.map((l) => [l.id, 1]));
      expect(ACADEMY_MASTER).toBe('Academy Master');
      expect(academyMastered(LESSONS, CHAPTERS, all)).toBe(true);
      expect(academyMastered(LESSONS, CHAPTERS, { ...all, 'mastery-fox-3': 0 })).toBe(false);
      expect(academyMastered(LESSONS, CHAPTERS, { ...all, 'tactics-8': 0 })).toBe(false);
    });

    it('Ranked Day only works because of the weather', () => {
      const l = LESSONS.find((x) => x.id === 'team-5') as ClassicLesson;
      expect(playLesson(l, l.solution).stars).toBe(3);
      expect(playLesson({ ...l, weather: undefined }, l.solution).stars).toBe(0);
    });

    it('the final exam plays the Trainer bot', () => {
      const l = LESSONS.find((x) => x.id === 'advanced-5') as ClassicLesson;
      expect(l.foe.then).toBe('intermediate');
      expect(l.foe.telegraph).toBeFalsy();
    });

    it('the Altar lesson wins by holding the Altar, not by knockouts', () => {
      const l = LESSONS.find((x) => x.id === 'tactics-7') as TacticsLesson;
      let s = tacticsLessonState(l);
      const bot = tactics.tacticsBot(l.foeLevel, l.seed);
      for (const a of l.solution) {
        s = tactics.applyAction(s, 0, a).state;
        for (let i = 0; i < 40 && s.winner === null && s.toAct === 1; i++) s = tactics.applyAction(s, 1, bot.choose(s, 1)).state;
      }
      expect(s.reason).toBe('altar');
      expect(tacticsTurn(l, s)).toBe(3);
    });

    it('a Tactics gate checks every field it names', () => {
      const g = { type: 'move' as const, unit: 0, to: [1, 3] as tactics.Pos };
      expect(tacticsGateAllows(g, { type: 'move', unit: 0, to: [1, 3] })).toBe(true);
      expect(tacticsGateAllows(g, { type: 'move', unit: 0, to: [1, 4] })).toBe(false);
      expect(tacticsGateAllows(g, { type: 'end' })).toBe(false);
      expect(tacticsGateAllows(undefined, { type: 'end' })).toBe(true);
    });
  });

  it('names public titles from stars alone', () => {
    const done = (...ids: string[]) => Object.fromEntries(ids.flatMap((c) => lessonsOf(LESSONS, c)).map((l) => [l.id, 1]));
    expect(academyTitles(LESSONS, CHAPTERS, {})).toEqual({ master: false, badges: [], classes: [] });
    expect(topTitle(academyTitles(LESSONS, CHAPTERS, {}))).toBeNull();
    const grad = academyTitles(LESSONS, CHAPTERS, done('basics'));
    expect(grad).toEqual({ master: false, badges: ['Academy Graduate'], classes: [] });
    expect(topTitle(grad)).toBe('Academy Graduate');
    const fox = Object.fromEntries(trackOf(LESSONS, 'fox').map((l) => [l.id, 2]));
    expect(topTitle(academyTitles(LESSONS, CHAPTERS, { ...done('basics'), ...fox }))).toBe('Fox Master');
    expect(topTitle(academyTitles(LESSONS, CHAPTERS, done('basics', 'elements')))).toBe('Element Sage');
    const all = academyTitles(LESSONS, CHAPTERS, Object.fromEntries(LESSONS.map((l) => [l.id, 1])));
    expect(all.master).toBe(true);
    expect(all.classes).toHaveLength(ARCHETYPES.length);
    expect(topTitle(all)).toBe(ACADEMY_MASTER);
  });

  describe('Class Mastery', () => {
    it('gives every class a Meet, Use it and Master lesson', () => {
      expect(TRACKS.map((t) => t.cls)).toEqual(ARCHETYPES.map((a) => a.id));
      for (const t of TRACKS) {
        expect(MOVES[t.signature]).toBeDefined();
        expect(trackOf(LESSONS, t.cls).map((l) => [l.id, l.tier])).toEqual([1, 2, 3].map((n) => [`mastery-${t.cls}-${n}`, n]));
        for (const l of trackOf(LESSONS, t.cls)) expect((l as ClassicLesson).mine[0].cls).toBe(t.cls);
      }
      expect(MASTERY).toHaveLength(60);
    });

    it('each Meet lesson walks the player through the signature', () => {
      for (const l of MASTERY.filter((x) => x.tier === 1)) {
        const sig = TRACKS.find((t) => t.cls === l.track)!.signature;
        expect(l.coach.some((c) => c.gate?.type === 'move' && c.gate.move === sig), l.id).toBe(true);
      }
    });

    it('Meet the Deer gives three stars only to lines that Bloom', () => {
      const l = MASTERY.find((x) => x.id === 'mastery-deer-1')!;
      let perfect = 0;
      searchLesson(l, l.solution.length, (x) => {
        if (x.result.stars < 3) return;
        perfect++;
        expect(x.played, JSON.stringify(x.line)).toContain('sig_deer');
      });
      expect(perfect).toBeGreaterThan(0);
    });

    it('Use it and Master lessons give three stars only to lines that play the signature', () => {
      for (const l of MASTERY.filter((x) => x.tier !== 1)) {
        const sig = TRACKS.find((t) => t.cls === l.track)!.signature;
        let perfect = 0;
        searchLesson(l, l.solution.length, (x) => {
          if (x.result.stars < 3) return;
          perfect++;
          expect(x.played, `${l.id}: ${JSON.stringify(x.line)}`).toContain(sig);
        });
        expect(perfect, l.id).toBeGreaterThan(0);
        // a Master lesson is a puzzle: a handful of perfect lines at most
        if (l.tier === 3) expect(perfect, l.id).toBeLessThanOrEqual(3);
        // a Use it lesson asks for the idea, not one exact line, but not for nothing either
        else expect(perfect, l.id).toBeLessThanOrEqual(8);
        expect(l.coach.length, l.id).toBeLessThanOrEqual(l.tier === 3 ? 1 : 2);
        expect(l.coach.some((c) => c.gate), l.id).toBe(false);
      }
    });

    it('opens after Basics, tier by tier, and names a master', () => {
      const basics = Object.fromEntries(lessonsOf(LESSONS, 'basics').map((l) => [l.id, 1]));
      const [meet, use, master] = trackOf(LESSONS, 'fox');
      expect(chapterOpen(LESSONS, CHAPTERS, 'mastery', {})).toBe(false);
      expect(unlocked(LESSONS, meet, {}, CHAPTERS)).toBe(false);
      expect(unlocked(LESSONS, meet, basics, CHAPTERS)).toBe(true);
      expect(unlocked(LESSONS, use, basics, CHAPTERS)).toBe(false);
      expect(unlocked(LESSONS, use, { ...basics, [meet.id]: 1 }, CHAPTERS)).toBe(true);
      expect(unlocked(LESSONS, master, { ...basics, [meet.id]: 3 }, CHAPTERS)).toBe(false);
      // another class's lessons never gate this track
      expect(unlocked(LESSONS, trackOf(LESSONS, 'goat')[0], basics, CHAPTERS)).toBe(true);
      const done = { [meet.id]: 1, [use.id]: 2, [master.id]: 1 };
      expect(trackMastered(LESSONS, 'fox', done)).toBe(true);
      expect(trackMastered(LESSONS, 'fox', { ...done, [master.id]: 0 })).toBe(false);
      expect(masterTitle('fox')).toBe('Fox Master');
      // class tracks are picked, not walked: after Basics the path goes on to Elements
      expect(nextLesson(LESSONS, CHAPTERS, basics)?.id).toBe('elements-1');
    });
  });

  it('rejects illegal and malformed lines', () => {
    const l = LESSONS[0] as ClassicLesson;
    expect(playLesson(l, [{ type: 'move', slot: 1 }]).illegal).toBe(true); // 2 Energy needed, 1 held
    expect(playLesson(l, [{ type: 'replace', to: 0 }]).illegal).toBe(true);
    expect(playLesson(l, [...l.solution, M(0)]).illegal).toBe(true);
    expect(playLesson(l, 'nope').illegal).toBe(true);
    expect(playLesson(l, [null]).illegal).toBe(true);
  });

  it('the telegraphed intent is the move the foe plays', () => {
    const l = LESSONS.find((x) => x.id === 'basics-4') as ClassicLesson;
    const s = lessonBattle(l);
    expect(foeAction(l, s)).toEqual({ type: 'move', slot: 1 });
  });

  it('opens lessons in order and finishes a chapter once every lesson is won', () => {
    const ls = lessonsOf(LESSONS, 'basics');
    expect(unlocked(LESSONS, ls[0], {})).toBe(true);
    expect(unlocked(LESSONS, ls[1], {})).toBe(false);
    expect(unlocked(LESSONS, ls[1], { [ls[0].id]: 1 })).toBe(true);
    expect(nextLesson(LESSONS, CHAPTERS, { [ls[0].id]: 3 })?.id).toBe(ls[1].id);
    const all = Object.fromEntries(ls.map((l) => [l.id, 1]));
    expect(chapterDone(LESSONS, 'basics', all)).toBe(true);
    expect(chapterDone(LESSONS, 'basics', { ...all, [ls[5].id]: 0 })).toBe(false);
  });

  it('plays Tactics-board lessons through the same format', () => {
    const w = puzzles.WARMUP;
    const l: TacticsLesson = {
      kind: 'tactics', id: 'tactics-test', chapter: 'tactics', order: 1, seed: 7, title: 'Overload', concept: 'reactions', blurb: '', outro: '',
      mine: w.mine, foes: w.foes, energy: w.energy, foeLevel: 0, coach: [],
      goals: [{ kind: 'win' }, { kind: 'turns', max: 1 }, { kind: 'faints', max: 0 }],
      solution: w.solution,
    };
    expect(playLesson(l, l.solution)).toMatchObject({ won: true, stars: 3 });
    expect(playLesson(l, [{ type: 'end' }]).won).toBe(false);
    expect(playLesson(l, [{ type: 'skill', unit: 0, move: 'nope', target: [0, 0] }]).illegal).toBe(true);
  });
});

/// walks a board lesson's solution and checks each gate (by your turn and step) lets it through
function expectBoardGates(l: TacticsLesson) {
  let s = tacticsLessonState(l);
  const bot = tactics.tacticsBot(l.foeLevel, l.seed);
  let turn = 0;
  let step = 0;
  for (const a of l.solution) {
    const t = tacticsTurn(l, s);
    if (t !== turn) (turn = t, step = 0);
    const gate = tacticsCoachAt(l, turn, step).find((c) => c.gate)?.gate;
    expect(tacticsGateAllows(gate, a), `turn ${turn} step ${step}`).toBe(true);
    s = tactics.applyAction(s, 0, a).state;
    step++;
    for (let i = 0; i < 40 && s.winner === null && s.toAct === 1; i++) s = tactics.applyAction(s, 1, bot.choose(s, 1)).state;
    if (s.winner === null && s.toAct === 1) s = tactics.applyAction(s, 1, { type: 'end' }).state;
  }
  for (const c of l.coach) if (c.spot?.startsWith('skill:')) expect(MOVES[c.spot.slice(6)]).toBeDefined();
  expect(s.winner).toBe(0);
}

/// walks the solution and checks each gate lets the intended input through
function expectGatesOnSolution(l: ClassicLesson) {
  const s = lessonBattle(l);
  for (const a of l.solution) {
    const phase = a.type === 'replace' ? 'replace' : 'action';
    const gate = l.coach.find((c) => c.turn === s.turn && (c.phase ?? 'action') === phase && c.gate)?.gate;
    expect(gateAllows(gate, a, s)).toBe(true);
    if (a.type === 'replace') applyReplacement(s, 0, a.to);
    else lessonTurn(l, s, a);
  }
  expect(s.winner).toBe(0);
}
