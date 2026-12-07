import { describe, expect, it } from 'vitest';
import {
  ARCHETYPES, ELEMENTS, GEN1_TRAITS, MOVES, TRAITS, TRAITS_GEN2_AT, chainXomu, deriveChainSpecies, hatch, makeFighter, rollDamage, seedRng, tactics,
  type ArchetypeId, type Element, type TraitId, type Xomu,
} from '../src';

const species = deriveChainSpecies({ id: 'gen:test', name: 'Gen', symbol: 'GEN', class: 3, elements: [1] });
const OLD = new Set<string>(TRAITS.slice(0, GEN1_TRAITS).map((t) => t.id));
const NEW: TraitId[] = ['executioner', 'focus', 'swift', 'ambusher'];

describe('the second generation of traits', () => {
  it('never changes a Xomu hatched before it: same trait pool, same body', () => {
    const rolled = new Set<string>();
    for (let seed = 1; seed <= 600; seed++) {
      const one = hatch(species, 0, seed);
      const two = hatch(species, 0, seed, 2);
      expect(OLD.has(one.trait!)).toBe(true);
      expect(one.gen).toBeUndefined();
      expect(two.gen).toBe(2);
      // only the trait may differ: genes, looks, nature and moves stay put
      expect({ ...two, trait: undefined, gen: undefined }).toEqual({ ...one, trait: undefined, gen: undefined });
      rolled.add(two.trait!);
    }
    for (const t of NEW) expect(rolled.has(t)).toBe(true);
  });

  it('gives on-chain Xomu the new pool only when born from the cutoff on', () => {
    const dna = new Uint8Array(32);
    for (let seed = 1; seed <= 200; seed++) {
      new DataView(dna.buffer).setUint32(8, seed, true);
      expect(chainXomu(species, dna, 0, false, undefined, 0, TRAITS_GEN2_AT - 1).trait).toBe(hatch(species, 0, seed).trait);
      expect(chainXomu(species, dna, 0, false).trait).toBe(hatch(species, 0, seed).trait);
      expect(chainXomu(species, dna, 0, false, undefined, 0, TRAITS_GEN2_AT).trait).toBe(hatch(species, 0, seed, 2).trait);
    }
  });
});

const mon = (arch: ArchetypeId, el: Element, trait?: TraitId): Xomu => ({
  species: deriveChainSpecies({ id: `t:${arch}:${el}`, name: arch, symbol: arch.toUpperCase(), class: ARCHETYPES.findIndex((a) => a.id === arch), elements: [ELEMENTS.indexOf(el)] }),
  genes: { hp: 8, atk: 8, def: 8, spd: 8 },
  rarity: 'common',
  market: 0,
  moves: [`${el}_strike`, `${el}_break`, `${el}_ult`, `${el}_tech`],
  trait,
});

describe('Quick Battle effects', () => {
  const hit = (trait: TraitId | undefined, opts: { low?: boolean; ult?: boolean; switched?: boolean } = {}) => {
    const a = makeFighter(mon('tiger', 'fire', trait));
    const t = makeFighter(mon('dog', 'earth'));
    if (opts.low) t.hp = Math.floor(t.maxHp * 0.3);
    const m = MOVES[opts.ult ? 'fire_ult' : 'fire_strike'];
    return rollDamage({ field: null, rng: seedRng(7) }, a, t, m, !!opts.switched);
  };
  const near = (a: number, b: number, mult: number) => expect(a / b).toBeCloseTo(mult, 1);

  it('Executioner hits a foe below 40% HP for ×1.25, and only then', () => {
    near(hit('executioner', { low: true }), hit(undefined, { low: true }), 1.25);
    expect(hit('executioner')).toBe(hit(undefined));
  });
  it('Focus lifts only the Ultimate', () => {
    near(hit('focus', { ult: true }), hit(undefined, { ult: true }), 1.25);
    expect(hit('focus')).toBe(hit(undefined));
  });
  it('Ambusher adds 15% against a foe that just switched in', () => {
    near(hit('ambusher', { switched: true }), hit(undefined, { switched: true }), 1.15);
    expect(hit('ambusher')).toBe(hit(undefined));
  });
});

describe('Tactics effects', () => {
  const board = (a: Xomu, t: Xomu, ap: tactics.Pos, tp: tactics.Pos) => {
    const s = tactics.newTacticsMatch([[a], [t]], 1, { deploy: [[ap], [tp]] });
    s.toAct = 0;
    s.first = 0;
    s.energy = [6, 6];
    return s;
  };

  it('Swift moves one extra tile', () => {
    const plain = board(mon('buffalo', 'earth'), mon('dog', 'water'), [2, 6], [3, 0]);
    const swift = board(mon('buffalo', 'earth', 'swift'), mon('dog', 'water'), [2, 6], [3, 0]);
    expect(tactics.reachable(swift, 0).length).toBeGreaterThan(tactics.reachable(plain, 0).length);
  });

  it('Executioner, Focus and Ambusher change the hit as written', () => {
    const dmg = (trait: TraitId | undefined, move: string, setup?: (s: tactics.TacticsState) => void, from?: tactics.Pos) => {
      const s = board(mon('tiger', 'fire', trait), mon('dog', 'earth'), [2, 4], [2, 3]);
      setup?.(s);
      return tactics.hitDamage(s, 0, 1, move, from);
    };
    const low = (s: tactics.TacticsState) => void (s.units[1].hp = Math.floor(s.units[1].maxHp * 0.3));
    expect(dmg('executioner', 'fire_strike', low) / dmg(undefined, 'fire_strike', low)).toBeCloseTo(1.25, 1);
    expect(dmg('executioner', 'fire_strike')).toBe(dmg(undefined, 'fire_strike'));
    expect(dmg('focus', 'fire_ult') / dmg(undefined, 'fire_ult')).toBeCloseTo(1.25, 1);
    expect(dmg('focus', 'fire_strike')).toBe(dmg(undefined, 'fire_strike'));
    // a hit from behind the target: Ambusher stacks on top of the back-hit bonus
    const back = (s: tactics.TacticsState) => void (s.units[1].facing = 'up');
    expect(dmg('ambusher', 'fire_strike', back) / dmg(undefined, 'fire_strike', back)).toBeCloseTo(1.15, 1);
  });
});
