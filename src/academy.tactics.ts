// The Tactics track: Xomu Tactics on the 6x7 board, one rule of the board per lesson. Most are
// one-turn positions where the coach walks the move through (each gate names the unit, tile and
// skill), then the Altar, and a last match against the board bot. Turn goals count your own turns.
// Our board checker prints each lesson and confirms that every first-turn win uses the
// rule it teaches; the tests here hold the result. Never rename a shipped id.
import type { TacticsLesson } from './academy';
import { WARMUP } from './puzzle';

type Draft = Omit<TacticsLesson, 'kind' | 'chapter' | 'order'>;
const lesson = (order: number, d: Draft): TacticsLesson => ({ kind: 'tactics', chapter: 'tactics', order, ...d });

export const TACTICS_LESSONS: TacticsLesson[] = [
  lesson(1, {
    id: 'tactics-1', seed: 6101, title: 'Every Class Moves', concept: 'Each class has its own way to move',
    blurb: 'A Horse jumps where a Tortoise could never walk. Learn to read how each Xomu moves.',
    energy: 2, foeLevel: 1,
    mine: [
      { cls: 'horse', els: ['fire'], moves: ['fire_strike'], at: [3, 4] },
      { cls: 'turtle', els: ['earth'], moves: ['earth_strike'], at: [4, 5] },
    ],
    foes: [{ cls: 'beetle', els: ['metal'], moves: ['metal_strike'], at: [1, 2], hp: 0.1 }],
    rocks: [[2, 3], [2, 2]],
    goals: [{ kind: 'win' }, { kind: 'turns', max: 1 }, { kind: 'faints', max: 0 }],
    coach: [
      { turn: 1, text: "I'm General Phong. On this board, every class moves its own way. Tortoises walk 1, Tigers walk 3, birds fly 3 over anything, Boars charge in a line.", spot: 'board' },
      { turn: 1, text: 'And Horses jump in an L, over rocks and Xomu alike. The beetle hides behind rocks, and a Strike only reaches the tile next to you. Jump here.', spot: 'tile:1,3', gate: { type: 'move', unit: 0, to: [1, 3] } },
      { turn: 1, step: 1, text: 'Moving is free, and each Xomu can move once and act once a turn. Now strike.', spot: 'skill:fire_strike', gate: { type: 'skill', unit: 0, move: 'fire_strike', target: [1, 2] } },
    ],
    solution: [{ type: 'move', unit: 0, to: [1, 3] }, { type: 'skill', unit: 0, move: 'fire_strike', target: [1, 2] }],
    outro: 'Before you move, ask how each Xomu gets around. Tap one and its blue tiles tell you.',
  }),
  lesson(2, {
    id: 'tactics-2', seed: 6102, title: 'Flank', concept: 'Hit from the side: +15%',
    blurb: 'Every Xomu faces one way. Hit it from the side and it cannot brace.',
    energy: 2, foeLevel: 1,
    mine: [{ cls: 'tiger', els: ['metal'], moves: ['metal_strike'], at: [2, 4] }],
    foes: [{ cls: 'goat', els: ['earth'], moves: ['earth_strike'], at: [2, 2], hp: 0.085 }],
    goals: [{ kind: 'win' }, { kind: 'turns', max: 1 }, { kind: 'faints', max: 0 }],
    coach: [
      { turn: 1, text: 'See the little arrow under each Xomu? That is where it faces. This goat faces down, toward you.', spot: 'unit:1' },
      { turn: 1, text: 'A hit from the front lands as usual. From the side it lands +15%, and that is just enough here. Walk to its side.', spot: 'tile:3,2', gate: { type: 'move', unit: 0, to: [3, 2] } },
      { turn: 1, step: 1, text: 'Now strike its flank.', spot: 'skill:metal_strike', gate: { type: 'skill', unit: 0, move: 'metal_strike', target: [2, 2] } },
    ],
    solution: [{ type: 'move', unit: 0, to: [3, 2] }, { type: 'skill', unit: 0, move: 'metal_strike', target: [2, 2] }],
    outro: 'Same claws, more damage, just by walking around. Before every hit, check which way the target faces.',
  }),
  lesson(3, {
    id: 'tactics-3', seed: 6103, title: 'Back Attack', concept: 'Hit from behind: +30%',
    blurb: 'The side is good. The back is better. Fly over and strike where it cannot see.',
    energy: 2, foeLevel: 1,
    mine: [{ cls: 'eagle', els: ['thunder'], moves: ['thunder_strike'], at: [2, 4] }],
    foes: [{ cls: 'dog', els: ['fire'], moves: ['fire_strike'], at: [2, 2], hp: 0.1 }],
    goals: [{ kind: 'win' }, { kind: 'turns', max: 1 }, { kind: 'faints', max: 0 }],
    coach: [
      { turn: 1, text: 'A hit from behind lands +30%, twice the flank bonus. The dog faces down, so its back is the tile above it.', spot: 'unit:1' },
      { turn: 1, text: 'Eagles fly 3 tiles over anything. Land behind it.', spot: 'tile:2,1', gate: { type: 'move', unit: 0, to: [2, 1] } },
      { turn: 1, step: 1, text: 'Strike its back.', spot: 'skill:thunder_strike', gate: { type: 'skill', unit: 0, move: 'thunder_strike', target: [2, 2] } },
    ],
    solution: [{ type: 'move', unit: 0, to: [2, 1] }, { type: 'skill', unit: 0, move: 'thunder_strike', target: [2, 2] }],
    outro: 'Front, side, back: x1, +15%, +30%. And the foe reads facings too, so think about where yours point when you end a move.',
  }),
  lesson(4, {
    id: 'tactics-4', seed: 6104, title: 'Wall Crash', concept: 'Knock them into a wall: +10% of max HP',
    blurb: 'A Break shoves its target back a tile. If something is in the way, it crashes.',
    energy: 2, foeLevel: 1,
    mine: [{ cls: 'beetle', els: ['metal'], moves: ['metal_strike', 'metal_break'], at: [2, 3] }],
    foes: [{ cls: 'cat', els: ['earth'], moves: ['earth_strike'], at: [2, 2], hp: 0.19 }],
    rocks: [[2, 1]],
    goals: [{ kind: 'win' }, { kind: 'turns', max: 1 }, { kind: 'faints', max: 0 }],
    coach: [
      { turn: 1, text: 'Break skills shove the target one tile away from you. If a rock, the edge or another Xomu is in the way, it crashes instead.', spot: 'tile:2,1' },
      { turn: 1, text: 'A crash costs the target 10% of its max HP, and a Xomu it hits too. That rock is perfect. Break.', spot: 'skill:metal_break', gate: { type: 'skill', unit: 0, move: 'metal_break', target: [2, 2] } },
    ],
    solution: [{ type: 'skill', unit: 0, move: 'metal_break', target: [2, 2] }],
    outro: 'Rocks, edges and crowds are weapons. Line the shove up before you swing.',
  }),
  lesson(5, {
    id: 'tactics-5', seed: 6105, title: 'Reactions', concept: 'Two elements on one target react',
    blurb: 'Every elemental hit leaves a mark. Hit the mark with the right element and it reacts.',
    energy: WARMUP.energy, foeLevel: 1,
    mine: WARMUP.mine, foes: WARMUP.foes, rocks: WARMUP.rocks,
    goals: [{ kind: 'win' }, { kind: 'turns', max: 1 }, { kind: 'faints', max: 0 }],
    coach: [
      { turn: 1, text: 'Every elemental hit leaves its element on the target as a mark. This rooster already carries a Fire mark: see the small icon over it.', spot: 'unit:1' },
      { turn: 1, text: 'Thunder on Fire sets off Overload: x1.25, a blast on Xomu next to it, and a knockback. A plain Spark falls short. Overload does not.', spot: 'skill:thunder_strike', gate: { type: 'skill', unit: 0, move: 'thunder_strike', target: [3, 3] } },
    ],
    solution: WARMUP.solution,
    outro: 'Fire and Water Vaporize, Fire and Ice Melt, Thunder and Water Electrocharge. Mark with one Xomu, react with the next.',
  }),
  lesson(6, {
    id: 'tactics-6', seed: 6106, title: 'Team Energy', concept: 'One Energy pool for the whole team',
    blurb: 'On the board your team shares one pool of Energy. Spend it in the right order.',
    energy: 1, foeLevel: 1,
    mine: [
      { cls: 'rat', els: ['metal'], moves: ['metal_strike'], at: [2, 3] },
      { cls: 'fox', els: ['fire'], moves: ['fire_strike', 'fire_tech'], at: [5, 2] },
    ],
    foes: [{ cls: 'turtle', els: ['earth'], moves: ['earth_strike'], at: [2, 2], hp: 0.19 }],
    goals: [{ kind: 'win' }, { kind: 'turns', max: 1 }, { kind: 'faints', max: 0 }],
    coach: [
      { turn: 1, text: 'Here Energy is one pool for your whole team. You have 1. You gain 2 each turn, 2 more for your first Guard each turn, and free hits give 1 back.', spot: 'energy' },
      { turn: 1, text: 'The fox\'s Blazing Slash needs 2. Steel Needle is free and refills 1. Needle first.', spot: 'skill:metal_strike', gate: { type: 'skill', unit: 0, move: 'metal_strike', target: [2, 2] } },
      { turn: 1, step: 1, text: 'Two Energy now. Blazing Slash flies 3 tiles in a straight line. Finish it.', spot: 'skill:fire_tech', gate: { type: 'skill', unit: 1, move: 'fire_tech', target: [2, 2] } },
    ],
    solution: [{ type: 'skill', unit: 0, move: 'metal_strike', target: [2, 2] }, { type: 'skill', unit: 1, move: 'fire_tech', target: [2, 2] }],
    outro: 'Free hits first, big skills after. The order you act in decides what you can afford.',
  }),
  lesson(7, {
    id: 'tactics-7', seed: 6107, title: 'The Coin Altar', concept: 'Hold the Altar for 3 turns to win',
    blurb: 'The glowing centre is the Coin Altar. Hold it and you win without a single knockout.',
    energy: 2, foeLevel: 1, turn: 5, rule: 'rush',
    mine: [
      { cls: 'dog', els: ['metal'], moves: ['metal_strike'], at: [2, 5] },
      { cls: 'buffalo', els: ['earth'], moves: ['earth_strike'], at: [3, 5] },
    ],
    foes: [{ cls: 'turtle', els: ['water'], moves: ['water_strike'], at: [1, 0] }],
    goals: [{ kind: 'win' }, { kind: 'turns', max: 3 }, { kind: 'faints', max: 0 }],
    coach: [
      { turn: 1, text: 'The Altar is the 8 glowing tiles in the middle. You hold it when more of your Xomu stand on it than the foe\'s.', spot: 'turn' },
      { turn: 1, text: 'Hold it through the foe\'s turn, 3 times in a row, and you win. Step on.', spot: 'tile:2,4', gate: { type: 'move', unit: 0, to: [2, 4] } },
      { turn: 1, step: 1, text: 'One more, so the tortoise cannot match you even if it reaches the Altar.', spot: 'tile:3,4', gate: { type: 'move', unit: 1, to: [3, 4] } },
      { turn: 1, step: 2, text: 'Nothing to hit from here. End your turn and hold.', spot: 'end', gate: { type: 'end' } },
      { turn: 2, text: 'One turn held. Stay put and end the turn again.', spot: 'end', gate: { type: 'end' } },
      { turn: 3, text: 'Last one. Hold on.', spot: 'end', gate: { type: 'end' } },
    ],
    solution: [{ type: 'move', unit: 0, to: [2, 4] }, { type: 'move', unit: 1, to: [3, 4] }, { type: 'end' }, { type: 'end' }, { type: 'end' }],
    outro: 'Three holds, no knockouts needed. A slow, tough team can win by standing still in the right place.',
  }),
lesson(8, {
    id: 'tactics-8', seed: 6108, title: 'Field Test', concept: 'A full match against the board bot',
    blurb: 'Three against three on the full board. This week\'s rule is Element Surge: reactions hit 30% harder.',
    energy: 4, foeLevel: 1, rule: 'surge',
    mine: [
      { cls: 'horse', els: ['fire'], moves: ['fire_strike', 'fire_break', 'fire_tech'], at: [2, 5] },
      { cls: 'eagle', els: ['thunder'], moves: ['thunder_strike', 'thunder_break', 'thunder_tech'], at: [3, 5] },
      { cls: 'turtle', els: ['water'], moves: ['water_strike', 'water_break', 'water_tech'], at: [1, 6] },
    ],
    foes: [
      { cls: 'goat', els: ['wood'], moves: ['wood_strike', 'wood_break', 'wood_tech'], at: [3, 1], hp: 0.6 },
      { cls: 'cat', els: ['ice'], moves: ['ice_strike', 'ice_break', 'ice_tech'], at: [2, 1], hp: 0.6 },
      { cls: 'boar', els: ['earth'], moves: ['earth_strike', 'earth_break', 'earth_tech'], at: [4, 0], hp: 0.6 },
    ],
    goals: [{ kind: 'win' }, { kind: 'faints', max: 1 }, { kind: 'turns', max: 8 }],
    coach: [
      { turn: 1, text: 'Every week brings one rule for every board match. This week is Element Surge: every reaction hits 30% harder. Mark with one Xomu, react with the next, flank when you can.', spot: 'turn' },
    ],
    solution: [
      { type: 'move', unit: 1, to: [2,  3] },
      { type: 'move', unit: 0, to: [3,  3] },
      { type: 'move', unit: 2, to: [1,  5] },
      { type: 'guard', unit: 0 },
      { type: 'skill', unit: 1, move: 'thunder_tech', target: [2,  1] },
      { type: 'guard', unit: 2 },
      { type: 'move', unit: 1, to: [5,  3] },
      { type: 'skill', unit: 0, move: 'fire_break', target: [3,  2] },
      { type: 'skill', unit: 1, move: 'thunder_strike', target: [4,  3] },
      { type: 'move', unit: 2, to: [1,  4] },
      { type: 'end' },
      { type: 'move', unit: 1, to: [4,  2] },
      { type: 'skill', unit: 1, move: 'thunder_break', target: [3,  2] },
      { type: 'skill', unit: 0, move: 'fire_break', target: [4,  3] },
      { type: 'move', unit: 2, to: [1,  3] },
      { type: 'guard', unit: 2 },
      { type: 'move', unit: 0, to: [4,  5] },
      { type: 'skill', unit: 0, move: 'fire_tech', target: [4,  3] },
      { type: 'move', unit: 2, to: [1,  3] },
      { type: 'skill', unit: 2, move: 'water_strike', target: [2,  3] },
      { type: 'move', unit: 0, to: [3,  3] },
      { type: 'move', unit: 2, to: [1,  3] },
      { type: 'skill', unit: 0, move: 'fire_tech', target: [2,  3] },
      { type: 'skill', unit: 2, move: 'water_break', target: [2,  3] },
    ],
    outro: 'You moved, flanked, crashed and reacted against a bot that plays to win. The Tower and the Draft Arena are waiting.',
  }),
];
