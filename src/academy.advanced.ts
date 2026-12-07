// Chapter 5, Advanced: reading an opponent who hides their moves. No telegraphs here: the player
// reads the Opponent tendencies bar, the rules about Guard, the setup turns a Guard cannot stop,
// the turn limit, and finally a full match against the Trainer bot on a fixed seed.
// Our lesson checker searches every line of the puzzles; the tests here hold the result.
// Ids are stored with progress: never rename one that has shipped.
import type { ClassicInput, ClassicLesson, FoeMove } from './academy';

const M = (slot: number): ClassicInput => ({ type: 'move', slot });
const G: ClassicInput = { type: 'guard' };
const SW = (to: number): ClassicInput => ({ type: 'switch', to });
const R = (to: number): ClassicInput => ({ type: 'replace', to });
const loop = (...p: FoeMove[]): FoeMove[] => Array.from({ length: 14 }, (_, i) => p[i % p.length]);

type Draft = Omit<ClassicLesson, 'kind' | 'chapter' | 'order'>;
const lesson = (order: number, d: Draft): ClassicLesson => ({ kind: 'classic', chapter: 'advanced', order, maxTurns: 12, ...d });

export const ADVANCED_LESSONS: ClassicLesson[] = [
  lesson(1, {
    id: 'advanced-1', seed: 5101, title: 'Read the Habit', concept: 'The tendencies bar shows their pattern',
    blurb: 'No more telegraphs. This foe has a habit, and the tendencies bar gives it away.',
    mine: [{ cls: 'tiger', els: ['metal'], moves: ['metal_strike', 'metal_tech'], name: 'Sable' }],
    foes: [{ cls: 'turtle', els: ['earth'], moves: ['earth_strike', 'earth_break'], name: 'Bulwark', khi: 1, hp: 0.8 }],
    foe: { script: loop('earth_strike', 'earth_break') },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 5 }, { kind: 'hp', min: 0.7 }],
    coach: [
      { turn: 1, text: "I'm Grandmaster Ngoc. From here on, nobody shows you their next move. You read them.", spot: 'hud:foe' },
      { turn: 1, text: 'When you know nothing yet, a Guard is a cheap way to watch: it blocks a Strike and earns 2 Energy.', spot: 'guard', gate: { type: 'guard' } },
      { turn: 2, text: 'Bulwark struck into your Guard. Your move now: Guard again is not allowed, so attack. A Strike that lands first also halves a Break.', spot: 'habit' },
      { turn: 3, text: 'This is the Opponent tendencies bar: what the foe played, oldest first. Strike, then Break. What comes next?', spot: 'habit' },
    ],
    solution: [G, M(1), G, M(1)],
    outro: 'Strike, Break, Strike, Break. Most players have a rhythm. Watch the bar, then answer the move before it happens.',
  }),
  lesson(2, {
    id: 'advanced-2', seed: 5102, title: 'Guard or Break?', concept: 'No Guard twice in a row, none while Stunned',
    blurb: 'Two rules tell you when a Guard is impossible. Those are the turns for your biggest hits.',
    mine: [{ cls: 'boar', els: ['fire'], moves: ['fire_strike', 'fire_break', 'fire_ult'], name: 'Bristle', khi: 5 }],
    foes: [{ cls: 'turtle', els: ['earth'], moves: ['earth_strike', 'earth_tech'], name: 'Bastion', khi: 2 }],
    foe: { script: loop('guard', 'earth_strike') },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 2 }, { kind: 'faints', max: 0 }],
    coach: [
      { turn: 1, text: 'Bastion guards on every turn it is allowed to. Two rules say when it is not: nobody Guards two turns in a row, and a Stunned Xomu cannot Guard.', spot: 'hud:foe' },
      { turn: 1, text: 'Right now nothing stops it, so expect a Guard. Break it.', spot: 'move:fire_break', gate: { type: 'move', move: 'fire_break' } },
      { turn: 2, text: 'It guarded last turn, and your Break stunned it: two reasons it cannot Guard now. That makes your Ultimate safe.', spot: 'move:fire_ult', gate: { type: 'move', move: 'fire_ult' } },
    ],
    solution: [M(1), M(2)],
    outro: 'A Guard is only a threat on turns it is allowed. Count them, and your biggest hits never bounce.',
  }),
  lesson(3, {
    id: 'advanced-3', seed: 5103, title: 'Free Turns', concept: 'Set up while they Guard',
    blurb: 'A Guard stops attacks, not setup. Soak them while they hide, then strike when they cannot.',
    mine: [{ cls: 'koi', els: ['water', 'thunder'], moves: ['thunder_strike', 'thunder_tech', 'water_util', 'thunder_ult'], name: 'Tempest', khi: 5 }],
    foes: [{ cls: 'turtle', els: ['water'], moves: ['water_strike', 'water_tech'], name: 'Moat', khi: 2 }],
    foe: { script: loop('guard', 'water_strike') },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 2 }, { kind: 'hp', min: 0.8 }],
    coach: [
      { turn: 1, text: 'Moat guards on every turn it may, like Bastion did. Ninefold Thunder alone will not drop it. What can you do on a turn your attacks would bounce?', spot: 'hud:foe' },
    ],
    solution: [M(2), M(3)],
    outro: 'Their Guard turn became your setup turn, and the Soak made the next hit land 30% harder. Tempo is turning their safe turns into yours.',
  }),
  lesson(4, {
    id: 'advanced-4', seed: 5104, title: 'The Last Turns', concept: 'At the turn limit, more HP wins',
    blurb: 'Two turns left and no knockout in sight. Count the HP, not the hits.',
    maxTurns: 3,
    mine: [{ cls: 'deer', els: ['wood'], moves: ['wood_strike', 'wood_tech', 'sig_deer'], name: 'Willow', khi: 2, hp: 0.35 }],
    foes: [{ cls: 'turtle', els: ['water'], moves: ['water_strike', 'water_tech'], name: 'Old Oak', khi: 1, hp: 0.65 }],
    foe: { script: loop('water_strike') },
    goals: [{ kind: 'win' }, { kind: 'faints', max: 0 }, { kind: 'hp', min: 0.55 }],
    coach: [
      { turn: 1, text: 'This battle ends after turn 3. If nobody is knocked out by then, each side adds up its HP, as a share of full, and the bigger share wins.', spot: 'turn' },
      { turn: 1, text: 'Old Oak has more HP left than Willow, and you cannot knock it out in three turns. Do not race it. Make your own share bigger than its.', spot: 'hud:me' },
    ],
    solution: [M(2), G, M(2)],
    outro: 'Two Spirit Blooms with a Guard between them: your share grew while Oak never caught up. Near the limit, healing and guarding win games.',
  }),
  lesson(5, {
    id: 'advanced-5', seed: 5105, title: 'Final Exam', concept: 'A full 3v3 against the Trainer bot',
    blurb: 'The Trainer bot swaps out of bad matchups and guards your big hits. Everything you know, in one match.',
    mine: [
      { cls: 'beetle', els: ['metal'], moves: ['metal_strike', 'sig_beetle', 'metal_tech', 'metal_ult'], name: 'Anvil' },
      { cls: 'koi', els: ['water'], moves: ['water_strike', 'water_break', 'water_tech', 'water_ult'], name: 'Ripple' },
      { cls: 'eagle', els: ['thunder'], moves: ['thunder_strike', 'thunder_break', 'thunder_tech', 'sig_eagle'], name: 'Volt' },
    ],
    foes: [
      { cls: 'deer', els: ['wood'], moves: ['wood_strike', 'wood_break', 'wood_tech', 'sig_deer'], name: 'Thicket' },
      { cls: 'boar', els: ['fire'], moves: ['fire_strike', 'fire_break', 'fire_tech', 'fire_ult'], name: 'Cinderhide' },
      { cls: 'toad', els: ['water'], moves: ['water_strike', 'water_break', 'water_tech', 'sig_toad'], name: 'Bogwise' },
    ],
    foe: { then: 'intermediate' },
    goals: [{ kind: 'win' }, { kind: 'faints', max: 1 }, { kind: 'turns', max: 12 }],
    coach: [
      { turn: 1, text: 'Final exam. No hints, no telegraphs: the Trainer bot plays for real. Read it, and use everything.', spot: 'hud:foe' },
    ],
    solution: [M(1), SW(1), M(1), M(0), M(2), M(0), R(2), M(0), M(2), M(0), M(0)],
    outro: 'You read a real opponent and beat it. You have learned everything the Academy teaches. The rest is ranked.',
  }),
];

void G; void SW; void R;
