// Checking a finished match from what the server published about it. For 1v1 and Coin Squad the
// server commits to a secret seed before the match and reveals it at the end, so we can check the
// battle seed as well as the result. A Tactics board is full information and has no hidden seed to
// commit to, so for Tactics only the replay is checked.
import { replaySquad, type SquadLog } from './battle2';
import { commitSeed, verifySeed } from './fairness';
import type { EndReason } from './protocol';
import { replay, type MatchLog } from './replay';
import { rulesVersion } from './rulesVersion';
import type { Xomu } from './species';
import { replayTactics, type TacticsLogEntry } from './tactics';

export interface TacticsMatchLog {
  teams: [Xomu[], Xomu[]];
  seed: number;
  entries: TacticsLogEntry[];
  /// rulesVersion() of the engine that played it
  rules?: string;
}

/// a finished match the way GET /api/v1/matches/{id} returns it
export interface PublishedMatch {
  id?: string;
  format: '1v1' | '2v2' | 'tactics';
  winner: 0 | 1 | 2 | null;
  reason: EndReason | string;
  commitment: string;
  serverSeed: string;
  clientSeeds: string[];
  seed: number;
  log: MatchLog | SquadLog | TacticsMatchLog;
}

export interface MatchCheck {
  what: string;
  pass: boolean;
}

/// every check that applies to the match, in order; `ok` only when all of them pass. `rules` says
/// which rules the match was played on and which this engine has: when they differ, the replay
/// needs the engine release with the match's rules (see the releases of xomu-xyz/xomu-engine)
export function verifyMatch(m: PublishedMatch): { ok: boolean; checks: MatchCheck[]; rules: { match: string | null; engine: string } } {
  const checks: MatchCheck[] = [];
  const add = (what: string, pass: boolean) => checks.push({ what, pass });
  const rules = { match: m.log.rules ?? null, engine: rulesVersion() };
  if (rules.match && rules.match !== rules.engine) {
    add(`played on rules ${rules.match}, but this engine has rules ${rules.engine}: replay it with the release that has ${rules.match}`, false);
  }

  if (m.format !== 'tactics') {
    add('server seed matches the commitment sent before the match', commitSeed(m.serverSeed) === m.commitment);
    add('battle seed comes from the server seed and every player seed', verifySeed(m.commitment, m.serverSeed, m.clientSeeds, m.seed));
  }
  add('the log was played on that seed', m.log.seed === m.seed);

  // a walkout (forfeit, disconnect, an idle clock) ends the match before the board does, so the
  // replay has no winner to compare; 'turns' and 'time' are the turn limits of each board
  const onBoard = ['ko', 'turns', 'altar', 'time'].includes(m.reason);
  let winner: 0 | 1 | 2 | null = null;
  try {
    if (m.format === '1v1') winner = replay(m.log as MatchLog).winner;
    else if (m.format === '2v2') winner = replaySquad(m.log as SquadLog).winner;
    else {
      const t = m.log as TacticsMatchLog;
      winner = replayTactics(t.teams, t.seed, t.entries).winner;
    }
    add(onBoard ? 'replaying the log ends with the announced winner' : `the log replays (ended by ${m.reason}, so the winner came from the walkout)`, onBoard ? winner === m.winner : true);
  } catch {
    add(rules.match ? 'the log replays' : 'the log replays (this match predates rules versions, so it may need the engine of its day)', false);
  }
  return { ok: checks.every((c) => c.pass), checks, rules };
}
