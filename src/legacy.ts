// Creature Legacy: what one on-chain Xomu has done in battles the server ran and raids it
// joined. The record belongs to the creature, so it travels with the NFT when it is sold, and
// the titles it earns can never be bought any other way.

export interface Legacy {
  /// counted battles: rated ones, and Coin Squad games against bots
  battles: number;
  wins: number;
  /// foes it knocked out
  kos: number;
  /// wins it finished still standing
  unbroken: number;
  /// wins over a trainer rated 100 or more above its own
  upsets: number;
  raids: number;
  raidDamage: number;
  bestHit: number;
  /// unix ms of its first and latest counted fight; 0 before any
  firstAt: number;
  lastAt: number;
}

export const EMPTY_LEGACY: Legacy = { battles: 0, wins: 0, kos: 0, unbroken: 0, upsets: 0, raids: 0, raidDamage: 0, bestHit: 0, firstAt: 0, lastAt: 0 };

/// how far above its own rating a beaten trainer has to be for an upset
export const UPSET_GAP = 100;

export interface LegacyTitle {
  id: string;
  name: string;
  how: string;
  /// earned once `stat` reaches `need`
  stat: 'battles' | 'wins' | 'kos' | 'unbroken' | 'upsets' | 'raids';
  need: number;
}

/// least to most prestigious; a card shows the last one earned
export const TITLES: LegacyTitle[] = [
  { id: 'blooded', name: 'Blooded', how: 'Win a counted battle', stat: 'wins', need: 1 },
  { id: 'raider', name: 'Raid Breaker', how: 'Join 20 raids', stat: 'raids', need: 20 },
  { id: 'veteran', name: 'Veteran', how: 'Fight 25 counted battles', stat: 'battles', need: 25 },
  { id: 'reaper', name: 'Reaper', how: 'Knock out 25 foes', stat: 'kos', need: 25 },
  { id: 'unbroken', name: 'Unbroken', how: 'Win 10 battles still standing', stat: 'unbroken', need: 10 },
  { id: 'slayer', name: 'Giant Slayer', how: `Beat 3 trainers rated ${UPSET_GAP}+ above you`, stat: 'upsets', need: 3 },
  { id: 'centurion', name: 'Centurion', how: 'Fight 100 counted battles', stat: 'battles', need: 100 },
];

export const hasTitle = (l: Legacy, t: LegacyTitle) => l[t.stat] >= t.need;
export const titlesOf = (l: Legacy) => TITLES.filter((t) => hasTitle(l, t));
export const legacyTitle = (l: Legacy): LegacyTitle | null => titlesOf(l).at(-1) ?? null;
/// one number for sorting: every fight counts, winning and the hard feats count more
export const renownOf = (l: Legacy) => l.battles + 2 * l.wins + l.kos + 5 * l.upsets + 2 * l.raids;
export const hasLegacy = (l: Legacy | null | undefined): l is Legacy => !!l && (l.battles > 0 || l.raids > 0);
