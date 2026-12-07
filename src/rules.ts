import type { Element } from './elements';
import type { ArchetypeId } from './species';

/// Numbers our internal balance tuner (not in this repo) may change for one simulated battle.
/// Every field is optional, and a missing field means the constant the game ships with.
/// Pass it through createBattle's `rules` option; the engine never stores it globally, so
/// production battles, which never pass it, run the exact same arithmetic as before.
export interface RuleOverrides {
  /// damage multiplier against a weak element (SUPER, 1.5)
  super?: number;
  /// damage multiplier against a resisting element (RESISTED, 0.7)
  resisted?: number;
  /// same-type move bonus (1.2); Attunement stays 0.15 above it
  stab?: number;
  /// boost for moves that match the Terrain (1.3)
  fieldBoost?: number;
  /// the constant in the damage formula, power * sqrt(atk / def) * scale (2)
  damageScale?: number;
  /// share of an Ultimate that gets through Guard (GUARD_ULT, 0.3)
  guardUlt?: number;
  /// Energy a successful Guard pays (GUARD_KHI, 2)
  guardKhi?: number;
  /// share of a countered Strike that comes back (COUNTER_REFLECT, 0.8)
  counterReflect?: number;
  /// Break damage multiplier into Guard (BREAK_VS_GUARD, 2)
  breakVsGuard?: number;
  /// Break damage multiplier when the user was hit by a Strike first (BREAK_INTERRUPTED, 0.5)
  breakInterrupted?: number;
  /// Energy each Xomu enters battle with (START_KHI, 1)
  startKhi?: number;
  /// Energy cap (MAX_KHI, 5)
  maxKhi?: number;
  /// flat HP added in finalStats, hp = base * 2 + hpBase (150)
  hpBase?: number;
  /// gene swing in finalStats (BALANCE.geneRange, 0.2)
  geneRange?: number;
  /// market momentum swing in finalStats (BALANCE.marketRange, 0.06)
  marketRange?: number;
  /// per element multiplier on the damage of that element's moves (neutral moves untouched); 1 when missing
  elementPower?: Partial<Record<Element, number>>;
  /// per class multiplier on final HP, Attack and Defense (Speed untouched, so turn order holds); 1 when missing
  archetypePower?: Partial<Record<ArchetypeId, number>>;
}
