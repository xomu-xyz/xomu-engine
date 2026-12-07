import { ELEMENTS, type Element, type MoveElement } from './elements';

// strike > break > guard > strike, plus specials
export type Intent = 'strike' | 'break' | 'tech' | 'ult' | 'guard' | 'counter' | 'absorb';
export type StatusId = 'burn' | 'poison' | 'root' | 'corrode' | 'soak' | 'shock' | 'chill' | 'blind';
export type StatKey = 'atk' | 'def' | 'spd';

export type Effect =
  | { k: 'status'; status: StatusId; turns: number }
  | { k: 'field'; turns: number }
  | { k: 'heal'; pct: number }
  | { k: 'teamHeal'; pct: number }
  | { k: 'shield'; pct: number }
  | { k: 'buff'; stat: StatKey; mult: number; turns: number }
  | { k: 'khi'; n: number }
  | { k: 'pivot' }
  | { k: 'force' }
  | { k: 'punishSwitch'; mult: number }
  | { k: 'cleanse' }
  | { k: 'evolve'; mult: number }
  | { k: 'pierceShield' }
  | { k: 'reflect'; pct: number }
  | { k: 'repeatable' }
  /// steals up to n Energy from the target
  | { k: 'drain'; n: number };

export interface Move {
  id: string;
  name: string;
  element: MoveElement;
  intent: Intent;
  power: number;
  cost: number;
  gain: number;
  priority: number;
  effects: Effect[];
}

export const STANCES: readonly Intent[] = ['guard', 'counter', 'absorb'];

const NAMES: Record<Element, [string, string, string, string, string, string]> = {
  wood: ['Thorn Whip', 'Verdant Slash', 'Root Breaker', 'Entangle', 'Sacred Grove', "World Tree's Wrath"],
  fire: ['Ember Shot', 'Blazing Slash', 'Flame Breaker', 'Ignite', 'Inferno', 'Phoenix Nova'],
  earth: ['Rock Fist', 'Tremor', 'Mountain Breaker', 'Stone Skin', 'Sandstorm', "Titan's Fall"],
  metal: ['Steel Needle', 'Iron Cleave', 'Adamant Breaker', 'Corrode', 'Blade Domain', 'Thousand Blades'],
  water: ['Water Bolt', 'Riptide', 'Wave Breaker', 'Drench', 'Monsoon', "Leviathan's Call"],
  thunder: ['Spark', 'Thunderclap', 'Volt Breaker', 'Static Shock', 'Storm Clouds', 'Ninefold Thunder'],
  ice: ['Ice Shard', 'Frost Slash', 'Glacier Breaker', 'Frostbite', 'Hailstorm', 'Absolute Zero'],
  wind: ['Wind Blade', 'Cyclone', 'Gale Breaker', 'Whirlwind', 'Tailwind', 'Tempest Fury'],
  light: ['Light Arrow', 'Radiant Slash', 'Dawn Breaker', 'Purify', 'Sanctuary', 'Divine Judgment'],
  dark: ['Shadow Bolt', 'Umbral Slash', 'Night Breaker', 'Blind', 'Eternal Night', 'Soul Devourer'],
  poison: ['Venom Spit', 'Toxic Lash', 'Acid Breaker', 'Toxic Spray', 'Miasma', 'Plague Bloom'],
  sound: ['Sonic Pulse', 'Resonance', 'Shatter Breaker', 'Tempo Song', 'Echo Chamber', 'Thousand Bells'],
  spirit: ['Wisp Bolt', 'Phantom Slash', 'Soul Breaker', 'Hex Drain', 'Spirit Realm', 'Hundred Ghosts'],
  crystal: ['Prism Shard', 'Crystal Edge', 'Diamond Breaker', 'Crystal Skin', 'Prism Garden', 'Starfall Prism'],
};

// the per-element utility move
const UTILITY: Record<Element, Pick<Move, 'power' | 'effects'>> = {
  wood: { power: 0, effects: [{ k: 'status', status: 'root', turns: 3 }] },
  fire: { power: 0, effects: [{ k: 'status', status: 'burn', turns: 3 }] },
  earth: { power: 0, effects: [{ k: 'shield', pct: 0.25 }] },
  metal: { power: 0, effects: [{ k: 'status', status: 'corrode', turns: 3 }] },
  water: { power: 0, effects: [{ k: 'status', status: 'soak', turns: 3 }] },
  thunder: { power: 0, effects: [{ k: 'status', status: 'shock', turns: 2 }] },
  ice: { power: 0, effects: [{ k: 'status', status: 'chill', turns: 2 }] },
  wind: { power: 30, effects: [{ k: 'force' }] },
  light: { power: 0, effects: [{ k: 'cleanse' }, { k: 'heal', pct: 0.2 }] },
  dark: { power: 0, effects: [{ k: 'status', status: 'blind', turns: 2 }] },
  poison: { power: 0, effects: [{ k: 'status', status: 'poison', turns: 3 }] },
  sound: { power: 0, effects: [{ k: 'buff', stat: 'spd', mult: 1.3, turns: 3 }] },
  spirit: { power: 20, effects: [{ k: 'drain', n: 1 }] },
  crystal: { power: 0, effects: [{ k: 'buff', stat: 'def', mult: 1.3, turns: 3 }] },
};

function elementMoves(e: Element): Move[] {
  const [strike, tech, brk, util, field, ult] = NAMES[e];
  return [
    { id: `${e}_strike`, name: strike, element: e, intent: 'strike', power: 40, cost: 0, gain: 1, priority: 0, effects: [] },
    { id: `${e}_tech`, name: tech, element: e, intent: 'strike', power: 75, cost: 2, gain: 0, priority: 0, effects: [] },
    { id: `${e}_break`, name: brk, element: e, intent: 'break', power: 55, cost: 1, gain: 0, priority: -1, effects: [] },
    { id: `${e}_util`, name: util, element: e, intent: 'tech', cost: 1, gain: 0, priority: 0, ...UTILITY[e] },
    { id: `${e}_field`, name: field, element: e, intent: 'tech', power: 0, cost: 2, gain: 0, priority: 0, effects: [{ k: 'field', turns: 4 }] },
    { id: `${e}_ult`, name: ult, element: e, intent: 'ult', power: 120, cost: 4, gain: 0, priority: 1, effects: [] },
  ];
}

const NEUTRAL: Move[] = [
  { id: 'n_strike', name: 'Jab', element: 'neutral', intent: 'strike', power: 35, cost: 0, gain: 1, priority: 0, effects: [] },
  { id: 'n_break', name: 'Guard Break', element: 'neutral', intent: 'break', power: 45, cost: 1, gain: 0, priority: -1, effects: [] },
  { id: 'n_focus', name: 'Focus', element: 'neutral', intent: 'tech', power: 0, cost: 0, gain: 0, priority: 0, effects: [{ k: 'khi', n: 2 }] },
];

export const SIGNATURES: Move[] = [
  { id: 'sig_dragon', name: "Dragon's Roar", element: 'neutral', intent: 'tech', power: 0, cost: 1, gain: 0, priority: 0,
    effects: [{ k: 'khi', n: 2 }, { k: 'buff', stat: 'atk', mult: 1.2, turns: 3 }] },
  { id: 'sig_tiger', name: 'Pounce', element: 'neutral', intent: 'strike', power: 55, cost: 1, gain: 0, priority: 0,
    effects: [{ k: 'punishSwitch', mult: 1.6 }] },
  { id: 'sig_turtle', name: 'Aegis Shell', element: 'neutral', intent: 'guard', power: 0, cost: 0, gain: 0, priority: 3,
    effects: [{ k: 'repeatable' }, { k: 'reflect', pct: 0.3 }] },
  { id: 'sig_crane', name: 'Crane Dance', element: 'neutral', intent: 'tech', power: 0, cost: 2, gain: 0, priority: 0,
    effects: [{ k: 'teamHeal', pct: 0.15 }] },
  { id: 'sig_fox', name: 'Mirage', element: 'neutral', intent: 'counter', power: 0, cost: 1, gain: 0, priority: 3, effects: [] },
  { id: 'sig_serpent', name: 'Venom Fang', element: 'neutral', intent: 'strike', power: 50, cost: 1, gain: 0, priority: 0,
    effects: [{ k: 'status', status: 'poison', turns: 3 }] },
  { id: 'sig_ape', name: 'Hit & Run', element: 'neutral', intent: 'strike', power: 45, cost: 0, gain: 1, priority: 0,
    effects: [{ k: 'pivot' }] },
  { id: 'sig_eagle', name: 'Talon Dive', element: 'neutral', intent: 'strike', power: 55, cost: 1, gain: 0, priority: 1, effects: [] },
  { id: 'sig_toad', name: 'Devour', element: 'neutral', intent: 'absorb', power: 0, cost: 1, gain: 0, priority: 3, effects: [] },
  { id: 'sig_deer', name: 'Spirit Bloom', element: 'neutral', intent: 'tech', power: 0, cost: 2, gain: 0, priority: 0,
    effects: [{ k: 'heal', pct: 0.4 }] },
  { id: 'sig_beetle', name: 'Shellbreaker', element: 'neutral', intent: 'break', power: 70, cost: 1, gain: 0, priority: -1,
    effects: [{ k: 'pierceShield' }] },
  { id: 'sig_koi', name: 'Dragon Gate', element: 'neutral', intent: 'tech', power: 0, cost: 5, gain: 0, priority: 0,
    effects: [{ k: 'evolve', mult: 1.2 }, { k: 'heal', pct: 0.2 }] },
  // the zodiac eight
  { id: 'sig_rat', name: 'Scurry', element: 'neutral', intent: 'strike', power: 35, cost: 0, gain: 1, priority: 1,
    effects: [{ k: 'khi', n: 1 }] },
  { id: 'sig_buffalo', name: 'Stampede', element: 'neutral', intent: 'break', power: 65, cost: 1, gain: 0, priority: -1,
    effects: [{ k: 'buff', stat: 'def', mult: 1.2, turns: 3 }] },
  { id: 'sig_cat', name: 'Nine Lives', element: 'neutral', intent: 'tech', power: 0, cost: 1, gain: 0, priority: 0,
    effects: [{ k: 'shield', pct: 0.3 }, { k: 'cleanse' }] },
  { id: 'sig_horse', name: 'Gallop', element: 'neutral', intent: 'strike', power: 50, cost: 1, gain: 0, priority: 1,
    effects: [{ k: 'buff', stat: 'spd', mult: 1.2, turns: 3 }] },
  { id: 'sig_goat', name: 'Mountain Ram', element: 'neutral', intent: 'break', power: 55, cost: 1, gain: 0, priority: -1,
    effects: [{ k: 'force' }] },
  { id: 'sig_rooster', name: 'Dawn Crow', element: 'neutral', intent: 'tech', power: 0, cost: 0, gain: 0, priority: 0,
    effects: [{ k: 'khi', n: 1 }, { k: 'buff', stat: 'spd', mult: 1.25, turns: 3 }] },
  { id: 'sig_dog', name: 'Watchdog', element: 'neutral', intent: 'tech', power: 0, cost: 1, gain: 0, priority: 0,
    effects: [{ k: 'buff', stat: 'def', mult: 1.25, turns: 3 }, { k: 'teamHeal', pct: 0.1 }] },
  { id: 'sig_boar', name: 'Tusk Charge', element: 'neutral', intent: 'strike', power: 75, cost: 2, gain: 0, priority: 0,
    effects: [{ k: 'pierceShield' }] },
];

export const GUARD: Move = {
  id: 'guard', name: 'Guard', element: 'neutral', intent: 'guard', power: 0, cost: 0, gain: 0, priority: 3, effects: [],
};

export const MOVES: Record<string, Move> = Object.fromEntries(
  [...ELEMENTS.flatMap(elementMoves), ...NEUTRAL, ...SIGNATURES, GUARD].map((m) => [m.id, m]),
);

/// the slot a move fills. Every element shares one kit of six (Basic, Power, Breaker, a Hex or
/// Boon, Terrain, Ultimate), so learning one element's kit teaches all fourteen
export type MoveRole = 'basic' | 'power' | 'breaker' | 'hex' | 'boon' | 'terrain' | 'ultimate' | 'signature' | 'stance';
export const ROLE_NAME: Record<MoveRole, string> = {
  basic: 'Basic', power: 'Power', breaker: 'Breaker', hex: 'Hex', boon: 'Boon', terrain: 'Terrain', ultimate: 'Ultimate', signature: 'Signature', stance: 'Stance',
};
export const ROLE_TEXT: Record<MoveRole, string> = {
  basic: 'Free, and gives Energy back. Your bread and butter.',
  power: 'A strong hit that costs Energy.',
  breaker: 'Made to crack a Guard.',
  hex: 'Weakens a foe: a status, a shove or stolen Energy.',
  boon: 'Helps itself or a friend: a shield, a buff or a heal.',
  terrain: 'Paints the ground for a few turns.',
  ultimate: 'The finisher: the biggest hit, the biggest cost.',
  signature: 'Only its class has it.',
  stance: 'Braces instead of attacking.',
};

export function moveRole(m: Move): MoveRole {
  if (m.id.startsWith('sig_')) return 'signature';
  if (m.intent === 'guard' || m.intent === 'counter' || m.intent === 'absorb') return 'stance';
  if (m.intent === 'ult') return 'ultimate';
  if (m.intent === 'break') return 'breaker';
  if (m.intent === 'strike') return m.cost === 0 ? 'basic' : 'power';
  if (hasEffect(m, 'field')) return 'terrain';
  return m.effects.some((e) => e.k === 'status' || e.k === 'drain' || e.k === 'force') ? 'hex' : 'boon';
}

export function hasEffect(m: Move, k: Effect['k']): boolean {
  return m.effects.some((e) => e.k === k);
}

export function effect<K extends Effect['k']>(m: Move, k: K): Extract<Effect, { k: K }> | undefined {
  return m.effects.find((e) => e.k === k) as Extract<Effect, { k: K }> | undefined;
}
