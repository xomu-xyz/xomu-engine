// Creator Challenge: a coin's creator sets a weekly Tactics fight for its holders (a foe team,
// the bot's skill and a rule), and holders take it on with their own Xomu. The browser plays it;
// the server plays the same line again against the same bot, so a score stands only if it is real.
import { tacticsBot } from './tactics-ai';
import { applyAction, newTacticsMatch, RULES, type RuleId, type TacticsAction, type TacticsState } from './tactics';
import type { Xomu } from './species';

export interface ChallengeSpec {
  title: string;
  blurb: string;
  /// the bot's skill: 1 Skilled, 2 Expert (both always play the same way, so a line can be replayed)
  level: 1 | 2;
  rule: RuleId | null;
  /// the board's fixed seed: everyone fights the same opening
  seed: number;
}

export interface ChallengeResult {
  won: boolean;
  /// the player's own turns until the fight ended
  turns: number;
  /// share of the team's HP still standing at the end, in thousandths
  hpKept: number;
  score: number;
}

export const CHALLENGE_LEVELS = { 1: 'Skilled', 2: 'Expert' } as const;
export const CHALLENGE_TITLE_MAX = 48;
export const CHALLENGE_BLURB_MAX = 160;
/// more actions than any real fight takes
const MAX_LINE = 400;

/// both sides fight as they are, without the day's market swing or weather, so a fight played
/// on Monday replays the same on Sunday
export const challengeTeam = (xs: Xomu[]): Xomu[] => xs.map((x) => ({ ...x, market: 0, weather: undefined }));

export const isRule = (r: unknown): r is RuleId => typeof r === 'string' && r in RULES;

/// faster wins rank first, then more HP kept
export const challengeScore = (turns: number, hpKept: number) => Math.max(0, 31 - turns) * 1000 + Math.max(0, Math.min(999, hpKept));

export function challengeStart(mine: Xomu[], foes: Xomu[], spec: Pick<ChallengeSpec, 'seed' | 'rule'>): TacticsState {
  return newTacticsMatch([challengeTeam(mine), challengeTeam(foes)], spec.seed, { rule: spec.rule });
}

export const challengeBot = (spec: Pick<ChallengeSpec, 'level' | 'seed'>) => tacticsBot(spec.level, spec.seed);

/// plays the player's line against the challenge's bot from the start; null when the line is
/// not legal, runs out before the fight ends, or goes on after it
export function playChallenge(mine: Xomu[], foes: Xomu[], spec: ChallengeSpec, line: TacticsAction[]): ChallengeResult | null {
  if (!Array.isArray(line) || line.length > MAX_LINE) return null;
  let s: TacticsState;
  try {
    s = challengeStart(mine, foes, spec);
  } catch {
    return null;
  }
  const bot = challengeBot(spec);
  let i = 0, guard = 0;
  try {
    while (s.winner === null) {
      if (++guard > 5_000) return null;
      if (s.toAct === 0) {
        const a = line[i++];
        if (!a || typeof a !== 'object' || a.type === 'forfeit') return null;
        s = applyAction(s, 0, a).state;
      } else s = applyAction(s, 1, bot.choose(s, 1)).state;
    }
  } catch {
    return null;
  }
  if (i !== line.length) return null;
  const units = s.units.filter((u) => u.side === 0);
  const hpKept = Math.round((1000 * units.reduce((a, u) => a + Math.max(0, u.hp), 0)) / Math.max(1, units.reduce((a, u) => a + u.maxHp, 0)));
  const turns = Math.ceil(s.turn / 2);
  const won = s.winner === 0;
  return { won, turns, hpKept, score: won ? challengeScore(turns, hpKept) : 0 };
}

