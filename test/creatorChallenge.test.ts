import { describe, expect, it } from 'vitest';
import { ARCHETYPES, challengeBot, challengeScore, challengeStart, deriveChainSpecies, hatch, playChallenge, tactics, type ChallengeSpec, type Xomu } from '../src';

const xomu = (cls: number, el: number, seed: number): Xomu => hatch(deriveChainSpecies({ id: `c${cls}-${el}`, name: ARCHETYPES[cls].name, symbol: 'X', class: cls, elements: [el] }), 0, seed);
const mine = [xomu(0, 1, 3), xomu(1, 4, 5), xomu(5, 0, 7)];
const foes = [xomu(2, 3, 11), xomu(13, 2, 13)];
const spec: ChallengeSpec = { title: 'Beat the herd', blurb: '', level: 1, rule: null, seed: 4242 };

/// the browser's side of a fight: some policy picks the player's actions, the challenge bot the foe's
function play(policy: tactics.TacticsPolicy) {
  let s = challengeStart(mine, foes, spec);
  const bot = challengeBot(spec);
  const line: tactics.TacticsAction[] = [];
  while (s.winner === null) {
    if (s.toAct === 0) {
      const a = policy.choose(s, 0);
      line.push(a);
      s = tactics.applyAction(s, 0, a).state;
    } else s = tactics.applyAction(s, 1, bot.choose(s, 1)).state;
  }
  return { s, line };
}

describe('Creator Challenge', () => {
  it('replays a fight to the same result and refuses a doctored line', () => {
    const { s, line } = play(tactics.tacticsBot(2, 9));
    const r = playChallenge(mine, foes, spec, line);
    expect(r).not.toBeNull();
    expect(r!.won).toBe(s.winner === 0);
    expect(r!.turns).toBe(Math.ceil(s.turn / 2));
    if (r!.won) expect(r!.score).toBe(challengeScore(r!.turns, r!.hpKept));
    // cut short or padded
    expect(playChallenge(mine, foes, spec, line.slice(0, -1))).toBeNull();
    expect(playChallenge(mine, foes, spec, [...line, { type: 'end' }])).toBeNull();
    expect(playChallenge(mine, foes, spec, [{ type: 'forfeit' }])).toBeNull();
  });

  it('ranks faster wins first, then HP kept', () => {
    expect(challengeScore(5, 100)).toBeGreaterThan(challengeScore(6, 999));
    expect(challengeScore(5, 800)).toBeGreaterThan(challengeScore(5, 200));
  });
});
