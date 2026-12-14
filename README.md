# Xomu engine

[![CI](https://github.com/xomu-xyz/xomu-engine/actions/workflows/ci.yml/badge.svg)](https://github.com/xomu-xyz/xomu-engine/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/@xomu/engine.svg)](https://www.npmjs.com/package/@xomu/engine)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

The battle rules behind [Xomu](https://xomu.xyz), a launchpad on Solana where every coin hatches its own beasts and holders battle with them. This is the same code the game server and the browser run. If you want to check that a match was fair, build a bot, or read how damage really works, it is all here.

Plain TypeScript with no runtime dependencies and no network calls. Battles never read the clock or `Math.random`: given the same teams, seed and inputs they play out the same on any machine. (A few calendar helpers, such as `season0Ended()`, use the current time when you pass none.)

## Try it in a minute

Needs Node 22.12 or newer.

```bash
git clone https://github.com/xomu-xyz/xomu-engine
cd xomu-engine
npm install
npx tsx examples/verify-match.ts --demo
```

This plays a match between two bots the way the server would (commit a seed, take each player's seed, play, reveal) and then checks it:

```
played a demo match (16 log entries), saved to demo-match.json

rules: match 428f6777a49c, this engine 428f6777a49c

ok    server seed matches the commitment sent before the match
ok    battle seed comes from the server seed and every player seed
ok    the log was played on that seed
ok    replaying the log ends with the announced winner

verified: side 0 won
```

The player seeds are random, so the length and the winner change from run to run.

The match is saved to `demo-match.json`. Change one character of a seed in it and run `npx tsx examples/verify-match.ts demo-match.json`: the check fails.

What the check proves: the seeds match the commitment the server sent before the match, and replaying the log gives the announced winner. It does not prove that every move in the log is the one a player sent. An edited move that leaves the winner unchanged still replays to the same result, and so does an illegal move, which counts as a pass.

## What is in it

| Module | What it does |
| --- | --- |
| `battle.ts` | 3v3 battles: Strike, Break and Guard, Energy, Ultimates, statuses, terrain, switching |
| `battle2.ts` | Coin Squad 2v2: two players a side, targeting and cover |
| `tactics.ts` | Xomu Tactics on the 6x7 board with the Altar |
| `elements.ts`, `moves.ts`, `traits.ts` | the element table, every move and every trait as data |
| `species.ts`, `genome.ts` | how a coin becomes a species, and how one hatch seed becomes one Xomu |
| `rng.ts` | sfc32, integer only, so every JS engine rolls the same numbers |
| `fairness.ts` | commit-reveal seeds and a small SHA-256 |
| `replay.ts` | the match log (a few KB) and `replay()` to rebuild any match |
| `verify.ts`, `rulesVersion.ts` | `verifyMatch()` checks a published match end to end; `rulesVersion()` names the rules |
| `ai.ts`, `tactics-ai.ts` | the bots, from Novice up to the regret-matching Expert |
| `highlights.ts`, `legacy.ts`, `firsts.ts` | facts read back from finished matches and hatch order |
| `puzzle.ts`, `academy*.ts` | the Daily Puzzle and the Academy lessons, checked by the tests |

## How a match stays honest

1. Before the match the server sends `commitSeed(serverSeed)`, a hash of a secret seed it has already picked.
2. Each player sends a seed of their own.
3. The battle seed is `deriveSeed(serverSeed, playerSeeds)`, so neither the server nor one player can choose it alone.
4. When the match ends the server reveals `serverSeed` and the full log. Anyone can hash it, derive the seed again, and replay the log to the same result.

The game client does step 4 after every online match. You can do it for any match the server has saved. The public API lists them, newest first:

```bash
curl -s "https://xomu.xyz/api/v1/matches?limit=5"
```

Take an `id` from the list and check it, for example:

```bash
npx tsx examples/verify-match.ts --id qmw2jsj094
```

Set `XOMU_API` to check a match from another server (the default is https://xomu.xyz).

Matches saved before 7 December 2026 carry no rules fingerprint. Their seeds always check out, but the replay only matches if the rules they were played on have not changed since. `qmw2jsj094` above still replays. `qmw2jx0fd8` does not: it was played on 5 November 2026, and on 7 November Metal stopped beating Wind and started beating Ice, which changes its Metal-against-Ice fights. See [Rules versions](#rules-versions).

Or from your own code:

```ts
import { verifyMatch } from '@xomu/engine';

const id = 'qmw2jsj094'; // any id from /api/v1/matches
const res = await fetch(`https://xomu.xyz/api/v1/matches/${id}`);
const { match } = await res.json();
const { ok, checks, rules } = verifyMatch(match);
```

A few details:

- A match that ended by forfeit or disconnect still has its seeds checked and its log replayed, but its winner came from the walkout, not the board.
- Xomu Tactics is full information and has no hidden seed, so for Tactics only the replay is checked. A Tactics log also records the options the board started with (`rule`, `rocks`, `deploy`, `mods`, `maxTurns`), and the replay uses them.

## Rules versions

The rules change as the game is balanced, and a match only replays exactly on the rules it was played on. `rulesVersion()` is a 12-character fingerprint of the rules: the hash of a few fixed reference matches between bots, played to the end. Most rule changes alter one of those matches and so change the fingerprint, but not every one does: a change to a move, trait or status those matches never use keeps the same fingerprint. Treat a matching fingerprint as a strong hint, not a proof, and check the release notes. Every match the server saves carries the fingerprint it was played on (`log.rules`), and `verifyMatch` compares it with its own.

If they differ, use the release whose fingerprint matches:

| Release | Rules |
| --- | --- |
| [v0.1.0](https://github.com/xomu-xyz/xomu-engine/releases/tag/v0.1.0) | `428f6777a49c` |
| [0.1.1](https://www.npmjs.com/package/@xomu/engine/v/0.1.1) | `428f6777a49c` |
| [0.1.2](https://github.com/xomu-xyz/xomu-engine/releases/tag/v0.1.2) | `428f6777a49c` |

Matches saved before 7 December 2026 have no fingerprint. Their seeds still check out, but they were played on earlier rules, so the replay step may fail on this release, and the verifier says why.

## Use it in your project

```bash
npm install @xomu/engine
```

It ships ESM, CommonJS and TypeScript types. The Daily Puzzle pool is a separate entry, `@xomu/engine/puzzles`, so apps load it only where they need it.

```ts
import { createBattle, deriveSeed, step } from '@xomu/engine';

const seed = deriveSeed(serverSeed, [seedA, seedB]);
const battle = createBattle([teamA, teamB], seed);
step(battle, [actionA, actionB]);
```

A team is three `Xomu`. Build them from on-chain creatures with `toXomu()` in [xomu-client](https://github.com/xomu-xyz/xomu-client), or hatch your own with `hatch(species, 0, seed)`. An action is `{ type: 'move', slot }`, `{ type: 'guard' }` or `{ type: 'switch', to }`; an illegal one counts as a pass. When a fighter faints, `needsReplacement` and `applyReplacement` bring in the next one. [`examples/verify-match.ts`](examples/verify-match.ts) plays a full match this way.

To read coins and creatures from Solana and turn them into teams, see [xomu-client](https://github.com/xomu-xyz/xomu-client).

## Development

```bash
npm install
npm test           # 681 tests
npm run typecheck
npm run build      # dist/: ESM, CommonJS and types
```

Every Academy lesson and Daily Puzzle is played out in the tests, so a rules change that breaks a lesson's three-star line fails here first.

A few things to keep in mind when changing code:

- `elements.ts` is append-only. The on-chain program stores elements by index.
- Lesson and puzzle ids are saved with player progress. Never rename one that has shipped.
- A change that alters a reference match changes `rulesVersion()`. That is expected: tag a new release and add its fingerprint to the table above. A rule change the reference matches never reach keeps the fingerprint, so say so in the release notes.

## Status

Xomu runs on Solana devnet today. This is the engine that runs there, and it will be the same engine at mainnet.

## License

MIT
