import type { RuleOverrides } from './rules';

/// the ten elements token species are derived from
export const CLASSIC_ELEMENTS = ['wood', 'fire', 'earth', 'metal', 'water', 'thunder', 'ice', 'wind', 'light', 'dark'] as const;
/// append-only: the on-chain program stores elements by index
export const ELEMENTS = [...CLASSIC_ELEMENTS, 'poison', 'sound', 'spirit', 'crystal'] as const;
export type ClassicElement = (typeof CLASSIC_ELEMENTS)[number];
export type Element = (typeof ELEMENTS)[number];
export type MoveElement = Element | 'neutral';

export const ELEMENT_NAME: Record<Element, string> = {
  wood: 'Wood', fire: 'Fire', earth: 'Earth', metal: 'Metal', water: 'Water',
  thunder: 'Thunder', ice: 'Ice', wind: 'Wind', light: 'Light', dark: 'Dark',
  poison: 'Poison', sound: 'Sound', spirit: 'Spirit', crystal: 'Crystal',
};

// each element beats exactly two and is beaten by exactly two, and no two
// share both targets. The Wu Xing cycle is untouched; the four newer elements
// took over four side links (acid eats metal, wind scatters sound, heat cracks
// crystal, thunder smites spirits) and close a ring of their own. Metal
// shatters ice, and crystal walls stop the wind
export const STRONG: Record<Element, readonly Element[]> = {
  wood: ['earth', 'thunder'],
  fire: ['metal', 'crystal'],
  earth: ['water', 'thunder'],
  metal: ['wood', 'ice'],
  water: ['fire', 'poison'],
  thunder: ['water', 'spirit'],
  ice: ['wood', 'wind'],
  wind: ['sound', 'fire'],
  light: ['dark'],
  dark: ['light'],
  poison: ['metal', 'sound'],
  sound: ['earth', 'spirit'],
  spirit: ['ice', 'crystal'],
  crystal: ['wind', 'poison'],
};

// synergy cycle: switching into a generated element grants Energy
export const GENERATES: Record<Element, readonly Element[]> = {
  wood: ['fire', 'wind', 'poison'],
  fire: ['earth', 'thunder'],
  earth: ['metal', 'crystal'],
  metal: ['water', 'sound'],
  water: ['wood', 'ice'],
  thunder: ['wood'],
  ice: ['water'],
  wind: ['fire', 'sound'],
  light: ['dark', 'crystal'],
  dark: ['light', 'spirit'],
  poison: ['dark'],
  sound: ['thunder'],
  spirit: ['light'],
  crystal: ['light'],
};

export const SUPER = 1.5;
export const RESISTED = 0.7;

/// `o` carries the balance tuner's multipliers; battles without it use SUPER and RESISTED
export function effectiveness(att: MoveElement, def: readonly Element[], o?: Pick<RuleOverrides, 'super' | 'resisted'>): number {
  if (att === 'neutral') return 1;
  const strong = o?.super ?? SUPER;
  const weak = o?.resisted ?? RESISTED;
  let m = 1;
  for (const d of def) {
    if (STRONG[att].includes(d)) m *= strong;
    else if (STRONG[d].includes(att)) m *= weak;
  }
  return m;
}

export function generates(from: readonly Element[], to: readonly Element[]): boolean {
  return from.some((f) => GENERATES[f].some((g) => to.includes(g)));
}
