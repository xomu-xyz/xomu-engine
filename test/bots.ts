// Plays any legal action, so the tests can fill a board without a strong bot
import { randInt, seedRng, tactics } from '../src';

export function anyLegal(seed: number) {
  const rng = seedRng(seed);
  return {
    choose(s: tactics.TacticsState, side: tactics.SideId): tactics.TacticsAction {
      const legal = tactics.legalActions(s, side).filter((a) => a.type !== 'forfeit');
      return legal.length ? legal[randInt(rng, legal.length)] : { type: 'end' };
    },
  };
}
