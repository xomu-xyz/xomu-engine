// A short fingerprint of the battle rules. It is the hash of a few fixed bot matches (3v3, Coin
// Squad and Tactics) played to the end, so any change that could alter a result, from a damage
// number to how a bot breaks a tie, gives a new fingerprint. Match logs carry the fingerprint they
// were played on; a log replays exactly only on an engine with the same one.
import { ARCHETYPES, type Xomu } from './species';
import { ELEMENTS } from './elements';
import { deriveChainSpecies } from './species';
import { hatch } from './genome';
import { applyReplacement, createBattle, needsReplacement, step, type Action } from './battle';
import { applySquadReplacement, createSquad, needsSquadReplacement, squadBot, squadReplacements, stepSquad } from './battle2';
import { intermediate, novice } from './ai';
import { seedRng } from './rng';
import { sha256Hex } from './fairness';
import { applyAction, newTacticsMatch } from './tactics';
import { tacticsBot } from './tactics-ai';

let memo: string | null = null;

/// 12 hex characters; worked out once, on first use (a few tens of ms)
export function rulesVersion(): string {
  if (memo) return memo;
  const species = (k: number) => deriveChainSpecies({ id: `rules-${k}`, name: ARCHETYPES[(k * 7) % ARCHETYPES.length].name, symbol: 'R', class: (k * 7) % ARCHETYPES.length, elements: [(k * 3) % ELEMENTS.length] });
  const team = (from: number, n: number): Xomu[] => Array.from({ length: n }, (_, i) => hatch(species(from + i), 0, 1000 + from + i));
  const finals: unknown[] = [];

  for (let g = 0; g < 3; g++) {
    const s = createBattle([team(g * 6, 3), team(g * 6 + 3, 3)], 77 + g);
    const r = seedRng(5 + g);
    const bots = [intermediate, novice];
    while (s.winner === null) {
      for (const side of [0, 1] as const) if (needsReplacement(s, side)) applyReplacement(s, side, bots[side].replace(s, side, r));
      step(s, [bots[0].choose(s, 0, r), bots[1].choose(s, 1, r)] as [Action, Action]);
    }
    finals.push(s);
  }

  const q = createSquad([[team(40, 2), team(42, 2)], [team(44, 2), team(46, 2)]], 91);
  const squad = [squadBot(1), squadBot(0), squadBot(2), squadBot(1)];
  const qr = seedRng(9);
  for (let i = 0; q.winner === null && i < 200; i++) {
    for (const seat of [0, 1, 2, 3]) if (needsSquadReplacement(q, seat)) applySquadReplacement(q, seat, squadReplacements(q, seat)[0]);
    stepSquad(q, [0, 1, 2, 3].map((seat) => squad[seat].choose(q, seat, qr)));
  }
  finals.push(q);

  let b = newTacticsMatch([team(50, 4), team(54, 4)], 33);
  const board = [tacticsBot(1, 1), tacticsBot(1, 2)];
  for (let n = 0; b.winner === null && n < 1000; n++) b = applyAction(b, b.toAct, board[b.toAct].choose(b, b.toAct)).state;
  finals.push(b);

  memo = sha256Hex(JSON.stringify(finals)).slice(0, 12);
  return memo;
}
