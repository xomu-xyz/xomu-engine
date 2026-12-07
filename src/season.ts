// Season 0: the devnet season before mainnet. When it ends the Points board freezes for good,
// every wallet with points on it is a Pioneer, and every Xomu hatched before the end carries the
// Season 0 mark, which anyone can check against the creature's on-chain birth time.

/// when Season 0 ends, ms since the epoch (UTC)
export const SEASON0_END = Date.UTC(2027, 0, 1);

export const season0Ended = (now: number = Date.now()) => now >= SEASON0_END;

/// a creature born (unix seconds, 0 for those hatched before the program kept it) during Season 0
export const bornInSeason0 = (bornAt: number) => bornAt * 1000 < SEASON0_END;
