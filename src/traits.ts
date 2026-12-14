export type StatName = 'hp' | 'atk' | 'def' | 'spd';

// +10% one stat, -10% another; sidegrades, not power
export const NATURES = [
  { id: 'balanced', name: 'Balanced', up: null, down: null },
  { id: 'patient', name: 'Patient', up: 'hp', down: 'atk' },
  { id: 'hearty', name: 'Hearty', up: 'hp', down: 'def' },
  { id: 'calm', name: 'Calm', up: 'hp', down: 'spd' },
  { id: 'reckless', name: 'Reckless', up: 'atk', down: 'hp' },
  { id: 'fierce', name: 'Fierce', up: 'atk', down: 'def' },
  { id: 'brave', name: 'Brave', up: 'atk', down: 'spd' },
  { id: 'stoic', name: 'Stoic', up: 'def', down: 'hp' },
  { id: 'steady', name: 'Steady', up: 'def', down: 'atk' },
  { id: 'stalwart', name: 'Stalwart', up: 'def', down: 'spd' },
  { id: 'restless', name: 'Restless', up: 'spd', down: 'hp' },
  { id: 'nimble', name: 'Nimble', up: 'spd', down: 'atk' },
  { id: 'hasty', name: 'Hasty', up: 'spd', down: 'def' },
] as const satisfies readonly { id: string; name: string; up: StatName | null; down: StatName | null }[];
export type NatureId = (typeof NATURES)[number]['id'];
export const NATURE_SWING = 0.1;

// innate passive, one per individual
export const TRAITS = [
  { id: 'head_start', name: 'Head Start', desc: 'Enters battle with +1 Energy.' },
  { id: 'riposte', name: 'Riposte', desc: 'After a successful Guard, its next attack deals +30%.' },
  { id: 'last_stand', name: 'Last Stand', desc: 'At full HP, survives a lethal hit with 1 HP.' },
  { id: 'lifesteal', name: 'Lifesteal', desc: 'Heals 15% of damage dealt.' },
  { id: 'thorns', name: 'Thorns', desc: 'Attackers using a Strike or an Ultimate take 15% of the damage back.' },
  { id: 'momentum', name: 'Momentum', desc: 'Gains +1 Energy every time it switches in.' },
  { id: 'attunement', name: 'Attunement', desc: 'Same-type moves deal ×1.35 instead of ×1.2.' },
  { id: 'versatile', name: 'Versatile', desc: 'Moves of other types deal +15%.' },
  { id: 'unshakable', name: 'Unshakable', desc: 'Never Stunned when its Guard is broken.' },
  { id: 'regenerate', name: 'Regenerate', desc: 'Heals 10% HP when switching out.' },
  { id: 'berserk', name: 'Berserk', desc: 'Below 35% HP, deals ×1.3 damage.' },
  { id: 'legacy', name: 'Legacy', desc: 'When it faints, the next ally enters with +2 Energy.' },
  { id: 'terraformer', name: 'Terraformer', desc: 'Its Terrains last 6 turns; +10% to moves matching its Terrain.' },
  { id: 'piercing', name: 'Piercing', desc: 'Strikes still deal 25% through Guard.' },
  { id: 'first_strike', name: 'First Strike', desc: '0-Energy Strikes always move first.' },
  { id: 'immunity', name: 'Immunity', desc: 'Immune to status conditions.' },
  // the second generation: hatched only by Xomu born from TRAITS_GEN2_AT on (see hatch)
  { id: 'executioner', name: 'Executioner', desc: 'Deals ×1.25 to foes below 40% HP.' },
  { id: 'focus', name: 'Focus', desc: 'Its Ultimate deals ×1.25.' },
  { id: 'swift', name: 'Swift', desc: 'Moves 1 extra tile on the board and is 10% faster in Quick Battle.' },
  { id: 'ambusher', name: 'Ambusher', desc: 'Flank and back hits deal +15%; in Quick Battle, +15% to a foe that just switched in.' },
] as const;
/// how many traits Xomu hatched before the second generation could roll; their traits never change
export const GEN1_TRAITS = 16;
/// unix seconds from which on-chain Xomu roll every trait (2026-11-06 06:00 UTC)
export const TRAITS_GEN2_AT = 1_793_944_800;
export type TraitId = (typeof TRAITS)[number]['id'];
