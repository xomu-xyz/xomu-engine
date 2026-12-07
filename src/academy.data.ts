// The Academy's chapters and lessons. Each lesson teaches one idea in under a minute and a
// half; engine tests check that its `solution` earns three stars and a careless line does not.
// New chapters add a Chapter here and lessons with its id; ids are stored with progress, so
// never rename one that has shipped.
import type { Chapter, Lesson } from './academy';
import { ADVANCED_LESSONS } from './academy.advanced';
import { ELEMENT_LESSONS } from './academy.elements';
import { MASTERY } from './academy.mastery';
import { TACTICS_LESSONS } from './academy.tactics';
import { TEAM_LESSONS } from './academy.team';

export { TRACKS } from './academy.mastery';

export const CHAPTERS: Chapter[] = [
  {
    id: 'basics', n: 1, title: 'Basics', badge: 'Academy Graduate',
    blurb: 'Energy, elements, swaps and the Strike, Break, Guard triangle. Everything a first battle needs.',
    mentor: { name: 'Master Bao', cls: 'turtle', els: ['earth'] },
  },
  {
    id: 'elements', n: 2, title: 'Elements', after: 'basics', badge: 'Element Sage',
    blurb: 'Fourteen elements in four families: who beats whom, who feeds whom, and the tricks each one carries.',
    mentor: { name: 'Sage Linh', cls: 'deer', els: ['spirit'] },
  },
  {
    id: 'mastery', n: 3, title: 'Class Mastery', after: 'basics', tracks: true, badge: 'Class Champion',
    blurb: 'Twenty classes, one signature move each. Meet it, use it, then master it in a puzzle.',
    mentor: { name: 'Long', cls: 'dragon', els: ['fire'] },
  },
  {
    id: 'team', n: 4, title: 'Team Building', after: 'elements', badge: 'Team Captain',
    blurb: 'Three Xomu that cover each other beat three that do not. Real pairings, and what a ranked day changes.',
    mentor: { name: 'Captain Moc', cls: 'buffalo', els: ['wood'] },
  },
  {
    id: 'advanced', n: 5, title: 'Advanced', after: 'team', badge: 'Strategist',
    blurb: 'No more telegraphs. Read habits, count the Guard rules, use free turns, and pass the final exam.',
    mentor: { name: 'Grandmaster Ngoc', cls: 'serpent', els: ['crystal'] },
  },
  {
    id: 'tactics', title: 'Tactics', after: 'basics', badge: 'Field General',
    blurb: 'Xomu Tactics on the 6x7 board: how each class moves, facing and flanks, crashes, reactions, Energy and the Coin Altar.',
    mentor: { name: 'General Phong', cls: 'horse', els: ['wind'] },
  },
];

const BASICS: Lesson[] = [
  {
    kind: 'classic', id: 'basics-1', chapter: 'basics', order: 1, seed: 101,
    title: 'Attack & Energy', concept: 'Strikes build Energy, big moves spend it',
    blurb: 'Your first hits, and the Energy that powers bigger ones.',
    mine: [{ cls: 'tiger', els: ['fire'], moves: ['fire_strike', 'fire_tech'], name: 'Ember' }],
    foes: [{ cls: 'buffalo', els: ['earth'], moves: ['n_strike'], name: 'Sparring Ox', hp: 0.7 }],
    foe: { script: ['n_strike', 'n_strike', 'n_strike', 'n_strike', 'n_strike'] },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 2 }, { kind: 'hp', min: 0.6 }],
    coach: [
      { turn: 1, text: "Welcome to the Academy. I'm Master Bao. This is Ember, your partner for today.", spot: 'hud:me' },
      { turn: 1, text: 'Knock out the Sparring Ox to win. Each turn, you both pick a move at the same time.', spot: 'foe' },
      { turn: 1, text: 'This is your Energy. You start with 1. Bigger moves cost Energy to use.', spot: 'energy' },
      { turn: 1, text: 'Ember Shot is free, and every free Strike gives you +1 Energy. Tap it.', spot: 'move:fire_strike', gate: { type: 'move', move: 'fire_strike' } },
      { turn: 2, text: 'Now you have 2 Energy. The number on a card is its cost.', spot: 'energy' },
      { turn: 2, text: 'Blazing Slash costs 2 and hits almost twice as hard. Spend it.', spot: 'move:fire_tech', gate: { type: 'move', move: 'fire_tech' } },
    ],
    solution: [{ type: 'move', slot: 0 }, { type: 'move', slot: 1 }],
    outro: 'Free hits to build Energy, big hits to spend it. That rhythm wins most battles.',
  },
  {
    kind: 'classic', id: 'basics-2', chapter: 'basics', order: 2, seed: 202,
    title: 'Elements', concept: 'Super effective hits deal x1.5',
    blurb: 'Every element beats two others. Find the hit that lands hardest.',
    mine: [{ cls: 'koi', els: ['water'], moves: ['n_strike', 'metal_strike', 'water_strike'], name: 'Ripple' }],
    foes: [{ cls: 'boar', els: ['fire'], moves: ['fire_strike'], name: 'Cinder' }],
    foe: { script: ['fire_strike', 'fire_strike', 'fire_strike', 'fire_strike', 'fire_strike', 'fire_strike', 'fire_strike', 'fire_strike'] },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 3 }, { kind: 'hp', min: 0.5 }],
    coach: [
      { turn: 1, text: 'Cinder is a Fire Xomu. Look at the small icon by its name: that is its element.', spot: 'hud:foe' },
      { turn: 1, text: 'Water beats Fire. A move whose element beats the foe deals x1.5 damage. Look for the green x1.5 tag.', spot: 'move:water_strike' },
      { turn: 1, text: 'Steel Needle shows x0.7: Fire resists Metal. Jab has no element, so it is always x1.', spot: 'move:metal_strike' },
      { turn: 1, text: 'Hit Cinder with Water Bolt.', spot: 'move:water_strike', gate: { type: 'move', move: 'water_strike' } },
      { turn: 2, text: 'It works both ways: Cinder\'s Fire hits are resisted by your Water. Keep the pressure on.', spot: 'hud:me' },
    ],
    solution: [{ type: 'move', slot: 2 }, { type: 'move', slot: 2 }, { type: 'move', slot: 2 }],
    outro: 'Read the tags before you tap. x1.5 against x0.7 is more than twice the damage.',
  },
  {
    kind: 'classic', id: 'basics-3', chapter: 'basics', order: 3, seed: 303,
    title: 'Swap', concept: 'Swap to win the matchup',
    blurb: 'A bad matchup is not a lost battle. Bring in the right Xomu.',
    mine: [
      { cls: 'beetle', els: ['metal'], moves: ['metal_strike', 'metal_tech'], name: 'Ironclad' },
      { cls: 'koi', els: ['water'], moves: ['water_strike', 'water_tech'], name: 'Ripple' },
    ],
    foes: [{ cls: 'fox', els: ['fire'], moves: ['fire_strike', 'fire_tech'], name: 'Blaze', khi: 2 }],
    foe: { script: ['fire_tech', 'fire_strike', 'fire_strike', 'fire_strike', 'fire_strike', 'fire_strike'] },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 3 }, { kind: 'faints', max: 0 }],
    coach: [
      { turn: 1, text: 'Uh oh. Blaze is Fire, and Fire beats your Metal. Its hits will land at x1.5, and yours are x0.7.', spot: 'move:metal_strike' },
      { turn: 1, text: 'Ripple is waiting on your bench, and Water beats Fire. Tap Ripple to swap.', spot: 'bench:1', gate: { type: 'switch', to: 1 } },
      { turn: 2, text: 'Swapping uses your turn, but it happens before any attack, so Ripple took that hit and resisted it.', spot: 'hud:me' },
      { turn: 2, text: 'Metal feeds Water, so Ripple came in with +1 Energy. That is enough for Riptide.', spot: 'move:water_tech', gate: { type: 'move', move: 'water_tech' } },
      { turn: 3, text: 'Finish it.', spot: 'move:water_strike' },
    ],
    solution: [{ type: 'switch', to: 1 }, { type: 'move', slot: 1 }, { type: 'move', slot: 0 }],
    outro: 'When the matchup is wrong, swap. The Xomu coming in takes the hit, so pick one that resists it.',
  },
  {
    kind: 'classic', id: 'basics-4', chapter: 'basics', order: 4, seed: 404,
    title: 'Guard & Break', concept: 'Read the foe: Strike, Break, Guard',
    blurb: 'Strike beats Break, Break beats Guard, Guard beats Strike. Read the next move and answer it.',
    mine: [{ cls: 'tiger', els: ['fire'], moves: ['fire_strike', 'fire_break', 'fire_tech'], name: 'Ember' }],
    foes: [{ cls: 'goat', els: ['earth'], moves: ['earth_strike', 'earth_tech', 'earth_break'], name: 'Granite', khi: 4, hp: 0.85 }],
    foe: { script: ['earth_tech', 'guard', 'earth_break', 'earth_strike', 'earth_break', 'earth_strike'], telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 3 }, { kind: 'hp', min: 0.8 }],
    coach: [
      { turn: 1, text: 'In this lesson you can see what Granite plans to do next. Real opponents hide it, so learn to guess.', spot: 'intent' },
      { turn: 1, text: 'Strike beats Break, Break beats Guard, and Guard beats Strike.', spot: 'rps' },
      { turn: 1, text: 'Granite is about to Strike with Tremor. Guard blocks a Strike completely and gives you +2 Energy.', spot: 'guard', gate: { type: 'guard' } },
      { turn: 2, text: 'Now Granite will Guard. A Break smashes through a Guard for double damage and Stuns.', spot: 'move:fire_break', gate: { type: 'move', move: 'fire_break' } },
      { turn: 3, text: 'Guard broken! A Stunned Xomu cannot Guard this turn. Note: nobody can Guard two turns in a row.', spot: 'hud:foe' },
      { turn: 3, text: 'Granite is winding up a Break. Breaks always go last, and a Strike that lands first cuts them in half. Your call.', spot: 'intent' },
    ],
    solution: [{ type: 'guard' }, { type: 'move', slot: 1 }, { type: 'move', slot: 2 }],
    outro: 'Every turn is a guess about their next move. Guard their Strikes, Break their Guards, Strike their Breaks.',
  },
  {
    kind: 'classic', id: 'basics-5', chapter: 'basics', order: 5, seed: 505,
    title: 'KO & How to Win', concept: 'Knock out the whole team',
    blurb: 'What happens when HP runs out, and how a battle is won.',
    mine: [
      { cls: 'goat', els: ['earth'], moves: ['earth_strike'], name: 'Pebble', hp: 0.1 },
      { cls: 'eagle', els: ['thunder'], moves: ['thunder_strike', 'thunder_tech'], name: 'Volt' },
      { cls: 'tiger', els: ['fire'], moves: ['fire_strike', 'fire_tech'], name: 'Ember' },
    ],
    foes: [
      { cls: 'koi', els: ['water'], moves: ['water_strike'], name: 'Splash', hp: 0.4 },
      { cls: 'rat', els: ['water'], moves: ['water_strike'], name: 'Drizzle', hp: 0.3 },
    ],
    foe: { script: ['water_strike', 'water_strike', 'water_strike', 'water_strike', 'water_strike', 'water_strike'] },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 3 }, { kind: 'faints', max: 1 }],
    coach: [
      { turn: 1, text: 'Each Xomu has HP. When it hits zero, that Xomu faints and is out for the rest of the battle.', spot: 'hud:me' },
      { turn: 1, text: 'Pebble is almost out of HP, and Splash is faster. Let us see what happens. Tap Rock Fist.', spot: 'move:earth_strike', gate: { type: 'move', move: 'earth_strike' } },
      { turn: 2, phase: 'replace', text: 'Pebble fainted before it could move. Choose who goes in next. Thunder beats Water: send out Volt.', spot: 'pick:1', gate: { type: 'replace', to: 1 } },
      { turn: 2, text: 'See the Lethal tag on Spark? It means this hit will knock the foe out.', spot: 'move:thunder_strike', gate: { type: 'move', move: 'thunder_strike' } },
      { turn: 3, text: 'When a foe faints, their next Xomu steps in. Knock out their whole team to win.', spot: 'team:foe' },
      { turn: 3, text: 'If a battle ever reaches the turn limit, the side with more HP left wins.', spot: 'turn' },
    ],
    solution: [{ type: 'move', slot: 0 }, { type: 'replace', to: 1 }, { type: 'move', slot: 0 }, { type: 'move', slot: 0 }],
    outro: 'A fainted Xomu is gone for good, so swap out the ones in danger and bring in the right one when one falls.',
  },
  {
    kind: 'classic', id: 'basics-6', chapter: 'basics', order: 6, seed: 606,
    title: 'Graduation Match', concept: 'A full 3v3 against a bot',
    blurb: 'A real 3v3 against the Rookie bot. No hints this time.',
    mine: [
      { cls: 'tiger', els: ['fire'], moves: ['fire_strike', 'fire_break', 'fire_tech', 'fire_ult'], name: 'Ember' },
      { cls: 'koi', els: ['water'], moves: ['water_strike', 'water_break', 'water_tech', 'water_ult'], name: 'Ripple' },
      { cls: 'eagle', els: ['thunder'], moves: ['thunder_strike', 'thunder_break', 'thunder_tech', 'thunder_ult'], name: 'Volt' },
    ],
    foes: [
      { cls: 'dog', els: ['metal'], moves: ['metal_strike', 'metal_break', 'metal_tech', 'metal_ult'], name: 'Rivet' },
      { cls: 'rooster', els: ['fire'], moves: ['fire_strike', 'fire_break', 'fire_tech', 'fire_ult'], name: 'Flare' },
      { cls: 'serpent', els: ['water'], moves: ['water_strike', 'water_break', 'water_tech', 'water_ult'], name: 'Tide' },
    ],
    foe: { then: 'novice' },
    goals: [{ kind: 'win' }, { kind: 'faints', max: 1 }, { kind: 'turns', max: 12 }],
    coach: [
      { turn: 1, text: 'Your final test: a full 3v3 against the Rookie bot. Use everything you have learned.', spot: 'hud:foe' },
      { turn: 1, text: 'Ember beats Rivet, Ripple beats Flare, Volt beats Tide. Swap to win each matchup.' },
    ],
    solution: [
      { type: 'move', slot: 0 }, { type: 'move', slot: 0 }, { type: 'move', slot: 0 }, { type: 'move', slot: 0 },
      { type: 'move', slot: 3 }, { type: 'switch', to: 2 }, { type: 'move', slot: 2 }, { type: 'move', slot: 0 },
    ],
    outro: 'You are ready for real opponents. Ranked is open, and the Academy will be here when you want more.',
  },
];

export const LESSONS: Lesson[] = [...BASICS, ...ELEMENT_LESSONS, ...MASTERY, ...TEAM_LESSONS, ...ADVANCED_LESSONS, ...TACTICS_LESSONS];
