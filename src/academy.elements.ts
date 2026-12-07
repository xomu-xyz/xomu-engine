// Chapter 2, Elements: the fourteen elements in four families, one short lesson each, then a
// review with no hints. Each family lesson teaches the real table in elements.ts (who beats whom,
// who feeds whom) or an element's own effect in battle.ts, gated where it walks through it.
// Our lesson checker confirms that every three-star line plays the idea;
// the tests here hold the result. Ids are stored with progress: never rename one that has shipped.
import type { ClassicInput, ClassicLesson, FoeMove } from './academy';

const M = (slot: number): ClassicInput => ({ type: 'move', slot });
const G: ClassicInput = { type: 'guard' };
const SW = (to: number): ClassicInput => ({ type: 'switch', to });
/// a foe pattern repeated to cover the whole lesson
const loop = (...p: FoeMove[]): FoeMove[] => Array.from({ length: 12 }, (_, i) => p[i % p.length]);

type Draft = Omit<ClassicLesson, 'kind' | 'chapter' | 'order'>;
const lesson = (order: number, d: Draft): ClassicLesson => ({ kind: 'classic', chapter: 'elements', order, maxTurns: 10, ...d });

export const ELEMENT_LESSONS: ClassicLesson[] = [
  lesson(1, {
    id: 'elements-1', seed: 2101, title: 'The Five Phases', concept: 'Wood, Earth, Water, Fire, Metal: each beats the next',
    blurb: 'The oldest five elements chase each other in a circle. Learn the circle and you never guess.',
    mine: [{ cls: 'dragon', els: ['light'], moves: ['wood_strike', 'fire_strike', 'earth_strike', 'metal_strike', 'water_strike'], name: 'Prism' }],
    foes: [
      { cls: 'goat', els: ['earth'], moves: ['n_strike'], name: 'Clay', hp: 0.25 },
      { cls: 'koi', els: ['water'], moves: ['n_strike'], name: 'Brook', hp: 0.3 },
      { cls: 'beetle', els: ['metal'], moves: ['n_strike'], name: 'Rivet', hp: 0.3 },
    ],
    foe: { script: loop('n_strike') },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 3 }, { kind: 'hp', min: 0.6 }],
    coach: [
      { turn: 1, text: "I'm Sage Linh. There are fourteen elements. Most of them beat two others and lose to two.", spot: 'hud:foe' },
      { turn: 1, text: 'Start with the oldest five. Wood breaks Earth, Earth dams Water, Water puts out Fire, Fire melts Metal, and Metal cuts Wood.', spot: 'dock' },
      { turn: 1, text: 'Clay is Earth. Thorn Whip is Wood, and Wood breaks Earth for x1.5. Clay has little HP left: one good hit does it.', spot: 'move:wood_strike', gate: { type: 'move', move: 'wood_strike' } },
      { turn: 2, text: 'Brook is Water. Which phase dams Water? Find it yourself. The x1.5 tag on the card agrees with the circle.', spot: 'hud:foe' },
      { turn: 3, text: 'Rivet is Metal. Say the circle: what melts Metal?', spot: 'hud:foe' },
    ],
    solution: [M(0), M(2), M(1)],
    outro: 'Wood, Earth, Water, Fire, Metal, and back to Wood: each one beats the next. Say it twice and it sticks.',
  }),
  lesson(2, {
    id: 'elements-2', seed: 2102, title: 'The Feeding Circle', concept: 'Swap into the element yours feeds: +1 Energy',
    blurb: 'Wood feeds Fire, Fire feeds Earth. Swap along the circle and arrive charged.',
    mine: [
      { cls: 'deer', els: ['wood'], moves: ['wood_strike', 'wood_tech'], name: 'Sprout' },
      { cls: 'tiger', els: ['fire'], moves: ['fire_strike', 'fire_tech', 'fire_ult'], name: 'Ember', khi: 3 },
      { cls: 'goat', els: ['earth'], moves: ['earth_strike', 'earth_tech'], name: 'Clay' },
    ],
    foes: [
      { cls: 'beetle', els: ['metal'], moves: ['metal_strike'], name: 'Anvil', hp: 0.95 },
      { cls: 'koi', els: ['water'], moves: ['water_strike'], name: 'Tide', hp: 0.6 },
    ],
    foe: { script: ['metal_strike', 'metal_strike', ...loop('water_strike')], telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 4 }, { kind: 'hp', min: 0.5 }],
    coach: [
      { turn: 1, text: 'The five phases have a second circle: each one feeds the next. Wood feeds Fire, Fire feeds Earth, Earth feeds Metal, Metal feeds Water, Water feeds Wood.', spot: 'hud:me' },
      { turn: 1, text: 'Swap in a Xomu your current one feeds, and it arrives with +1 Energy. Sprout is Wood, and Wood feeds Fire.', spot: 'bench:1' },
      { turn: 1, text: 'Ember has 3 Energy. Swap it in, and the feed tops it up to 4. Fire also shrugs off Steel Needle.', spot: 'bench:1', gate: { type: 'switch', to: 1 } },
      { turn: 2, text: 'Four Energy: exactly enough for Phoenix Nova. Ultimates go first, too.', spot: 'move:fire_ult', gate: { type: 'move', move: 'fire_ult' } },
      { turn: 3, text: 'Tide is Water, and Water puts out Fire. Ember is spent. Who does Fire feed? Swap along the circle, then hit hard.', spot: 'team:foe' },
    ],
    solution: [SW(1), M(2), SW(2), M(1)],
    outro: 'Beating goes one way round the circle, feeding goes the other. Fire melts Metal, but it feeds Earth.',
  }),
  lesson(3, {
    id: 'elements-3', seed: 2103, title: 'Storm Front', concept: 'Soak, then Thunder: x1.3',
    blurb: 'Thunder, Ice and Wind rule the sky. Water and Thunder make the storm.',
    mine: [{ cls: 'eagle', els: ['thunder'], moves: ['thunder_strike', 'ice_strike', 'water_util', 'thunder_tech'], name: 'Stormcaller', khi: 2 }],
    foes: [
      { cls: 'crane', els: ['wind'], moves: ['wind_strike'], name: 'Gust', hp: 0.3 },
      { cls: 'toad', els: ['water'], moves: ['water_strike'], name: 'Mire', hp: 0.8 },
    ],
    foe: { script: ['wind_strike', 'guard', 'water_strike', 'water_strike', 'guard', ...loop('water_strike')], telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 3 }, { kind: 'hp', min: 0.6 }],
    coach: [
      { turn: 1, text: 'The sky family. Thunder strikes Water and Spirit. Ice freezes Wood and Wind. Wind blows out Fire and scatters Sound.', spot: 'hud:me' },
      { turn: 1, text: 'Gust is Wind, and Ice freezes Wind. Ice Shard.', spot: 'move:ice_strike', gate: { type: 'move', move: 'ice_strike' } },
      { turn: 2, text: 'Mire is about to Guard. A Guard stops attacks, but not Drench: it deals no damage, it only soaks.', spot: 'intent' },
      { turn: 2, text: 'A Soaked Xomu moves slower and takes x1.3 from Thunder for the next two turns. Drench it.', spot: 'move:water_util', gate: { type: 'move', move: 'water_util' } },
      { turn: 3, text: 'Soaked, and Water already loses to Thunder. Make it count.', spot: 'move:thunder_tech' },
    ],
    solution: [M(1), M(2), M(3)],
    outro: 'Water first, Thunder second. A soaked foe turns every Spark into a storm.',
  }),
  lesson(4, {
    id: 'elements-4', seed: 2104, title: 'Light and Dark', concept: 'They beat each other, and nothing else',
    blurb: 'Light and Dark hit each other for x1.5 both ways. In that race, the first big hit wins.',
    mine: [
      { cls: 'fox', els: ['dark'], moves: ['dark_strike', 'dark_tech'], name: 'Shade', khi: 2, hp: 0.6 },
      { cls: 'tiger', els: ['fire'], moves: ['fire_strike', 'fire_tech'], name: 'Ember' },
    ],
    foes: [{ cls: 'goat', els: ['light'], moves: ['light_strike', 'light_tech'], name: 'Lumen', khi: 4, hp: 0.6 }],
    foe: { script: loop('light_tech'), telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'faints', max: 0 }, { kind: 'turns', max: 1 }],
    coach: [
      { turn: 1, text: 'Light and Dark are the odd pair. Each beats only the other, and no other element beats or resists them.', spot: 'hud:foe' },
      { turn: 1, text: 'Against Ember, Lumen is a plain x1 both ways. Against Shade, both of you hit for x1.5. That is a race.', spot: 'bench:1' },
      { turn: 1, text: "Shade and Lumen are both one big hit from falling, and Shade is faster. A Shadow Bolt would leave Lumen standing to swing back. Make the first hit the big one.", spot: 'move:dark_tech', gate: { type: 'move', move: 'dark_tech' } },
    ],
    solution: [M(1)],
    outro: 'In a Light and Dark mirror, the faster side hits first, and only a big first hit ends it before the reply. Count both before you commit.',
  }),
  lesson(5, {
    id: 'elements-5', seed: 2105, title: 'The Newest Four', concept: 'Poison, Sound, Spirit, Crystal: a ring',
    blurb: 'Four younger elements chase each other around a ring of their own.',
    mine: [
      { cls: 'serpent', els: ['poison'], moves: ['poison_strike', 'poison_tech'], name: 'Venom', khi: 2 },
      { cls: 'cat', els: ['spirit'], moves: ['spirit_strike', 'spirit_tech'], name: 'Wisp', khi: 2 },
      { cls: 'rat', els: ['sound'], moves: ['sound_strike', 'sound_tech'], name: 'Chime' },
    ],
    foes: [
      { cls: 'turtle', els: ['crystal'], moves: ['crystal_strike'], name: 'Geode', hp: 0.58 },
      { cls: 'crane', els: ['sound'], moves: ['sound_strike'], name: 'Echo', hp: 0.6 },
    ],
    foe: { script: ['crystal_strike', 'crystal_strike', ...loop('sound_strike')], telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 4 }, { kind: 'faints', max: 0 }],
    coach: [
      { turn: 1, text: 'The newest four make a ring. Poison eats Sound, Sound shakes Spirit, Spirit haunts Crystal, and Crystal seals Poison.', spot: 'hud:me' },
      { turn: 1, text: 'Each also beats one older element: Poison eats Metal, Sound cracks Earth, and Spirit and Crystal both beat Ice.', spot: 'hud:foe' },
      { turn: 1, text: 'Geode is Crystal, and Crystal seals Poison. Wisp is Spirit, and Spirit haunts Crystal. Swap.', spot: 'bench:1', gate: { type: 'switch', to: 1 } },
      { turn: 3, text: 'Echo is Sound, and Sound shakes Spirit. Who in the ring eats Sound?', spot: 'team:foe' },
    ],
    solution: [SW(1), M(1), SW(0), M(1)],
    outro: 'Poison, Sound, Spirit, Crystal, and round again to Poison. A ring has no top, only a next.',
  }),
  lesson(6, {
    id: 'elements-6', seed: 2106, title: 'Double Trouble', concept: 'Two elements multiply: x2.25 or x1.05',
    blurb: 'Review. A Xomu with two elements takes both into account. No hints: read the tags.',
    mine: [{ cls: 'dragon', els: ['light'], moves: ['thunder_strike', 'earth_strike', 'fire_strike', 'ice_strike'], name: 'Prism' }],
    foes: [
      { cls: 'beetle', els: ['metal', 'crystal'], moves: ['n_strike'], name: 'Forge', hp: 0.5 },
      { cls: 'toad', els: ['water', 'wood'], moves: ['n_strike'], name: 'Marsh', hp: 0.28 },
    ],
    foe: { script: loop('n_strike') },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 2 }, { kind: 'hp', min: 0.7 }],
    coach: [
      { turn: 1, text: 'Two elements, two checks, and the numbers multiply: x1.5 twice is x2.25. A weakness and a resistance cancel to x1.05. Trust the tags, not the first element you see.', spot: 'hud:foe' },
    ],
    solution: [M(2), M(3)],
    outro: 'Fire melted both of Forge\'s elements, and Ice froze Marsh\'s Wood while its Water shrugged. You read every circle at once. That is the whole chart.',
  }),
];

void G;
