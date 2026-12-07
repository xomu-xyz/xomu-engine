// Check a finished Xomu match on your own machine.
//
// Before a match the server sends a commitment (a hash of its secret seed). When the match
// ends it reveals the seed, along with both players' seeds and the full move log. This script
// checks that the revealed seed matches the commitment, that the battle seed really came from
// all three seeds, and that replaying the log gives the winner the server announced.
//
//   npx tsx examples/verify-match.ts path/to/match.json
//   npx tsx examples/verify-match.ts --demo      plays a bot match, saves it, then checks it
import { readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import {
  applyReplacement, commitSeed, createBattle, deriveSeed, hatch, intermediate, needsReplacement, newLog, novice,
  replay, seedRng, step, verifySeed, type Action, type MatchLog, type Species, type Xomu,
} from '../src';

export interface MatchResult {
  commitment: string;
  serverSeed: string;
  clientSeeds: string[];
  seed: number;
  winner: 0 | 1 | 2 | null;
  /// how it ended; after a forfeit or a disconnect the board never reached a result
  reason?: 'ko' | 'turns' | 'forfeit' | 'disconnect' | string;
  log: MatchLog;
}

export function verifyMatch(m: MatchResult): { ok: boolean; checks: [string, boolean][] } {
  const final = replay(m.log);
  const onBoard = !m.reason || m.reason === 'ko' || m.reason === 'turns';
  const checks: [string, boolean][] = [
    ['server seed matches the commitment sent before the match', commitSeed(m.serverSeed) === m.commitment],
    ['battle seed comes from the server seed and both player seeds', verifySeed(m.commitment, m.serverSeed, m.clientSeeds, m.seed)],
    ['the log was played on that seed', m.log.seed === m.seed],
    [onBoard ? 'replaying the log ends with the announced winner' : `replays cleanly (ended by ${m.reason}, so no winner on the board)`, onBoard ? final.winner === m.winner : true],
  ];
  return { ok: checks.every(([, pass]) => pass), checks };
}

// a stand-in for the server: commit, take both seeds, play two bots, reveal
function demoMatch(): MatchResult {
  const species: Species[] = JSON.parse(readFileSync(new URL('../test/fixtures/species.json', import.meta.url), 'utf8')).rows.slice(0, 6).map((r: { species: Species }) => r.species);
  const serverSeed = randomBytes(32).toString('hex');
  const commitment = commitSeed(serverSeed);
  const clientSeeds = [randomBytes(8).toString('hex'), randomBytes(8).toString('hex')];
  const seed = deriveSeed(serverSeed, clientSeeds);
  const teams: [Xomu[], Xomu[]] = [
    species.slice(0, 3).map((s, i) => hatch(s, 0, seed + i)),
    species.slice(3, 6).map((s, i) => hatch(s, 0, seed + 10 + i)),
  ];
  const log = newLog(teams, seed);
  const s = createBattle(teams, seed);
  const bots = [intermediate, novice];
  const r = seedRng(seed ^ 0x5eed);
  while (s.winner === null) {
    for (const side of [0, 1] as const) {
      if (!needsReplacement(s, side)) continue;
      const to = bots[side].replace(s, side, r);
      applyReplacement(s, side, to);
      log.entries.push({ t: 'replace', side, to });
    }
    const a: [Action, Action] = [bots[0].choose(s, 0, r), bots[1].choose(s, 1, r)];
    step(s, a);
    log.entries.push({ t: 'turn', a });
  }
  return { commitment, serverSeed, clientSeeds, seed, winner: s.winner, reason: 'ko', log: JSON.parse(JSON.stringify(log)) };
}

const arg = process.argv[2];
if (!arg) {
  console.log('usage: npx tsx examples/verify-match.ts <match.json> | --demo');
  process.exit(1);
}
let match: MatchResult;
if (arg === '--demo') {
  match = demoMatch();
  writeFileSync('demo-match.json', JSON.stringify(match));
  console.log(`played a demo match (${match.log.entries.length} log entries), saved to demo-match.json`);
} else {
  match = JSON.parse(readFileSync(arg, 'utf8'));
}
const { ok, checks } = verifyMatch(match);
for (const [what, pass] of checks) console.log(`${pass ? 'ok  ' : 'FAIL'}  ${what}`);
console.log(ok ? `\nverified: winner ${match.winner === 2 ? 'draw' : `side ${match.winner}`}` : '\nthis match does not check out');
process.exit(ok ? 0 : 1);
