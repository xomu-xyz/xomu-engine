import { describe, expect, it } from 'vitest';
import {
  active, ARCHETYPES, BALANCE, CLASSIC_ELEMENTS, createBattle, deriveChainSpecies, deriveSpecies, effectiveness, ELEMENTS, GENESIS_CLASSES,
  hatch, legalActions, nextU32, randInt, seedRng, step, STRONG, GUARD_KHI, type Action, type ClassicElement, type Element, type TokenTraits, type Xomu,
} from '../src';

const traits = (mint: string, top: ClassicElement, second?: ClassicElement): TokenTraits => ({
  mint, symbol: mint.toUpperCase(), name: mint,
  p: Object.fromEntries(CLASSIC_ELEMENTS.map((e) => [e, e === top ? 1 : e === second ? 0.95 : 0.3])) as Record<ClassicElement, number>,
});

const xomu = (mint: string, top: ClassicElement, moves: string[]): Xomu => ({
  species: deriveSpecies(traits(mint, top)),
  genes: { hp: 8, atk: 8, def: 8, spd: 8 },
  rarity: 'common',
  market: 0,
  moves,
});

describe('elements', () => {
  it('every five-phase and extended element beats two and loses to two', () => {
    for (const e of ELEMENTS.filter((x) => x !== 'light' && x !== 'dark')) {
      expect(STRONG[e]).toHaveLength(2);
      expect(ELEMENTS.filter((d) => STRONG[d].includes(e))).toHaveLength(2);
    }
  });

  it('has no mutual counters except light and dark', () => {
    for (const a of ELEMENTS) for (const b of STRONG[a]) {
      if (STRONG[b].includes(a)) expect([a, b].sort()).toEqual(['dark', 'light']);
    }
  });

  it('stacks on dual elements', () => {
    expect(effectiveness('fire', ['metal', 'crystal'])).toBeCloseTo(2.25);
    expect(effectiveness('fire', ['metal', 'water'])).toBeCloseTo(1.05);
  });

  it('keeps the Wu Xing cycle and slots the four newer elements in', () => {
    for (const [a, b] of [['metal', 'wood'], ['wood', 'earth'], ['earth', 'water'], ['water', 'fire'], ['fire', 'metal']] as [Element, Element][])
      expect(STRONG[a]).toContain(b);
    expect(STRONG.thunder).toContain('spirit');
    expect(STRONG.sound).toContain('spirit');
    expect(effectiveness('poison', ['metal'])).toBeCloseTo(1.5);
    expect(effectiveness('poison', ['crystal'])).toBeCloseTo(0.7);
    expect(ELEMENTS.slice(0, 10)).toEqual([...CLASSIC_ELEMENTS]);
  });
});

describe('Living Coin classes and elements', () => {
  it('token species never draw the newer classes, so existing camps stay the same', () => {
    expect(ARCHETYPES).toHaveLength(20);
    for (let i = 0; i < 200; i++) {
      const s = deriveSpecies(traits(`mint${i}`, 'fire'));
      expect(ARCHETYPES.findIndex((a) => a.id === s.archetype)).toBeLessThan(GENESIS_CLASSES);
    }
  });

  it('Spirit steals Energy with Hex Drain', () => {
    const wisp = deriveChainSpecies({ id: 'chain:wisp', name: 'Wisp', symbol: 'WISP', class: 12, elements: [12] });
    const mon = (seed: number, moves: string[]): Xomu => ({ ...hatch(wisp, 0, seed), moves });
    const s = createBattle([[0, 1, 2].map((i) => mon(i, ['spirit_util', 'n_strike', 'n_break', 'n_focus'])), [3, 4, 5].map((i) => mon(i, ['n_focus', 'n_strike', 'n_break', 'spirit_strike']))], 7);
    // fixed starting Energy: a rolled Head Start trait would add one
    active(s, 0).khi = 1;
    active(s, 1).khi = 3;
    step(s, [{ type: 'move', slot: 0 }, { type: 'move', slot: 0 }]);
    // the foe focused for +2 but lost 1 to the drain; the drainer paid 1 and got it back
    expect(active(s, 1).khi).toBe(4);
    expect(active(s, 0).khi).toBe(1);
  });
});

describe('species', () => {
  it('keeps the stat budget whatever the token traits', () => {
    for (const e of CLASSIC_ELEMENTS) {
      const b = deriveSpecies(traits(`m-${e}`, e)).base;
      expect(Math.abs(b.hp + b.atk + b.def + b.spd - BALANCE.budget)).toBeLessThanOrEqual(2);
    }
  });

  it('turns two strong traits into a dual element', () => {
    expect(deriveSpecies(traits('dual', 'fire', 'thunder')).elements).toEqual(['fire', 'thunder']);
    expect(deriveSpecies(traits('mono', 'fire')).elements).toEqual(['fire']);
  });
});

describe('battle', () => {
  const teams = (): [Xomu[], Xomu[]] => [
    [xomu('a1', 'fire', ['fire_strike', 'fire_break', 'fire_ult', 'n_focus']), xomu('a2', 'water', ['water_strike', 'water_break', 'water_ult', 'water_util'])],
    [xomu('b1', 'metal', ['metal_strike', 'metal_break', 'metal_ult', 'metal_util']), xomu('b2', 'wood', ['wood_strike', 'wood_break', 'wood_ult', 'wood_field'])],
  ];

  it('is deterministic for the same seed and inputs', () => {
    const play = () => {
      const s = createBattle(teams(), 42, { log: true });
      const r = seedRng(7);
      while (s.winner === null) {
        for (const side of [0, 1] as const) if (active(s, side).hp === 0) {
          const alive = s.sides[side].team.findIndex((f) => f.hp > 0);
          s.sides[side].active = alive;
        }
        const pick = (side: 0 | 1): Action => { const l = legalActions(s, side); return l[randInt(r, l.length)]; };
        step(s, [pick(0), pick(1)]);
      }
      return JSON.stringify(s);
    };
    expect(play()).toEqual(play());
  });

  it('guard fully blocks a strike and banks Khi', () => {
    const s = createBattle(teams(), 1);
    const hp = active(s, 0).hp;
    const khi = active(s, 0).khi;
    step(s, [{ type: 'guard' }, { type: 'move', slot: 0 }]);
    expect(active(s, 0).hp).toBe(hp);
    expect(active(s, 0).khi).toBe(khi + GUARD_KHI);
  });

  it('break crushes a guard and stuns it for a turn', () => {
    const s = createBattle(teams(), 1);
    const plain = createBattle(teams(), 1);
    step(s, [{ type: 'guard' }, { type: 'move', slot: 1 }]);
    step(plain, [{ type: 'pass' }, { type: 'move', slot: 1 }]);
    const lost = active(s, 0).maxHp - active(s, 0).hp;
    const lostPlain = active(plain, 0).maxHp - active(plain, 0).hp;
    expect(lost).toBeGreaterThan(lostPlain * 1.8);
    expect(legalActions(s, 0).some((a) => a.type === 'guard')).toBe(false);
  });

  it('cannot guard two turns in a row', () => {
    const s = createBattle(teams(), 1);
    step(s, [{ type: 'guard' }, { type: 'pass' }]);
    expect(legalActions(s, 0).some((a) => a.type === 'guard')).toBe(false);
  });

  it('super-effective element hits harder than resisted', () => {
    const hit = (att: ClassicElement, def: ClassicElement) => {
      const s = createBattle([[xomu('x', att, [`${att}_strike`])], [xomu('y', def, ['n_strike'])]], 5);
      step(s, [{ type: 'move', slot: 0 }, { type: 'pass' }]);
      return active(s, 1).maxHp - active(s, 1).hp;
    };
    expect(hit('water', 'fire')).toBeGreaterThan(hit('fire', 'water') * 1.8);
  });
});

describe('rng', () => {
  it('reproduces the same stream from a seed', () => {
    const a = seedRng(123);
    const b = seedRng(123);
    for (let i = 0; i < 100; i++) expect(nextU32(a)).toBe(nextU32(b));
  });
});
