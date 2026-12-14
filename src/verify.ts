// Checks a finished match from what the server published about it
import { replaySquad, type SquadLog } from './battle2';
import { commitSeed, verifySeed } from './fairness';
import type { EndReason } from './protocol';
import { replay, type MatchLog } from './replay';
import { rulesVersion } from './rulesVersion';
import type { Xomu } from './species';
import { replayTactics, type TacticsLogEntry, type TacticsOpts } from './tactics';

/// a Tactics log; `rule`, `rocks`, `deploy`, `mods` and `maxTurns` are the options the match started with
export interface TacticsMatchLog extends TacticsOpts {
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

/// the options a Tactics log started with, ready for newTacticsMatch or replayTactics
export const tacticsOpts = ({ rule, rocks, deploy, mods, maxTurns }: TacticsMatchLog): TacticsOpts => ({ rule, rocks, deploy, mods, maxTurns });

/// every check that applies to the match; `rules` says if the replay needs an older engine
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

  // a walkout ends the match before the board does, so there is no winner to replay
  const onBoard = ['ko', 'turns', 'altar', 'time'].includes(m.reason);
  let winner: 0 | 1 | 2 | null = null;
  try {
    if (m.format === '1v1') winner = replay(m.log as MatchLog).winner;
    else if (m.format === '2v2') winner = replaySquad(m.log as SquadLog).winner;
    else {
      const t = m.log as TacticsMatchLog;
      winner = replayTactics(t.teams, t.seed, t.entries, tacticsOpts(t)).winner;
    }
    add(onBoard ? 'replaying the log ends with the announced winner' : `the log replays (ended by ${m.reason}, so the winner came from the walkout)`, onBoard ? winner === m.winner : true);
  } catch {
    add(rules.match ? 'the log replays' : 'the log replays (this match predates rules versions, so it may need the engine of its day)', false);
  }
  return { ok: checks.every((c) => c.pass), checks, rules };
}
