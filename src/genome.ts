import type { Element } from './elements';
import { hash32, pick, randInt, seedRng, type Rng } from './rng';
import { defaultMoves, RARITIES, rollRarity, type Species, type Xomu } from './species';
import { GEN1_TRAITS, NATURES, TRAITS, TRAITS_GEN2_AT } from './traits';

export const PATTERNS = ['none', 'stripes', 'spots', 'runes', 'scales', 'gradient'] as const;
export const EYES = ['round', 'slit', 'glow', 'sleepy', 'fierce'] as const;
export const HORNS = ['none', 'nub', 'twin', 'crown', 'antler', 'crystal'] as const;
export const TAILS = ['short', 'long', 'flame', 'leaf', 'fork', 'fan'] as const;
export const CRESTS = ['none', 'fin', 'mane', 'feathers', 'spikes'] as const;
export const MARKS = ['none', 'star', 'moon', 'sun', 'drop', 'bolt'] as const;

export interface VisualGenes {
  hue: number;
  hue2: number;
  sat: number;
  light: number;
  pattern: (typeof PATTERNS)[number];
  patternHue: number;
  eyes: (typeof EYES)[number];
  eyeHue: number;
  horn: (typeof HORNS)[number];
  tail: (typeof TAILS)[number];
  crest: (typeof CRESTS)[number];
  mark: (typeof MARKS)[number];
  size: number;
  chubby: number;
}

// element sets the base palette so types read at a glance
export const ELEMENT_HUE: Record<Element, { h: number; s: number; l: number }> = {
  fire: { h: 10, s: 82, l: 55 },
  water: { h: 212, s: 75, l: 55 },
  wood: { h: 125, s: 55, l: 45 },
  metal: { h: 46, s: 70, l: 55 },
  earth: { h: 28, s: 50, l: 42 },
  thunder: { h: 268, s: 75, l: 60 },
  ice: { h: 190, s: 70, l: 70 },
  wind: { h: 160, s: 55, l: 55 },
  light: { h: 52, s: 90, l: 72 },
  dark: { h: 285, s: 45, l: 32 },
  poison: { h: 78, s: 75, l: 46 },
  sound: { h: 335, s: 72, l: 60 },
  spirit: { h: 222, s: 45, l: 78 },
  crystal: { h: 292, s: 58, l: 72 },
};

const SECOND_OFFSETS = [30, -30, 150, 180, -150, 60];

export function rollVisual(rng: Rng, s: Species): VisualGenes {
  const [e1, e2] = s.elements;
  const base = ELEMENT_HUE[e1];
  const shift = randInt(rng, 45) - 22;
  const hue = (base.h + shift + 360) % 360;
  const hue2 = e2 ? (ELEMENT_HUE[e2].h + randInt(rng, 31) - 15 + 360) % 360 : (hue + pick(rng, SECOND_OFFSETS) + 360) % 360;
  return {
    hue,
    hue2,
    sat: Math.max(25, Math.min(95, base.s + randInt(rng, 21) - 10)),
    light: Math.max(25, Math.min(80, base.l + randInt(rng, 13) - 6)),
    pattern: pick(rng, PATTERNS),
    patternHue: (hue2 + randInt(rng, 61) - 30 + 360) % 360,
    eyes: pick(rng, EYES),
    eyeHue: randInt(rng, 12) * 30,
    horn: pick(rng, HORNS),
    tail: pick(rng, TAILS),
    crest: pick(rng, CRESTS),
    mark: pick(rng, MARKS),
    size: 0.88 + randInt(rng, 9) * 0.03,
    chubby: 0.9 + randInt(rng, 6) * 0.05,
  };
}

// one hatch seed fully determines an individual. Generation 1 Xomu roll from the first 16
// traits so a trait added later never changes one already hatched; generation 2 rolls them all
export function hatch(s: Species, market: number, seed: number, gen: 1 | 2 = 1): Xomu {
  const rng = seedRng(hash32(`${s.id}:${seed}`));
  return {
    species: s,
    seed,
    genes: { hp: randInt(rng, 16), atk: randInt(rng, 16), def: randInt(rng, 16), spd: randInt(rng, 16) },
    rarity: rollRarity(rng),
    market,
    nature: pick(rng, NATURES).id,
    trait: pick(rng, gen === 2 ? TRAITS : TRAITS.slice(0, GEN1_TRAITS)).id,
    visual: rollVisual(rng, s),
    moves: defaultMoves(s, rng),
    ...(gen === 2 ? { gen } : {}),
  };
}

export function genomeHash(x: Xomu): string {
  const core = { s: x.species.id, g: x.genes, r: x.rarity, n: x.nature, t: x.trait, v: x.visual };
  return hash32(JSON.stringify(core)).toString(16).padStart(8, '0').toUpperCase();
}

// distinct looks + builds one species can hatch, before move choice
export const GENOME_SPACE =
  45 * 31 * 21 * 13 * PATTERNS.length * 61 * EYES.length * 12 * HORNS.length * TAILS.length * CRESTS.length * MARKS.length * 9 * 6 *
  16 ** 4 * NATURES.length * TRAITS.length * 5;

/// the eight accent colors a coin creator can pick, as hues
export const PALETTE_HUES = [0, 28, 52, 130, 172, 212, 272, 322] as const;

/// the evolution stage every creature of a Living Coin shows: Hatchling, Warrior once a quarter
/// of the curve is sold, Legend when the coin graduates (NFT images and the game both use it)
export const curveStage = (coin: { graduated: boolean; progress?: number }): 1 | 2 | 3 => (coin.graduated ? 3 : (coin.progress ?? 0) >= 0.25 ? 2 : 1);

/// a Living Coin creature: its on-chain DNA seeds every gene, while rarity
/// and shiny come straight from the program's roll; the creator's palette
/// sets the accent color every creature of the species shares
export function chainXomu(s: Species, dna: ArrayLike<number>, rarity: number, shiny: boolean, palette?: number, market = 0, bornAt = 0): Xomu {
  const seed = (dna[8] | (dna[9] << 8) | (dna[10] << 16) | (dna[11] << 24)) >>> 0;
  const x = hatch(s, market, seed, bornAt >= TRAITS_GEN2_AT ? 2 : 1);
  const accent = palette === undefined ? undefined : PALETTE_HUES[palette];
  const visual = accent === undefined || !x.visual ? x.visual : { ...x.visual, hue2: accent, patternHue: (accent + 20) % 360 };
  return { ...x, visual, rarity: RARITIES[rarity] ?? 'common', shiny };
}
