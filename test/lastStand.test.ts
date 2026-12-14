import { describe, expect, it } from 'vitest';
import { active, createBattle, createSquad, deriveChainSpecies, fighterAt, hatch, step, stepSquad, type Xomu } from '../src';

// beetle (class 10) carries Shellbreaker, a Break that ignores shields
const mon = (cls: number, seed: number, moves: string[], trait: Xomu['trait']): Xomu => ({
  ...hatch(deriveChainSpecies({ id: `ls-${cls}-${seed}`, name: 'X', symbol: 'X', class: cls, elements: [0] }), 0, seed),
  moves,
  trait,
});
const hitter = (move: string) => mon(10, 1, [move], 'piercing');
const stander = () => mon(0, 2, ['n_strike'], 'last_stand');

describe('Last Stand', () => {
  for (const [move, label] of [['sig_beetle', 'a shield-piercing Break'], ['wood_ult', 'a hit the shield soaks first']] as const) {
    it(`survives ${label} at 1 HP in Quick Battle`, () => {
      const s = createBattle([[hitter(move)], [stander()]], 7);
      const a = active(s, 0);
      a.atk = 99_999;
      a.khi = 5;
      active(s, 1).shield = 50;
      step(s, [{ type: 'move', slot: 0 }, { type: 'move', slot: 0 }]);
      expect(active(s, 1).hp).toBe(1);
      expect(active(s, 1).sturdyUsed).toBe(true);
    });

    it(`survives ${label} at 1 HP in Coin Squad`, () => {
      const filler = mon(3, 9, ['n_strike'], 'immunity');
      const s = createSquad([[[hitter(move)], [filler]], [[stander()], [filler]]], 7);
      fighterAt(s, 0).atk = 99_999;
      fighterAt(s, 0).khi = 5;
      fighterAt(s, 2).shield = 50;
      stepSquad(s, [{ type: 'move', slot: 0, target: 0 }, { type: 'pass' }, { type: 'pass' }, { type: 'pass' }]);
      expect(fighterAt(s, 2).hp).toBe(1);
    });
  }
});

describe('createBattle', () => {
  it('refuses an empty team with a clear error', () => {
    expect(() => createBattle([[], [stander()]], 1)).toThrow('side 0 needs at least one Xomu');
    expect(() => createBattle([[stander()], []], 1)).toThrow('side 1 needs at least one Xomu');
  });
});
