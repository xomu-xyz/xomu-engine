// Firsts and pull history: the first Xomu of each high rarity a coin ever hatched keeps that
// mark for good, and a coin's recent pulls tell how long since its last big one. Both read
// only the hatch order (each creature's index), so anyone can check them on chain.

export const FIRST_KINDS = ['Epic', 'Legendary', 'Mythic', 'Shiny'] as const;
export type FirstKind = (typeof FIRST_KINDS)[number];

/// rarities a coin page counts the drought of, rarest last
export const DROUGHT_KINDS = ['Legendary', 'Mythic', 'Shiny'] as const;
export type DroughtKind = (typeof DROUGHT_KINDS)[number];

export interface PullLike {
  id: string;
  index: number;
  rarity: string;
  shiny: boolean;
  /// an egg still hatching has no rarity yet and never counts
  state: string;
}

const isKind = (c: PullLike, k: FirstKind | DroughtKind) => (k === 'Shiny' ? c.shiny : c.rarity === k);
const revealed = <T extends PullLike>(rows: T[]) => rows.filter((c) => c.state !== 'hatching').sort((a, b) => a.index - b.index);

/// each kind's first creature, or null while the coin has none
export function firstsOf<T extends PullLike>(rows: T[]): Record<FirstKind, T | null> {
  const out = { Epic: null, Legendary: null, Mythic: null, Shiny: null } as Record<FirstKind, T | null>;
  for (const c of revealed(rows)) for (const k of FIRST_KINDS) if (!out[k] && isKind(c, k)) out[k] = c;
  return out;
}

/// creature id → the Firsts it holds, for marking cards
export function firstMarks(rows: PullLike[]): Map<string, FirstKind[]> {
  const out = new Map<string, FirstKind[]>();
  const f = firstsOf(rows);
  for (const k of FIRST_KINDS) {
    const c = f[k];
    if (c) out.set(c.id, [...(out.get(c.id) ?? []), k]);
  }
  return out;
}

/// how many hatches since the last of each kind; `null` when the coin never had one (then
/// `total` is how many hatched without one)
export function droughtOf(rows: PullLike[]): { total: number; since: Record<DroughtKind, number | null> } {
  const all = revealed(rows);
  const since = {} as Record<DroughtKind, number | null>;
  for (const k of DROUGHT_KINDS) {
    let n: number | null = null;
    for (let i = all.length - 1; i >= 0; i--) {
      if (isKind(all[i], k)) {
        n = all.length - 1 - i;
        break;
      }
    }
    since[k] = n;
  }
  return { total: all.length, since };
}

/// "First Mythic", "First Shiny"
export const firstName = (k: FirstKind) => `First ${k}`;
