/// A coin's signature gear: one item every Xomu of the coin wears, picked by its creator, so
/// a species is known by its look (the crowned tiger, the one in the red scarf). Looks only.
/// Neckwear first, then what sits on the head.
export const GEAR_ITEMS = ['scarf', 'bandana', 'bell', 'pendant', 'spikes', 'crown', 'headphones', 'halo'] as const;
export const GEAR_COLORS = ['gold', 'red', 'blue', 'green', 'purple', 'pink', 'white', 'black'] as const;
export type GearItem = (typeof GEAR_ITEMS)[number];
export type GearColor = (typeof GEAR_COLORS)[number];
export interface Gear {
  item: GearItem;
  color: GearColor;
}

export const GEAR_NAME: Record<GearItem, string> = {
  scarf: 'Scarf', bandana: 'Bandana', bell: 'Bell collar', pendant: 'Coin charm', spikes: 'Spiked collar', crown: 'Crown', headphones: 'Headphones', halo: 'Halo',
};
export const GEAR_HEX: Record<GearColor, string> = {
  gold: '#f2c23a', red: '#e0443c', blue: '#3f7fe0', green: '#3fb56a', purple: '#8a5ad8', pink: '#ff86bd', white: '#f4f1ea', black: '#2f313c',
};

/// a gear from untrusted input, or null
export function parseGear(v: unknown): Gear | null {
  if (!v || typeof v !== 'object') return null;
  const { item, color } = v as Record<string, unknown>;
  return (GEAR_ITEMS as readonly unknown[]).includes(item) && (GEAR_COLORS as readonly unknown[]).includes(color)
    ? { item: item as GearItem, color: color as GearColor }
    : null;
}
