// A short fingerprint of the battle rules, the hash of a few fixed reference matches
import { ARCHETYPES, deriveChainSpecies, type Xomu } from './species';
import { ELEMENTS } from './elements';
import { hatch } from './genome';
import { applyReplacement, createBattle, step, type Action } from './battle';
import { applySquadReplacement, createSquad, needsSquadReplacement, squadReplacements, stepSquad } from './battle2';
import { sha256Hex } from './fairness';
import { applyAction, newTacticsMatch } from './tactics';
import { BATTLES, BOARD, SQUAD } from './rulesVersion.data';

let memo: string | null = null;

/// 12 hex characters; worked out once, on first use
export function rulesVersion(): string {
  if (memo) return memo;
  const species = (k: number) => deriveChainSpecies({ id: `rules-${k}`, name: ARCHETYPES[(k * 7) % ARCHETYPES.length].name, symbol: 'R', class: (k * 7) % ARCHETYPES.length, elements: [(k * 3) % ELEMENTS.length] });
  const team = (from: number, n: number): Xomu[] => Array.from({ length: n }, (_, i) => hatch(species(from + i), 0, 1000 + from + i));
  const finals: unknown[] = [];

  BATTLES.forEach((line, g) => {
    const s = createBattle([team(g * 6, 3), team(g * 6 + 3, 3)], 77 + g);
    for (const [a, b] of line) {
      if (typeof a === 'number') applyReplacement(s, a, b as number);
      else step(s, [a, b as Action]);
    }
    finals.push(s);
  });

  const q = createSquad([[team(40, 2), team(42, 2)], [team(44, 2), team(46, 2)]], 91);
  for (const actions of SQUAD) {
    for (const seat of [0, 1, 2, 3]) if (needsSquadReplacement(q, seat)) applySquadReplacement(q, seat, squadReplacements(q, seat)[0]);
    stepSquad(q, actions);
  }
  finals.push(q);

  let b = newTacticsMatch([team(50, 4), team(54, 4)], 33);
  try {
    for (const a of BOARD) b = applyAction(b, b.toAct, a).state;
  } catch {
    // under changed rules a recorded move can be illegal; the board as it stands still marks the difference
  }
  finals.push(b);

  memo = sha256Hex(JSON.stringify(finals)).slice(0, 12);
  return memo;
}
