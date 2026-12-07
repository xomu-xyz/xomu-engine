// The Season ladder's rotation: only Xomu from coins launched this ranked season or the one
// before may play it, so every month brings a new meta and a reason to hatch from new coins.
// The Eternal ladders (Open and Standard) take every Xomu, so an old card never loses its use.
// Ranked seasons are four weeks long from WEEK_EPOCH, the same clock as Tactics weeks.
import { WEEK_EPOCH, WEEK_MS } from './tactics';

export const ROTATION_SEASON_WEEKS = 4;
const SEASON_MS = ROTATION_SEASON_WEEKS * WEEK_MS;

/// when the ranked season holding `t` began (ms)
export const seasonStart = (t: number) => WEEK_EPOCH + Math.floor((t - WEEK_EPOCH) / SEASON_MS) * SEASON_MS;

/// the oldest launch still in rotation at `t`: the start of the season before this one
export const rotationFrom = (t: number) => seasonStart(t) - SEASON_MS;

/// whether a coin launched at `launchedAt` (ms) can play the Season ladder at `t`
export const inRotation = (launchedAt: number, t: number) => launchedAt >= rotationFrom(t) && launchedAt <= t;

/// when a coin launched at `launchedAt` (ms) leaves the rotation: the end of the season after its launch
export const rotatesOut = (launchedAt: number) => seasonStart(launchedAt) + 2 * SEASON_MS;
