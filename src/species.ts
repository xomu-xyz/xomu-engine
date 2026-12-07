import { CLASSIC_ELEMENTS, ELEMENTS, type ClassicElement, type Element } from './elements';
import { MOVES } from './moves';
import type { VisualGenes } from './genome';
import { hash32, pick, randInt, type Rng } from './rng';
import { NATURES, NATURE_SWING, type NatureId, type StatName, type TraitId } from './traits';
import type { RuleOverrides } from './rules';

export interface Stats {
  hp: number;
  atk: number;
  def: number;
  spd: number;
}

export const ARCHETYPES = [
  { id: 'dragon', name: 'Dragon', role: 'All-rounder', shape: { hp: 1.0, atk: 1.1, def: 1.0, spd: 0.9 } },
  { id: 'tiger', name: 'Tiger', role: 'Assassin', shape: { hp: 0.9, atk: 1.25, def: 0.85, spd: 1.0 } },
  { id: 'turtle', name: 'Tortoise', role: 'Tank', shape: { hp: 1.25, atk: 0.8, def: 1.3, spd: 0.65 } },
  { id: 'crane', name: 'Crane', role: 'Support', shape: { hp: 1.0, atk: 0.85, def: 0.9, spd: 1.25 } },
  { id: 'fox', name: 'Fox', role: 'Trickster', shape: { hp: 0.9, atk: 1.0, def: 0.85, spd: 1.25 } },
  { id: 'serpent', name: 'Serpent', role: 'Afflictor', shape: { hp: 0.95, atk: 1.0, def: 0.95, spd: 1.1 } },
  { id: 'ape', name: 'Ape', role: 'Pivot', shape: { hp: 0.95, atk: 1.05, def: 0.9, spd: 1.1 } },
  { id: 'eagle', name: 'Eagle', role: 'Speedster', shape: { hp: 0.85, atk: 1.15, def: 0.8, spd: 1.3 } },
  { id: 'toad', name: 'Toad', role: 'Absorber', shape: { hp: 1.15, atk: 0.9, def: 1.05, spd: 0.9 } },
  { id: 'deer', name: 'Deer', role: 'Healer', shape: { hp: 1.05, atk: 0.85, def: 1.0, spd: 1.1 } },
  { id: 'beetle', name: 'Beetle', role: 'Breaker', shape: { hp: 1.0, atk: 1.1, def: 1.1, spd: 0.8 } },
  { id: 'koi', name: 'Koi', role: 'Evolver', shape: { hp: 1.0, atk: 0.95, def: 0.95, spd: 1.1 } },
  // the Vietnamese zodiac completes the set (cat, not rabbit); append-only, the program stores classes by index
  { id: 'rat', name: 'Rat', role: 'Scavenger', shape: { hp: 0.85, atk: 1.0, def: 0.8, spd: 1.35 } },
  { id: 'buffalo', name: 'Buffalo', role: 'Bruiser', shape: { hp: 1.2, atk: 1.15, def: 1.1, spd: 0.55 } },
  { id: 'cat', name: 'Cat', role: 'Survivor', shape: { hp: 0.95, atk: 1.1, def: 0.85, spd: 1.1 } },
  { id: 'horse', name: 'Horse', role: 'Charger', shape: { hp: 0.95, atk: 1.05, def: 0.85, spd: 1.15 } },
  { id: 'goat', name: 'Goat', role: 'Warden', shape: { hp: 1.15, atk: 0.9, def: 1.2, spd: 0.75 } },
  { id: 'rooster', name: 'Rooster', role: 'Herald', shape: { hp: 0.9, atk: 1.1, def: 0.9, spd: 1.1 } },
  { id: 'dog', name: 'Dog', role: 'Guardian', shape: { hp: 1.05, atk: 0.95, def: 1.1, spd: 0.9 } },
  { id: 'boar', name: 'Boar', role: 'Berserker', shape: { hp: 1.1, atk: 1.25, def: 0.95, spd: 0.7 } },
] as const;
export type ArchetypeId = (typeof ARCHETYPES)[number]['id'];

export const RARITIES = ['common', 'rare', 'epic', 'legendary', 'mythic'] as const;
export type Rarity = (typeof RARITIES)[number];

// numbers our internal balance tuner (not in this repo) adjusts to keep stats at 30-40% of outcomes
export const BALANCE = {
  budget: 400,
  tilt: 0.12,
  dualMin: 0.8,
  dualGap: 0.12,
  geneRange: 0.2,
  marketRange: 0.06,
  rarityBonus: { common: 0, rare: 0.03, epic: 0.06, legendary: 0.09, mythic: 0.12 } as Record<Rarity, number>,
  rarityOdds: { common: 50, rare: 28, epic: 14, legendary: 6, mythic: 2 } as Record<Rarity, number>,
};

// percentile (0..1) of the on-chain trait behind each element
export interface TokenTraits {
  mint: string;
  symbol: string;
  name: string;
  icon?: string;
  p: Record<ClassicElement, number>;
}

/// token species keep the original twelve classes so existing camps never change
export const GENESIS_CLASSES = 12;

export interface Species {
  id: string;
  symbol: string;
  name: string;
  icon?: string;
  elements: Element[];
  archetype: ArchetypeId;
  base: Stats;
  movePool: string[];
}

export interface Xomu {
  species: Species;
  genes: Stats; // 0..15 each
  rarity: Rarity;
  market: number; // -1..1, daily momentum
  moves: string[];
  nature?: NatureId;
  trait?: TraitId;
  visual?: VisualGenes;
  seed?: number;
  nickname?: string;
  /// 1-in-512 color variant rolled on-chain
  shiny?: boolean;
  /// the creature account, for Xomu that live in a wallet as NFTs
  creature?: string;
  /// the evolution stage its art shows, from its coin's curve (curveStage); looks only, stats stay the same
  stage?: 1 | 2 | 3;
  /// the day's Market Weather, set by the server for ranked battles
  weather?: Weather;
  /// 2 when it could roll the second generation of traits (see hatch); unset for generation 1
  gen?: 2;
  /// the gear its art wears instead of its coin's (null: none), for trying gear on before saving
  gear?: import('./gear').Gear | null;
}

/// Market Weather: one stat lifted for Xomu of a few elements, the same for every player
export interface Weather {
  elements: Element[];
  stat: StatName;
  bonus: number;
}

export function deriveSpecies(t: TokenTraits): Species {
  const ranked = [...CLASSIC_ELEMENTS].sort((a, b) => t.p[b] - t.p[a] || a.localeCompare(b));
  const [e1, e2] = ranked;
  const dual =
    t.p[e2] >= BALANCE.dualMin &&
    t.p[e1] - t.p[e2] <= BALANCE.dualGap &&
    !(e1 === 'light' && e2 === 'dark') &&
    !(e1 === 'dark' && e2 === 'light');
  const elements: Element[] = dual ? [e1, e2] : [e1];
  const arch = ARCHETYPES[hash32(t.mint) % GENESIS_CLASSES];

  // traits nudge the stat shape; total budget never changes
  const tilt = (p: number) => 1 + BALANCE.tilt * (p - 0.5);
  const base = budgeted({
    hp: arch.shape.hp * tilt(t.p.metal),
    atk: arch.shape.atk * tilt(t.p.fire),
    def: arch.shape.def * tilt(t.p.earth),
    spd: arch.shape.spd * tilt((t.p.wood + t.p.wind) / 2),
  });
  return { id: t.mint, symbol: t.symbol, name: `${arch.name} ${t.symbol}`, icon: t.icon, elements, archetype: arch.id, base, movePool: poolFor(elements, arch.id) };
}

/// what a Living Coin stores on-chain about its species
export interface ChainSpeciesInfo {
  id: string;
  name: string;
  symbol: string;
  icon?: string;
  /// index into ARCHETYPES, same order as the program
  class: number;
  /// indexes into ELEMENTS; 255 means none
  elements: number[];
}

// creators pick the body plan and type, so the class shape sets the stats as-is
export function deriveChainSpecies(c: ChainSpeciesInfo): Species {
  const arch = ARCHETYPES[c.class] ?? ARCHETYPES[0];
  const elements = c.elements.filter((e) => e < ELEMENTS.length).map((e) => ELEMENTS[e]);
  if (!elements.length) elements.push(ELEMENTS[0]);
  return { id: c.id, symbol: c.symbol, name: c.name, icon: c.icon, elements, archetype: arch.id, base: budgeted(arch.shape), movePool: poolFor(elements, arch.id) };
}

function budgeted(raw: Stats): Stats {
  const sum = raw.hp + raw.atk + raw.def + raw.spd;
  return {
    hp: Math.round((BALANCE.budget * raw.hp) / sum),
    atk: Math.round((BALANCE.budget * raw.atk) / sum),
    def: Math.round((BALANCE.budget * raw.def) / sum),
    spd: Math.round((BALANCE.budget * raw.spd) / sum),
  };
}

function poolFor(elements: Element[], arch: ArchetypeId): string[] {
  return [
    ...elements.flatMap((e) => ['strike', 'tech', 'break', 'util', 'field', 'ult'].map((k) => `${e}_${k}`)),
    'n_strike', 'n_break', 'n_focus', `sig_${arch}`,
  ];
}

/// `o` is only passed by the internal balance tuner; without it the shipped BALANCE numbers apply
export function finalStats(x: Xomu, o?: RuleOverrides): Stats {
  const nat = NATURES.find((n) => n.id === x.nature);
  const geneRange = o?.geneRange ?? BALANCE.geneRange;
  const marketRange = o?.marketRange ?? BALANCE.marketRange;
  const bonus = (k: StatName) =>
    (1 + (x.genes[k] / 15 - 0.5) * geneRange + BALANCE.rarityBonus[x.rarity] + x.market * marketRange) *
    (nat?.up === k ? 1 + NATURE_SWING : nat?.down === k ? 1 - NATURE_SWING : 1);
  const b = x.species.base;
  const w = x.weather && x.species.elements.some((e) => x.weather!.elements.includes(e)) ? x.weather : null;
  const sky = (k: StatName) => (w?.stat === k ? 1 + w.bonus : 1);
  const power = o?.archetypePower?.[x.species.archetype] ?? 1;
  return {
    hp: Math.round((b.hp * 2 + (o?.hpBase ?? 150)) * bonus('hp') * sky('hp') * power),
    atk: Math.round(b.atk * bonus('atk') * sky('atk') * power),
    def: Math.round(b.def * bonus('def') * sky('def') * power),
    spd: Math.round(b.spd * bonus('spd') * sky('spd')),
  };
}

// Standard ladder: ownership edges removed, Nature and Trait stay
export function standardize(x: Xomu): Xomu {
  return { ...x, genes: { hp: 7.5, atk: 7.5, def: 7.5, spd: 7.5 }, rarity: 'common', market: 0 };
}

export function rollRarity(rng: Rng): Rarity {
  let r = randInt(rng, 100);
  for (const k of RARITIES) {
    r -= BALANCE.rarityOdds[k];
    if (r < 0) return k;
  }
  return 'common';
}

// sensible kit: builder, anti-guard, finisher, flex
export function defaultMoves(s: Species, rng: Rng): string[] {
  const [e1, e2] = s.elements;
  const flex = [`sig_${s.archetype}`, `sig_${s.archetype}`, `${e1}_util`, `${e1}_field`, `${e2 ?? e1}_tech`];
  const moves = [`${e1}_strike`, `${e2 ?? e1}_break`, `${e1}_ult`, pick(rng, flex)];
  return [...new Set(moves)].filter((m) => MOVES[m]);
}
