// Check a finished Xomu match on your own machine.
//
// Before a match the server sends a commitment (a hash of its secret seed). When the match
// ends it reveals the seed, along with every player's seed and the full move log. verifyMatch
// checks that the revealed seed matches the commitment, that the battle seed really came from
// all of the seeds, and that replaying the log gives the winner the server announced.
//
//   npx tsx examples/verify-match.ts --id <match id>     fetch a real match from xomu.xyz and check it
//   npx tsx examples/verify-match.ts path/to/match.json  check a match saved to a file
//   npx tsx examples/verify-match.ts --demo              play a bot match locally, save it, then check it
//
// Set XOMU_API to point --id at another server (default https://xomu.xyz).
import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import {
  applyReplacement, commitSeed, createBattle, deriveSeed, hatch, intermediate, needsReplacement, newLog, novice,
  rulesVersion, seedRng, step, verifyMatch, type Action, type PublishedMatch, type Species, type Xomu,
} from '../src';

// a stand-in for the server: commit, take both seeds, play two bots, reveal
function demoMatch(): PublishedMatch {
  const rows: { species: Species }[] = JSON.parse(readFileSync(new URL('../test/fixtures/species.json', import.meta.url), 'utf8')).rows;
  const species = rows.slice(0, 6).map((r) => r.species);
  const serverSeed = randomBytes(32).toString('hex');
  const clientSeeds = [randomBytes(8).toString('hex'), randomBytes(8).toString('hex')];
  const seed = deriveSeed(serverSeed, clientSeeds);
  const teams: [Xomu[], Xomu[]] = [
    species.slice(0, 3).map((s, i) => hatch(s, 0, seed + i)),
    species.slice(3, 6).map((s, i) => hatch(s, 0, seed + 10 + i)),
  ];
  const log = { ...newLog(teams, seed), rules: rulesVersion() };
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
  return JSON.parse(JSON.stringify({ format: '1v1', winner: s.winner, reason: 'ko', commitment: commitSeed(serverSeed), serverSeed, clientSeeds, seed, log }));
}

async function load(args: string[]): Promise<PublishedMatch> {
  if (args[0] === '--demo') {
    const m = demoMatch();
    writeFileSync('demo-match.json', JSON.stringify(m));
    console.log(`played a demo match (${m.log.entries.length} log entries), saved to demo-match.json\n`);
    return m;
  }
  if (args[0] === '--id' && args[1]) {
    const api = process.env.XOMU_API ?? 'https://xomu.xyz';
    const res = await fetch(`${api}/api/v1/matches/${encodeURIComponent(args[1])}`);
    if (!res.ok) throw new Error(`${api} answered ${res.status} for match ${args[1]}`);
    const { match } = (await res.json()) as { match: PublishedMatch & { id: string; ladder: string; sides: string[][] } };
    console.log(`match ${match.id}: ${match.format} on the ${match.ladder} ladder, ${match.sides.map((s) => s.join(' + ')).join(' vs ')}\n`);
    return match;
  }
  return JSON.parse(readFileSync(args[0], 'utf8'));
}

const args = process.argv.slice(2);
if (!args.length) {
  console.log('usage: npx tsx examples/verify-match.ts --id <match id> | <match.json> | --demo');
  process.exit(1);
}
const match = await load(args);
const { ok, checks, rules } = verifyMatch(match);
console.log(`rules: match ${rules.match ?? 'not recorded'}, this engine ${rules.engine}\n`);
for (const c of checks) console.log(`${c.pass ? 'ok  ' : 'FAIL'}  ${c.what}`);
console.log(ok ? `\nverified: ${match.winner === 2 ? 'a draw' : `side ${match.winner} won`}` : '\nthis match does not check out');
process.exit(ok ? 0 : 1);
