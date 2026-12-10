// Season 0: the devnet season before mainnet; wallets with points become Pioneers

/// when Season 0 ends, ms since the epoch (UTC)
export const SEASON0_END = Date.UTC(2027, 0, 1);

export const season0Ended = (now: number = Date.now()) => now >= SEASON0_END;

/// a creature born (unix seconds, 0 for those hatched before the program kept it) during Season 0
export const bornInSeason0 = (bornAt: number) => bornAt * 1000 < SEASON0_END;
