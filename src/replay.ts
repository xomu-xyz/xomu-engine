import { applyReplacement, createBattle, step, type Action, type BattleState } from './battle';
import type { Xomu } from './species';

export type LogEntry = { t: 'turn'; a: [Action, Action] } | { t: 'replace'; side: 0 | 1; to: number };

// everything needed to rebuild a match exactly, a few KB
export interface MatchLog {
  v: 1;
  teams: [Xomu[], Xomu[]];
  seed: number;
  maxTurns: number;
  entries: LogEntry[];
  /// rulesVersion() of the engine that played it; logs saved before 7 December 2026 have none
  rules?: string;
}

export function newLog(teams: [Xomu[], Xomu[]], seed: number, maxTurns = 30): MatchLog {
  return { v: 1, teams, seed, maxTurns, entries: [] };
}

export function replay(log: MatchLog, opts: { log?: boolean } = {}): BattleState {
  const s = createBattle(log.teams, log.seed, { maxTurns: log.maxTurns, log: opts.log });
  for (const e of log.entries) {
    if (e.t === 'turn') step(s, e.a);
    else applyReplacement(s, e.side, e.to);
  }
  return s;
}
