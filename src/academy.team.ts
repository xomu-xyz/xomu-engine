// Chapter 4, Team Building: a team is more than three good Xomu. Each lesson shows one real
// synergy from the battle rules (a tank beside a healer, an afflictor before a breaker, a pivot
// into a fed teammate, speed control), then what changes in a ranked match: the day's Market
// Weather and each coin's momentum. Our lesson checker confirms that every
// three-star line uses the pairing; the tests here hold the result. Never rename a shipped id.
import type { ClassicInput, ClassicLesson, FoeMove } from './academy';

const M = (slot: number, pivotTo?: number): ClassicInput => (pivotTo === undefined ? { type: 'move', slot } : { type: 'move', slot, pivotTo });
const G: ClassicInput = { type: 'guard' };
const SW = (to: number): ClassicInput => ({ type: 'switch', to });
const loop = (...p: FoeMove[]): FoeMove[] => Array.from({ length: 12 }, (_, i) => p[i % p.length]);

type Draft = Omit<ClassicLesson, 'kind' | 'chapter' | 'order'>;
const lesson = (order: number, d: Draft): ClassicLesson => ({ kind: 'classic', chapter: 'team', order, maxTurns: 10, ...d });

export const TEAM_LESSONS: ClassicLesson[] = [
  lesson(1, {
    id: 'team-1', seed: 4101, title: 'Tank and Healer', concept: 'One soaks the blows, one heals the whole team',
    blurb: 'A Tortoise that blocks and a Crane that heals from anywhere. Together they outlast a bruiser.',
    mine: [
      { cls: 'crane', els: ['wind'], moves: ['wind_strike', 'sig_crane'], name: 'Hac', khi: 2, hp: 0.5 },
      { cls: 'turtle', els: ['earth'], moves: ['earth_strike', 'earth_tech', 'sig_turtle'], name: 'Bastion', hp: 0.5, khi: 2 },
    ],
    foes: [{ cls: 'horse', els: ['thunder'], moves: ['thunder_strike', 'thunder_break'], name: 'Volt', khi: 4, hp: 0.8 }],
    foe: { script: loop('thunder_strike', 'thunder_break'), telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 4 }, { kind: 'hp', min: 0.4 }],
    coach: [
      { turn: 1, text: "I'm Captain Moc. A team is more than three strong Xomu: each one should cover what the others cannot.", spot: 'hud:me' },
      { turn: 1, text: 'Hac is a healer. Crane Dance heals every Xomu on the team by 15%, even Bastion waiting on the bench.', spot: 'move:sig_crane', gate: { type: 'move', move: 'sig_crane' } },
      { turn: 2, text: 'Volt is winding up Volt Breaker, and a Break smashes straight through a Guard. Bastion is a tank: huge defense, and Earth resists Thunder. Swap it in to take the blow.', spot: 'bench:1', gate: { type: 'switch', to: 1 } },
      { turn: 3, text: 'Volt Strikes on the turns between its Breaks. Aegis Shell is the Tortoise Guard: it blocks the Strike and sends some of it back.', spot: 'move:sig_turtle' },
      { turn: 4, text: 'The healer topped Bastion up, and Bastion took the hits meant for her. Now Earth beats Thunder.', spot: 'move:earth_tech' },
    ],
    solution: [M(1), SW(1), M(2), M(1)],
    outro: 'A healer keeps the tank fresh, the tank keeps the healer alive. Pick Xomu that cover each other, not just three big hitters.',
  }),
  lesson(2, {
    id: 'team-2', seed: 4102, title: 'Afflict, then Break', concept: 'Weaken them first, then hit',
    blurb: 'One Xomu softens the target, the next one cashes it in.',
    mine: [
      { cls: 'serpent', els: ['metal'], moves: ['metal_strike', 'metal_util'], name: 'Rust' },
      { cls: 'beetle', els: ['water'], moves: ['water_tech', 'sig_beetle'], name: 'Tidebreaker', khi: 0 },
    ],
    foes: [{ cls: 'turtle', els: ['fire'], moves: ['fire_strike', 'fire_tech'], name: 'Shellback', hp: 0.68, khi: 2 }],
    foe: { script: loop('guard', 'fire_strike'), telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 3 }, { kind: 'faints', max: 0 }],
    coach: [
      { turn: 1, text: 'Shellback guards every other turn, and Strikes bounce off a Guard. Rust is an afflictor: Corrode cuts the target\'s defense by 20% for three turns, and a Guard cannot stop it.', spot: 'move:metal_util', gate: { type: 'move', move: 'metal_util' } },
      { turn: 2, text: 'Now the breaker. Tidebreaker has no Energy, but Metal feeds Water, so it arrives with the 1 a Shellbreaker costs. Water shrugs off Ember Shot, too.', spot: 'bench:1', gate: { type: 'switch', to: 1 } },
      { turn: 3, text: 'Shellback is guarding again. A Break smashes a Guard for double damage, and that shell is still corroded. Without the Corrode, this would not be enough.', spot: 'move:sig_beetle' },
    ],
    solution: [M(1), SW(1), M(1)],
    outro: 'The afflictor softened the shell, the breaker cracked it. Pair a Xomu that weakens with one that hits hard.',
  }),
  lesson(3, {
    id: 'team-3', seed: 4103, title: 'Pivot Play', concept: 'Hit, then hand off to the right teammate',
    blurb: 'An Ape strikes and slips out in the same turn. Whoever comes in takes the reply.',
    mine: [
      { cls: 'ape', els: ['thunder'], moves: ['thunder_strike', 'sig_ape'], name: 'Kip' },
      { cls: 'deer', els: ['wood'], moves: ['wood_strike', 'wood_tech'], name: 'Bramble' },
    ],
    foes: [{ cls: 'goat', els: ['earth'], moves: ['earth_strike', 'earth_tech'], name: 'Boulder', khi: 4, hp: 0.7 }],
    foe: { script: loop('earth_tech'), telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 2 }, { kind: 'hp', min: 0.7 }],
    coach: [
      { turn: 1, text: 'Boulder is Earth, and Earth beats Thunder. Its Tremor would crush Kip. But Kip is a pivot.', spot: 'intent' },
      { turn: 1, text: 'Hit and Run strikes, then swaps Kip out in the same turn. Kip is faster, so Bramble comes in before Tremor lands. Thunder feeds Wood, too.', spot: 'move:sig_ape', gate: { type: 'move', move: 'sig_ape' } },
      { turn: 2, text: 'Wood shrugged off Tremor and arrived with +1 Energy. Wood also breaks Earth.', spot: 'move:wood_tech' },
    ],
    solution: [M(1, 1), M(1)],
    outro: 'A pivot turns a bad matchup into a free swap with a hit attached. Build a team where the pivot has someone good to hand off to.',
  }),
  lesson(4, {
    id: 'team-4', seed: 4104, title: 'Speed Control', concept: 'Faster moves first: change who that is',
    blurb: 'When both sides are one hit from falling, whoever moves first wins. Make it you.',
    mine: [{ cls: 'horse', els: ['sound'], moves: ['sound_strike', 'sound_tech', 'sound_util'], name: 'Chime', khi: 3, hp: 0.45 }],
    foes: [{ cls: 'rat', els: ['fire'], moves: ['fire_strike', 'fire_tech'], name: 'Flicker', khi: 4, hp: 0.6 }],
    foe: { script: ['guard', ...loop('fire_tech')], telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'faints', max: 0 }, { kind: 'turns', max: 3 }],
    coach: [
      { turn: 1, text: 'Flicker is faster than Chime. When both attack, the faster Xomu moves first, and a Xomu that faints never gets its move.', spot: 'hud:foe' },
      { turn: 1, text: 'Flicker is about to Guard. Tempo Song makes Chime 30% faster for three turns, and a Guard cannot stop it.', spot: 'move:sound_util', gate: { type: 'move', move: 'sound_util' } },
      { turn: 2, text: 'Now Chime is the faster one. Hit first, and Blazing Slash never comes.', spot: 'move:sound_tech' },
    ],
    solution: [M(2), M(1)],
    outro: 'Speed can change mid-fight. Tempo Song, Dawn Crow and Gallop speed you up; Chill and Soak slow the foe down. A team with one of them decides who moves first.',
  }),
  lesson(5, {
    id: 'team-5', seed: 4105, title: 'Ranked Day', concept: 'Market Weather lifts a few elements for everyone',
    blurb: 'Ranked battles feel the market. Today is a Bull Run, and Thunder rides it.',
    weather: { elements: ['fire', 'thunder', 'light'], stat: 'atk', bonus: 0.1 },
    mine: [
      { cls: 'deer', els: ['wood'], moves: ['wood_strike', 'wood_tech'], name: 'Grove', khi: 2 },
      { cls: 'eagle', els: ['thunder'], moves: ['thunder_strike', 'thunder_tech'], name: 'Volt', khi: 2 },
    ],
    foes: [{ cls: 'toad', els: ['water'], moves: ['water_strike', 'water_tech'], name: 'Tide', hp: 0.77 }],
    foe: { script: loop('water_strike'), telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 2 }, { kind: 'faints', max: 0 }],
    coach: [
      { turn: 1, text: 'Ranked battles feel the market. Each day\'s Market Weather gives Xomu of three elements 10% more of one stat, the same for both players.', spot: 'hud:me' },
      { turn: 1, text: 'Today is a Bull Run: Fire, Thunder and Light get 10% more attack. Volt is Thunder. Bring it in.', spot: 'bench:1', gate: { type: 'switch', to: 1 } },
      { turn: 2, text: 'On a normal day Thunderclap would leave Tide on a sliver. Today the extra attack is just enough.', spot: 'move:thunder_tech' },
    ],
    solution: [SW(1), M(1)],
    outro: 'Check the weather before you queue. In the Open ladder a coin\'s 24h momentum also moves its Xomu\'s stats by up to 6%. Standard evens out genes, rarity and momentum, but the weather still counts.',
  }),
];

void G;
