// The Season ladder only takes Xomu from coins launched this season or the last one
import { WEEK_EPOCH, WEEK_MS } from './tactics';

export const ROTATION_SEASON_WEEKS = 4;
const SEASON_MS = ROTATION_SEASON_WEEKS * WEEK_MS;

/// when the ranked season holding `t` began (ms)
export const seasonStart = (t: number) => WEEK_EPOCH + Math.floor((t - WEEK_EPOCH) / SEASON_MS) * SEASON_MS;

/// the oldest launch still in rotation at `t`: the start of the season before this one
export const rotationFrom = (t: number) => seasonStart(t) - SEASON_MS;

/// whether a coin launched at `launchedAt` (ms) can play the Season ladder at `t`
export const inRotation = (launchedAt: number, t: number) => launchedAt >= rotationFrom(t) && launchedAt <= t;

/// when a coin launched at `launchedAt` (ms) leaves the rotation
export const rotatesOut = (launchedAt: number) => seasonStart(launchedAt) + 2 * SEASON_MS;
