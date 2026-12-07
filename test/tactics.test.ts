import { describe, expect, it } from 'vitest';
import { ARCHETYPES, ELEMENTS, deriveChainSpecies, hatch, tactics, type ArchetypeId, type Element, type Xomu } from '../src';

type Pos = tactics.Pos;
type State = tactics.TacticsState;

const mon = (arch: ArchetypeId, el: Element, moves: string[] = [`${el}_strike`, `${el}_break`, `${el}_ult`, `${el}_tech`]): Xomu => ({
  species: deriveChainSpecies({
    id: `t:${arch}:${el}`, name: arch, symbol: arch.toUpperCase(),
    class: ARCHETYPES.findIndex((a) => a.id === arch), elements: [ELEMENTS.indexOf(el)],
  }),
  genes: { hp: 8, atk: 8, def: 8, spd: 8 },
  rarity: 'common',
  market: 0,
  moves,
});

// a hand-placed board where side 0 acts with a full bar
function board(t0: Xomu[], p0: Pos[], t1: Xomu[], p1: Pos[], opts: tactics.TacticsOpts = {}): State {
  const s = tactics.newTacticsMatch([t0, t1], 1, { deploy: [p0, p1], ...opts });
  s.toAct = 0;
  s.first = 0;
  s.energy = [6, 6];
  return s;
}

const play = (s: State, a: tactics.TacticsAction, side = s.toAct) => tactics.applyAction(s, side, a);
const sorted = (ps: Pos[]) => ps.map(([x, y]) => `${x},${y}`).sort();
const damageTo = (ev: tactics.TacticsEvent[], unit: number, source?: tactics.DamageSource) =>
  ev.reduce((n, e) => n + (e.k === 'damage' && e.unit === unit && (!source || e.source === source) ? e.n : 0), 0);

describe('tactics setup', () => {
  it('deploys by default and is deterministic per seed', () => {
    const team = [mon('tiger', 'fire'), mon('dog', 'water'), mon('goat', 'earth'), mon('crane', 'wind')];
    const firsts = new Set<number>();
    for (let seed = 1; seed <= 20; seed++) {
      const a = tactics.newTacticsMatch([team, team], seed);
      expect(tactics.newTacticsMatch([team, team], seed)).toEqual(a);
      firsts.add(a.first);
    }
    // identical teams tie on SPD, so the seeded rng decides both ways
    expect([...firsts].sort()).toEqual([0, 1]);
    const s = tactics.newTacticsMatch([team, team.slice(0, 3)], 9);
    expect(s.units.filter((u) => u.side === 0).map((u) => [u.x, u.y])).toEqual(tactics.DEPLOY[0]);
    expect(s.units.filter((u) => u.side === 1).map((u) => [u.x, u.y])).toEqual(tactics.DEPLOY[1].slice(0, 3));
    expect(s.units.map((u) => u.facing)).toEqual(['up', 'up', 'up', 'up', 'down', 'down', 'down']);
  });

  it('gives initiative to the faster team and the second player two more Energy', () => {
    const fast = [mon('eagle', 'wind'), mon('rat', 'dark')];
    const slow = [mon('turtle', 'earth'), mon('buffalo', 'metal')];
    for (const seed of [1, 2, 3]) {
      const s = tactics.newTacticsMatch([slow, fast], seed);
      expect(s.first).toBe(1);
      expect(s.toAct).toBe(1);
      expect(s.energy).toEqual([4, 2]);
    }
  });

  it('rejects bad teams and deploys', () => {
    const t = [mon('tiger', 'fire')];
    expect(() => tactics.newTacticsMatch([[], t], 1)).toThrow();
    expect(() => tactics.newTacticsMatch([[...t, ...t, ...t, ...t, ...t], t], 1)).toThrow();
    expect(() => tactics.newTacticsMatch([t, t], 1, { deploy: [[[2, 2]], [[2, 2]]] })).toThrow();
  });
});

describe('tactics movement', () => {
  const foe = [mon('goat', 'earth')];
  const far: Pos[] = [[5, 0]];

  it('walks up to its steps and is blocked by units and rocks', () => {
    const s = board([mon('tiger', 'fire')], [[2, 3]], foe, far);
    const want: string[] = [];
    for (let y = 0; y < 7; y++) for (let x = 0; x < 6; x++) {
      const d = Math.abs(x - 2) + Math.abs(y - 3);
      if (d >= 1 && d <= 3) want.push(`${x},${y}`);
    }
    expect(sorted(tactics.reachable(s, 0))).toEqual(want.sort());
    const boxed = board([mon('tiger', 'fire'), mon('dog', 'water')], [[0, 6], [1, 6]], foe, [[0, 5]]);
    expect(tactics.reachable(boxed, 0)).toEqual([]);
    const rocks = board([mon('tiger', 'fire')], [[0, 6]], foe, far, { rocks: [[1, 6], [0, 5]] });
    expect(tactics.reachable(rocks, 0)).toEqual([]);
    const moved = play(s, { type: 'move', unit: 0, to: [2, 0] }).state;
    expect([moved.units[0].x, moved.units[0].y, moved.units[0].facing]).toEqual([2, 0, 'up']);
    expect(tactics.reachable(moved, 0)).toEqual([]);
  });

  it('lets a rat pass through allies but not enemies', () => {
    const s = board([mon('rat', 'dark'), mon('dog', 'water')], [[0, 6], [1, 6]], foe, [[0, 5]]);
    const r = sorted(tactics.reachable(s, 0));
    expect(r).toContain('2,6');
    expect(r).toContain('1,5');
    expect(r).not.toContain('1,6');
    expect(r).not.toContain('0,4');
    expect(r).toContain('1,4');
  });

  it('jumps like a knight over anything', () => {
    const s = board([mon('horse', 'fire'), mon('dog', 'water'), mon('dog', 'water')], [[2, 3], [1, 3], [3, 3]], [mon('goat', 'earth'), mon('goat', 'earth')], [[2, 2], [2, 4]]);
    expect(sorted(tactics.reachable(s, 0))).toEqual(sorted([[3, 1], [1, 1], [4, 2], [0, 2], [4, 4], [0, 4], [3, 5], [1, 5]]));
  });

  it('flies to any free tile within three', () => {
    const s = board([mon('eagle', 'wind'), mon('dog', 'water')], [[2, 3], [2, 2]], [mon('goat', 'earth')], [[2, 4]]);
    const r = tactics.reachable(s, 0);
    expect(r.every(([x, y]) => Math.abs(x - 2) + Math.abs(y - 3) <= 3)).toBe(true);
    expect(sorted(r)).toContain('2,1');
    expect(sorted(r)).toContain('2,6');
    expect(sorted(r)).not.toContain('2,2');
    let free = 0;
    for (let y = 0; y < 7; y++) for (let x = 0; x < 6; x++) {
      const d = Math.abs(x - 2) + Math.abs(y - 3);
      if (d >= 1 && d <= 3 && !s.units.some((u) => u.x === x && u.y === y)) free++;
    }
    expect(r).toHaveLength(free);
  });

  it('charges in a line and slams the enemy that stops it', () => {
    const s = board([mon('boar', 'fire')], [[0, 6]], [mon('goat', 'earth')], [[0, 3]]);
    const r = sorted(tactics.reachable(s, 0));
    expect(r).toEqual(sorted([[0, 5], [0, 4], [1, 6], [2, 6], [3, 6], [4, 6]]));
    const { state, events } = play(s, { type: 'move', unit: 0, to: [0, 4] });
    const goat = state.units[1];
    expect(events.some((e) => e.k === 'collision' && e.unit === 1)).toBe(true);
    expect(goat.hp).toBe(goat.maxHp - Math.floor(goat.maxHp * 0.1));
    expect(state.units[0].facing).toBe('up');
    const short = play(s, { type: 'move', unit: 0, to: [0, 5] });
    expect(short.state.units[1].hp).toBe(goat.maxHp);
  });

  it('hops exactly two, over a unit', () => {
    const s = board([mon('toad', 'water'), mon('dog', 'water')], [[2, 6], [2, 5]], foe, far);
    expect(sorted(tactics.reachable(s, 0))).toEqual(sorted([[2, 4], [0, 6], [4, 6]]));
  });

  it('lets an ape swap with an adjacent ally', () => {
    const s = board([mon('ape', 'wood'), mon('dog', 'water')], [[2, 5], [3, 5]], foe, far);
    expect(sorted(tactics.reachable(s, 0))).toContain('3,5');
    const { state, events } = play(s, { type: 'move', unit: 0, to: [3, 5] });
    expect([state.units[0].x, state.units[0].y]).toEqual([3, 5]);
    expect([state.units[1].x, state.units[1].y]).toEqual([2, 5]);
    expect(events[0]).toMatchObject({ k: 'moved', swap: 1 });
  });

  it('moves dragons like a king and serpents only diagonally', () => {
    const d = board([mon('dragon', 'fire')], [[2, 3]], foe, far);
    expect(sorted(tactics.reachable(d, 0))).toContain('4,1');
    expect(sorted(tactics.reachable(d, 0))).toContain('3,2');
    const sp = board([mon('serpent', 'poison')], [[2, 3]], foe, far);
    expect(sorted(tactics.reachable(sp, 0))).toEqual(sorted([[1, 2], [3, 2], [1, 4], [3, 4], [0, 1], [2, 1], [4, 1], [0, 3], [4, 3], [0, 5], [2, 5], [4, 5]]));
  });

  it('slows walkers on water, speeds koi, and slides on ice', () => {
    const s = board([mon('tiger', 'fire'), mon('koi', 'water')], [[0, 6], [5, 6]], foe, far);
    s.terrain[6 * 6 + 0] = { element: 'water', owner: 1, turnsLeft: 2 };
    s.terrain[6 * 6 + 5] = { element: 'water', owner: 1, turnsLeft: 2 };
    expect(Math.max(...tactics.reachable(s, 0).map(([x, y]) => x + (6 - y)))).toBe(2);
    expect(Math.max(...tactics.reachable(s, 1).map(([x, y]) => 5 - x + (6 - y)))).toBe(3);
    s.terrain[6 * 6 + 0] = null;
    s.terrain[4 * 6 + 0] = { element: 'ice', owner: 1, turnsLeft: 2 };
    const slid = play(s, { type: 'move', unit: 0, to: [0, 4] }).state;
    expect([slid.units[0].x, slid.units[0].y]).toEqual([0, 3]);
  });
});

describe('tactics skills', () => {
  it('hits the 3x2 cone in front with an ult', () => {
    const s = board(
      [mon('dragon', 'fire'), mon('dog', 'water')], [[2, 4], [2, 3]],
      [mon('goat', 'earth'), mon('goat', 'earth'), mon('goat', 'earth')], [[1, 3], [3, 2], [2, 1]],
    );
    expect(sorted(tactics.skillArea(s, 0, 'fire_ult', [2, 3]))).toEqual(sorted([[1, 3], [2, 3], [3, 3], [1, 2], [2, 2], [3, 2]]));
    // the goat at (1,3) is also inside the cone facing left
    expect(sorted(tactics.skillTargets(s, 0, 'fire_ult'))).toEqual(['1,4', '2,3']);
    const { state, events } = play(s, { type: 'skill', unit: 0, move: 'fire_ult', target: [2, 3] });
    expect(damageTo(events, 2)).toBeGreaterThan(0);
    expect(damageTo(events, 3)).toBeGreaterThan(0);
    expect(damageTo(events, 4)).toBe(0);
    expect(damageTo(events, 1)).toBe(0);
    expect(state.energy[0]).toBe(2);
  });

  it('stops projectiles at the first unit', () => {
    const s = board([mon('tiger', 'fire'), mon('dog', 'water')], [[2, 5], [2, 4]], [mon('goat', 'earth'), mon('goat', 'earth')], [[2, 2], [4, 5]]);
    const t = sorted(tactics.skillTargets(s, 0, 'fire_tech'));
    expect(t).toEqual(['4,5']);
  });

  it('breaks knock back, and collisions hurt both sides', () => {
    const atk = [mon('tiger', 'fire')];
    const s = board(atk, [[2, 4]], [mon('goat', 'earth')], [[2, 3]]);
    const pushed = play(s, { type: 'skill', unit: 0, move: 'fire_break', target: [2, 3] });
    expect([pushed.state.units[1].x, pushed.state.units[1].y]).toEqual([2, 2]);
    expect(pushed.events.some((e) => e.k === 'knockback')).toBe(true);

    const wall = board(atk, [[2, 1]], [mon('goat', 'earth')], [[2, 0]]);
    const w = play(wall, { type: 'skill', unit: 0, move: 'fire_break', target: [2, 0] });
    const goat = w.state.units[1];
    expect(damageTo(w.events, 1, 'collision')).toBe(Math.floor(goat.maxHp * 0.1));
    expect([goat.x, goat.y]).toEqual([2, 0]);

    const pile = board(atk, [[2, 4]], [mon('goat', 'earth'), mon('turtle', 'water')], [[2, 3], [2, 2]]);
    const p = play(pile, { type: 'skill', unit: 0, move: 'fire_break', target: [2, 3] });
    expect(damageTo(p.events, 1, 'collision')).toBe(Math.floor(p.state.units[1].maxHp * 0.1));
    expect(damageTo(p.events, 2, 'collision')).toBe(Math.floor(p.state.units[2].maxHp * 0.1));
  });

  it('hits harder from the side and from behind', () => {
    const hit = (from: Pos) => {
      const s = board([mon('tiger', 'fire')], [from], [mon('goat', 'metal')], [[2, 3]]);
      return damageTo(play(s, { type: 'skill', unit: 0, move: 'fire_strike', target: [2, 3] }).events, 1);
    };
    // side 1 faces down, so (2,4) is its front
    const front = hit([2, 4]);
    expect(Math.abs(hit([1, 3]) - front * 1.15)).toBeLessThanOrEqual(2);
    expect(Math.abs(hit([2, 2]) - front * 1.3)).toBeLessThanOrEqual(2);
    const s = board([mon('tiger', 'fire')], [[0, 6]], [mon('goat', 'metal')], [[2, 3]]);
    expect([tactics.flankOf(2, 2, s.units[1]), tactics.flankOf(3, 3, s.units[1]), tactics.flankOf(1, 5, s.units[1])]).toEqual(['back', 'side', 'front']);
  });

  it('guard halves damage and counters melee, break ignores it', () => {
    const s = board([mon('tiger', 'fire')], [[2, 4]], [mon('goat', 'metal')], [[2, 3]]);
    s.units[1].stance = 'guard';
    const full = tactics.hitDamage(s, 0, 1, 'fire_strike');
    const { state, events } = play(s, { type: 'skill', unit: 0, move: 'fire_strike', target: [2, 3] });
    expect(damageTo(events, 1)).toBe(Math.floor(full * 0.5));
    const counter = damageTo(events, 0, 'counter');
    expect(counter).toBeGreaterThan(0);
    expect(state.units[0].hp).toBe(state.units[0].maxHp - counter);

    const shot = board([mon('tiger', 'fire')], [[2, 5]], [mon('goat', 'metal')], [[2, 3]]);
    shot.units[1].stance = 'guard';
    const ev = play(shot, { type: 'skill', unit: 0, move: 'fire_tech', target: [2, 3] }).events;
    expect(damageTo(ev, 1)).toBe(Math.floor(tactics.hitDamage(shot, 0, 1, 'fire_tech') * 0.5));
    expect(damageTo(ev, 0)).toBe(0);

    const brk = play(s, { type: 'skill', unit: 0, move: 'fire_break', target: [2, 3] }).events;
    expect(damageTo(brk, 1, 'skill')).toBe(tactics.hitDamage(s, 0, 1, 'fire_break'));
    expect(damageTo(brk, 0)).toBe(0);
  });

  it('the first Guard each turn banks Energy, and it lasts until its next turn', () => {
    const s = board([mon('tiger', 'fire'), mon('dog', 'water')], [[0, 6], [5, 6]], [mon('goat', 'earth')], [[5, 0]]);
    s.energy = [1, 1];
    const g = play(s, { type: 'guard', unit: 0 }).state;
    expect(tactics.GUARD_ENERGY).toBe(2);
    expect(g.energy[0]).toBe(1 + tactics.GUARD_ENERGY);
    // a second Guard the same turn braces but banks nothing
    const g2 = play(g, { type: 'guard', unit: 1 }).state;
    expect(g2.energy[0]).toBe(1 + tactics.GUARD_ENERGY);
    expect(g.units[0].stance).toBe('guard');
    const theirs = play(g, { type: 'end' }).state;
    expect(theirs.units[0].stance).toBe('guard');
    expect(play(theirs, { type: 'end' }).state.units[0].stance).toBe(null);
  });

  it('allows one Ultimate per side per turn', () => {
    const s = board([mon('tiger', 'fire'), mon('dog', 'fire')], [[1, 4], [4, 4]], [mon('goat', 'earth'), mon('goat', 'earth')], [[1, 2], [4, 2]]);
    const one = play(s, { type: 'skill', unit: 0, move: 'fire_ult', target: [1, 3] }).state;
    expect(one.ultUsed).toBe(true);
    one.energy[0] = 6;
    expect(() => play(one, { type: 'skill', unit: 1, move: 'fire_ult', target: [4, 3] })).toThrow(/one Ultimate/);
    expect(tactics.legalActions(one, 0).some((a) => a.type === 'skill' && a.move === 'fire_ult')).toBe(false);
    expect(tactics.legalActions(one, 0).some((a) => a.type === 'skill' && a.move === 'fire_tech')).toBe(true);
    const next = play(play(one, { type: 'end' }).state, { type: 'end' }).state;
    expect(next.ultUsed).toBe(false);
  });

  it('previews exact outcomes without touching the state', () => {
    const s = board([mon('tiger', 'fire')], [[2, 4]], [mon('goat', 'metal')], [[2, 3]]);
    const before = JSON.stringify(s);
    const { hits } = tactics.previewSkill(s, 0, 'fire_break', [2, 3]);
    expect(JSON.stringify(s)).toBe(before);
    const real = play(s, { type: 'skill', unit: 0, move: 'fire_break', target: [2, 3] }).state;
    const goat = hits.find((h) => h.unit === 1)!;
    expect(goat.hp).toBe(real.units[1].hp);
    expect(goat.to).toEqual([2, 2]);
  });

  it('paints terrain that ticks at its owner turn end and fades after three', () => {
    const s = board(
      [mon('dog', 'water', ['fire_field']), mon('crane', 'fire'), mon('deer', 'wood', ['wood_field'])], [[2, 5], [1, 4], [5, 6]],
      [mon('goat', 'earth'), mon('goat', 'earth')], [[3, 3], [0, 0]],
    );
    expect(tactics.skillTargets(s, 0, 'fire_field')).toHaveLength(12);
    const r = play(s, { type: 'skill', unit: 0, move: 'fire_field', target: [2, 4] });
    expect(r.events.find((e) => e.k === 'terrain')).toMatchObject({ op: 'paint', element: 'fire', owner: 0 });
    expect(r.state.terrain.filter(Boolean)).toHaveLength(9);
    const t1 = play(r.state, { type: 'end' });
    const burn = (s2: State, id: number) => s2.units[id].maxHp - s2.units[id].hp;
    expect(burn(t1.state, 0)).toBe(Math.floor(t1.state.units[0].maxHp * 0.08));
    expect(burn(t1.state, 3)).toBe(Math.floor(t1.state.units[3].maxHp * 0.08));
    expect(burn(t1.state, 1)).toBe(0);
    expect(t1.state.terrain[4 * 6 + 2]?.turnsLeft).toBe(2);
    // the foe's turn end does not tick our terrain
    const t2 = play(t1.state, { type: 'end' });
    expect(burn(t2.state, 3)).toBe(burn(t1.state, 3));
    let x = t2.state;
    for (let i = 0; i < 4; i++) x = play(x, { type: 'end' }).state;
    expect(x.terrain.every((t) => t === null)).toBe(true);

    const w = board([mon('deer', 'wood', ['wood_field']), mon('dog', 'water')], [[2, 5], [2, 4]], [mon('goat', 'earth')], [[2, 3]]);
    w.units[1].hp -= 100;
    w.units[2].hp -= 100;
    const grown = play(play(w, { type: 'skill', unit: 0, move: 'wood_field', target: [2, 4] }).state, { type: 'end' }).state;
    expect(grown.units[1].hp).toBe(grown.units[1].maxHp - 100 + Math.floor(grown.units[1].maxHp * 0.08));
    expect(grown.units[2].hp).toBe(grown.units[2].maxHp - 100);
  });
});

describe('tactics turn flow', () => {
  it('gains two Energy a turn from each side\'s second turn, plus one for the Altar, capped at six', () => {
    let s = tactics.newTacticsMatch([[mon('eagle', 'wind')], [mon('turtle', 'earth')]], 3);
    expect([s.first, ...s.energy]).toEqual([0, 2, 4]);
    const seen: number[][] = [];
    for (let i = 0; i < 5; i++) {
      s = play(s, { type: 'end' }).state;
      seen.push([...s.energy]);
    }
    expect(seen).toEqual([[2, 4], [4, 4], [4, 6], [6, 6], [6, 6]]);
    // side 1 is to act; side 0 starts its next turn holding the Altar
    s.energy = [0, 0];
    s.units[0].x = 2;
    s.units[0].y = 3;
    s = play(s, { type: 'end' }).state;
    expect(s.altar[0]).toBe(1);
    expect(s.energy).toEqual([3, 0]);
  });

  it('ends the turn when every unit has acted, and rejects illegal actions', () => {
    const s = board([mon('tiger', 'fire'), mon('dog', 'water')], [[0, 6], [5, 6]], [mon('goat', 'earth')], [[5, 0]]);
    const before = JSON.stringify(s);
    const one = play(s, { type: 'guard', unit: 0 }).state;
    expect(JSON.stringify(s)).toBe(before);
    expect(one.toAct).toBe(0);
    expect(() => play(one, { type: 'move', unit: 0, to: [0, 5] })).toThrow();
    expect(() => play(one, { type: 'guard', unit: 2 })).toThrow();
    expect(() => play(one, { type: 'end' }, 1)).toThrow();
    expect(() => play(one, { type: 'skill', unit: 1, move: 'water_strike', target: [5, 0] })).toThrow();
    const two = play(one, { type: 'guard', unit: 1 });
    expect(two.state.toAct).toBe(1);
    expect(two.events.some((e) => e.k === 'turn' && e.side === 1)).toBe(true);
    expect(tactics.legalActions(two.state, 0)).toEqual([]);
  });

  it('wins by starting three turns in a row with more Xomu on the Altar, from turn 5', () => {
    const ends = (s: State, n: number) => {
      const streaks: number[] = [];
      let x = s;
      for (let i = 0; i < n && x.winner === null; i++) {
        x = play(x, { type: 'end' }).state;
        streaks.push(x.altar[0]);
      }
      return { x, streaks };
    };
    // a hold scores when the foe's turn ends, so it must survive that turn
    const { x, streaks } = ends(board([mon('tiger', 'fire')], [[2, 3]], [mon('goat', 'earth')], [[5, 0]]), 10);
    expect(streaks).toEqual([0, 0, 0, 0, 0, 1, 1, 2, 2, 3]);
    expect([x.winner, x.reason]).toEqual([0, 'altar']);

    // the Altar is eight tiles and a tie holds nothing
    expect(tactics.ALTAR).toHaveLength(8);
    const tie = ends(board([mon('tiger', 'fire')], [[2, 3]], [mon('goat', 'earth')], [[4, 3]]), 10).x;
    expect([tie.altar, tie.winner]).toEqual([[0, 0], null]);
    // two on the ring beat one on the centre
    const two = ends(board([mon('tiger', 'fire'), mon('fox', 'fire')], [[2, 2], [3, 4]], [mon('goat', 'earth')], [[3, 3]]), 6).x;
    expect(two.altar[0]).toBe(1);
    expect(tactics.altarCount(two)).toEqual([2, 1]);
  });

  it('wins by KO and on forfeit', () => {
    const s = board([mon('tiger', 'fire')], [[2, 4]], [mon('goat', 'metal'), mon('goat', 'metal')], [[2, 3], [5, 0]]);
    s.units[1].hp = 1;
    s.units[2].fainted = true;
    s.units[2].hp = 0;
    const { state, events } = play(s, { type: 'skill', unit: 0, move: 'fire_strike', target: [2, 3] });
    expect([state.winner, state.reason]).toEqual([0, 'ko']);
    expect(events.map((e) => e.k)).toEqual(expect.arrayContaining(['faint', 'win']));
    expect(() => play(state, { type: 'end' })).toThrow();
    const f = tactics.applyAction(s, 1, { type: 'forfeit' }).state;
    expect([f.winner, f.reason]).toEqual([0, 'forfeit']);
  });

  it('decides on total HP% after 30 turns', () => {
    const start = board([mon('tiger', 'fire')], [[0, 6]], [mon('goat', 'earth')], [[5, 0]]);
    const run = (s: State) => {
      let x = s;
      for (let i = 0; i < 29; i++) x = play(x, { type: 'end' }).state;
      expect(x.winner).toBe(null);
      return play(x, { type: 'end' }).state;
    };
    const tie = run(start);
    expect([tie.winner, tie.reason, tie.turn]).toEqual([2, 'time', 31]);
    const hurt = tactics.cloneTactics(start);
    hurt.units[0].hp -= 1;
    expect(run(hurt).winner).toBe(1);
  });
});

describe('tactics bots and replay', () => {
  const species = (cls: number, el: number) => deriveChainSpecies({ id: `s${cls}-${el}`, name: ARCHETYPES[cls].name, symbol: 'X', class: cls, elements: [el] });
  const team = (seed: number): Xomu[] => [0, 1, 2, 3].map((i) => hatch(species((seed * 7 + i * 5) % 20, (seed * 3 + i) % ELEMENTS.length), 0, seed * 10 + i));

  function match(seed: number, levels: [0 | 1 | 2, 0 | 1 | 2]) {
    const teams: [Xomu[], Xomu[]] = [team(seed), team(seed + 100)];
    const bots = [tactics.tacticsBot(levels[0], seed), tactics.tacticsBot(levels[1], seed + 1)];
    let s = tactics.newTacticsMatch(teams, seed);
    const log: tactics.TacticsLogEntry[] = [];
    for (let n = 0; s.winner === null && n < 1000; n++) {
      const side = s.toAct;
      const action = bots[side].choose(s, side);
      log.push({ side, action });
      s = tactics.applyAction(s, side, action).state;
    }
    return { s, log, teams };
  }

  it('replays a bot match to the identical final state', () => {
    const { s, log, teams } = match(7, [1, 2]);
    expect(s.winner).not.toBe(null);
    expect(JSON.parse(JSON.stringify(s))).toEqual(s);
    expect(tactics.replayTactics(teams, 7, JSON.parse(JSON.stringify(log)))).toEqual(s);
  });

  it('level 2 beats random in most of 20 games', () => {
    let wins = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const smart = seed % 2;
      const { s } = match(seed, smart === 0 ? [2, 0] : [0, 2]);
      if (s.winner === smart) wins++;
    }
    expect(wins).toBeGreaterThanOrEqual(15);
  }, 60_000);

  it('only offers actions to the side to act and never forfeits for a bot', () => {
    const s = tactics.newTacticsMatch([team(1), team(2)], 5);
    expect(tactics.legalActions(s, s.toAct === 0 ? 1 : 0)).toEqual([]);
    expect(tactics.legalActions(s, s.toAct).length).toBeGreaterThan(2);
    const a = tactics.tacticsBot(2).choose(s, s.toAct);
    expect(a.type).not.toBe('forfeit');
    expect(() => tactics.applyAction(s, s.toAct, a)).not.toThrow();
  });
});

describe('stances keep their Quick Battle promise', () => {
  it('Counter dodges a melee Strike and sends 80% of it back', () => {
    const s = board([mon('tiger', 'fire')], [[2, 4]], [mon('fox', 'earth', ['sig_fox'])], [[2, 3]]);
    const full = tactics.hitDamage(s, 0, 1, 'fire_strike');
    s.units[1].stance = 'counter';
    const r = play(s, { type: 'skill', unit: 0, move: 'fire_strike', target: [2, 3] });
    expect(damageTo(r.events, 1)).toBe(0);
    expect(r.state.units[1].mark).toBeNull();
    expect(damageTo(r.events, 0, 'counter')).toBe(Math.floor(full * tactics.COUNTER_REFLECT));
  });

  it('Absorb turns a super-effective hit into healing and halves the rest', () => {
    const s = board([mon('tiger', 'water'), mon('dog', 'earth')], [[2, 4], [1, 3]], [mon('toad', 'fire', ['sig_toad'])], [[2, 3]]);
    s.units[2].hp = Math.floor(s.units[2].maxHp / 2);
    s.units[2].stance = 'absorb';
    const r = play(s, { type: 'skill', unit: 0, move: 'water_strike', target: [2, 3] });
    expect(damageTo(r.events, 2)).toBe(0);
    expect(r.state.units[2].hp).toBeGreaterThan(s.units[2].hp);
    const plain = tactics.hitDamage(s, 1, 2, 'earth_strike');
    const r2 = play(s, { type: 'skill', unit: 1, move: 'earth_strike', target: [2, 3] });
    expect(damageTo(r2.events, 2, 'skill')).toBe(Math.floor(plain * tactics.GUARD_CUT));
  });
});

describe('type chart', () => {
  it('every element beats two and falls to two (Light and Dark face only each other), and no two share both targets', async () => {
    const { STRONG } = await import('../src');
    for (const e of ELEMENTS) {
      const n = e === 'light' || e === 'dark' ? 1 : 2;
      expect(STRONG[e].length, e).toBe(n);
      expect(ELEMENTS.filter((a) => STRONG[a].includes(e)).length, e).toBe(n);
      if (n === 2) for (const d of STRONG[e]) expect(STRONG[d].includes(e), `${e}/${d}`).toBe(false);
    }
    const sets = ELEMENTS.map((e) => [...STRONG[e]].sort().join());
    expect(new Set(sets).size).toBe(sets.length);
  });
});

describe('element reactions', () => {
  it('an elemental hit marks the target, and the mark boosts the next reacting hit', () => {
    const s = board([mon('tiger', 'fire'), mon('dog', 'water')], [[2, 4], [1, 3]], [mon('goat', 'earth')], [[2, 3]]);
    const plain = tactics.hitDamage(s, 1, 2, 'water_strike');
    const r = play(s, { type: 'skill', unit: 0, move: 'fire_strike', target: [2, 3] });
    expect(r.state.units[2].mark).toBe('fire');
    expect(r.state.units[2].markTurns).toBe(tactics.MARK_TURNS);
    expect(r.events.some((e) => e.k === 'mark' && e.unit === 2 && e.element === 'fire')).toBe(true);
    // the forecast already counts the reaction
    expect(tactics.hitDamage(r.state, 1, 2, 'water_strike')).toBeGreaterThan(plain * 1.4);
    // a neutral hit leaves no mark
    const n = play(board([mon('tiger', 'fire', ['n_strike'])], [[2, 4]], [mon('goat', 'earth')], [[2, 3]]), { type: 'skill', unit: 0, move: 'n_strike', target: [2, 3] });
    expect(n.state.units[1].mark).toBeNull();
  });

  it('Vaporize multiplies the hit and clears the mark', () => {
    const s = board([mon('tiger', 'water')], [[2, 4]], [mon('goat', 'earth')], [[2, 3]]);
    const t = s.units[1];
    const plain = tactics.hitDamage(s, 0, 1, 'water_strike');
    t.mark = 'fire';
    t.markTurns = 3;
    const r = play(s, { type: 'skill', unit: 0, move: 'water_strike', target: [2, 3] });
    const re = r.events.find((e) => e.k === 'reaction');
    expect(re && re.k === 'reaction' && re.reaction).toBe('vaporize');
    expect(damageTo(r.events, 1, 'skill')).toBeGreaterThan(plain * 1.4);
    // the reaction used the mark up and left none of its own
    expect(r.state.units[1].mark).toBeNull();
  });

  it('Electrocharge arcs to the foes beside the target, Swirl spreads the element', () => {
    const foes = [mon('goat', 'earth'), mon('dog', 'earth'), mon('deer', 'earth')];
    let s = board([mon('tiger', 'thunder')], [[2, 4]], foes, [[2, 3], [1, 3], [3, 3]]);
    s.units[1].mark = 'water';
    s.units[1].markTurns = 3;
    let r = play(s, { type: 'skill', unit: 0, move: 'thunder_strike', target: [2, 3] });
    expect(damageTo(r.events, 2, 'reaction')).toBeGreaterThan(0);
    expect(damageTo(r.events, 3, 'reaction')).toBeGreaterThan(0);
    s = board([mon('tiger', 'wind')], [[2, 4]], foes, [[2, 3], [1, 3], [3, 3]]);
    s.units[1].mark = 'fire';
    s.units[1].markTurns = 3;
    r = play(s, { type: 'skill', unit: 0, move: 'wind_strike', target: [2, 3] });
    expect(r.state.units[2].mark).toBe('fire');
    expect(r.state.units[3].mark).toBe('fire');
    expect(damageTo(r.events, 2, 'reaction')).toBeGreaterThan(0);
  });

  it('a status carries its element: Soak then Ice freezes, and the Soak is spent', () => {
    const s = board([mon('tiger', 'ice')], [[2, 4]], [mon('goat', 'earth')], [[2, 3]]);
    s.units[1].status = 'soak';
    s.units[1].statusTurns = 3;
    const r = play(s, { type: 'skill', unit: 0, move: 'ice_strike', target: [2, 3] });
    const re = r.events.find((e) => e.k === 'reaction');
    expect(re && re.k === 'reaction' && re.reaction).toBe('freeze');
    expect(r.state.units[1].status).toBe('root');
    expect(r.state.units[1].statusTurns).toBe(1);
  });

  it('marks fade after the marker’s next turn', () => {
    let s = board([mon('tiger', 'fire')], [[2, 4]], [mon('goat', 'earth')], [[2, 0]]);
    s.units[1].mark = 'fire';
    s.units[1].markTurns = tactics.MARK_TURNS;
    for (let i = 0; i < tactics.MARK_TURNS - 1; i++) s = play(s, { type: 'end' }).state;
    expect(s.units[1].mark).toBe('fire');
    const r = play(s, { type: 'end' });
    expect(r.state.units[1].mark).toBeNull();
    expect(r.events.some((e) => e.k === 'mark' && e.element === null)).toBe(true);
  });

  it('the reaction table pairs both ways and leaves neutral and unrelated hits alone', () => {
    expect(tactics.reactionOf('fire', 'water')).toBe('vaporize');
    expect(tactics.reactionOf('water', 'fire')).toBe('vaporize');
    expect(tactics.reactionOf('ice', 'fire')).toBe('melt');
    expect(tactics.reactionOf('wind', 'thunder')).toBe('swirl');
    expect(tactics.reactionOf('crystal', 'ice')).toBe('crystallize');
    expect(tactics.reactionOf('wind', 'wood')).toBeNull();
    expect(tactics.reactionOf('neutral', 'fire')).toBeNull();
    expect(tactics.reactionOf('fire', 'fire')).toBeNull();
    expect(tactics.reactionOf('fire', null)).toBeNull();
  });

  it('every element sets off at least one reaction', () => {
    for (const e of ELEMENTS) {
      const any = ELEMENTS.some((o) => tactics.reactionOf(e, o) || tactics.reactionOf(o, e));
      expect(any, e).toBe(true);
    }
  });

  it('Conduct, Blight and Shatter only fire one way, so their statuses cannot chain', () => {
    expect(tactics.reactionOf('thunder', 'metal')).toBe('conduct');
    expect(tactics.reactionOf('metal', 'thunder')).toBeNull();
    expect(tactics.reactionOf('poison', 'wood')).toBe('blight');
    expect(tactics.reactionOf('wood', 'poison')).toBeNull();
    expect(tactics.reactionOf('sound', 'crystal')).toBe('shatter');
    expect(tactics.reactionOf('metal', 'ice')).toBe('shatter');
    expect(tactics.reactionOf('ice', 'sound')).toBeNull();
    expect(tactics.reactionOf('dark', 'spirit')).toBe('haunt');
    expect(tactics.reactionOf('spirit', 'dark')).toBe('haunt');
  });

  it('Conduct shocks, Blight poisons, Haunt steals Energy', () => {
    let s = board([mon('tiger', 'thunder')], [[2, 4]], [mon('goat', 'earth')], [[2, 3]]);
    s.units[1].mark = 'metal';
    s.units[1].markTurns = 3;
    let r = play(s, { type: 'skill', unit: 0, move: 'thunder_strike', target: [2, 3] });
    expect(r.state.units[1].status).toBe('shock');
    s = board([mon('tiger', 'poison')], [[2, 4]], [mon('goat', 'earth')], [[2, 3]]);
    s.units[1].status = 'root';
    s.units[1].statusTurns = 3;
    r = play(s, { type: 'skill', unit: 0, move: 'poison_strike', target: [2, 3] });
    expect(r.events.some((e) => e.k === 'reaction' && e.reaction === 'blight')).toBe(true);
    expect(r.state.units[1].status).toBe('poison');
    s = board([mon('tiger', 'spirit')], [[2, 4]], [mon('goat', 'earth')], [[2, 3]]);
    s.units[1].mark = 'dark';
    s.units[1].markTurns = 3;
    const foe = s.energy[1];
    const mine = s.energy[0];
    r = play(s, { type: 'skill', unit: 0, move: 'spirit_strike', target: [2, 3] });
    expect(r.state.energy[1]).toBe(foe - 1);
    expect(r.state.energy[0]).toBe(Math.min(tactics.MAX_ENERGY, mine + 1 + 1));
  });
});

describe('daily puzzles', () => {
  it('every puzzle has a winning line that needs both Xomu', async () => {
    const { puzzles } = await import('../src');
    const { PUZZLES } = await import('../src/puzzles.data');
    expect(PUZZLES.length).toBeGreaterThanOrEqual(30);
    for (const p of PUZZLES) {
      const s = puzzles.puzzleState(p);
      expect(s.toAct).toBe(0);
      const end = puzzles.playLine(s, p.solution);
      expect(end && puzzles.puzzleSolved(end), `puzzle ${p.id}`).toBe(true);
      // the first Xomu's half of the line is never enough on its own
      const firstSkill = p.solution.findIndex((a) => a.type === 'skill');
      const half = puzzles.playLine(s, p.solution.slice(0, firstSkill + 1));
      expect(half && puzzles.puzzleSolved(half)).toBe(false);
    }
  });

  it('the warm-up is won by its reaction and lost without it', async () => {
    const { puzzles } = await import('../src');
    const w = puzzles.WARMUP;
    const won = puzzles.playLine(puzzles.puzzleState(w), w.solution);
    expect(won && puzzles.puzzleSolved(won)).toBe(true);
    const plain = { ...w, foes: w.foes.map((f) => ({ ...f, mark: undefined })) };
    const short = puzzles.playLine(puzzles.puzzleState(plain), w.solution);
    expect(short && puzzles.puzzleSolved(short)).toBe(false);
  });

  it('one puzzle a day, the same for everyone, rotating through the pool', async () => {
    const { puzzles } = await import('../src');
    const { PUZZLES } = await import('../src/puzzles.data');
    const day = puzzles.PUZZLE_EPOCH + 3 * 86_400_000;
    expect(puzzles.puzzleOf(PUZZLES, day).id).toBe(3);
    expect(puzzles.puzzleOf(PUZZLES, day + 3_600_000)).toBe(puzzles.puzzleOf(PUZZLES, day));
    expect(puzzles.puzzleOf(PUZZLES, puzzles.PUZZLE_EPOCH + PUZZLES.length * 86_400_000).id).toBe(0);
  });
});
