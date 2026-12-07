// The moments of a finished match worth showing a viewer: a knockout in one hit, a run of
// knockouts by one Xomu, a comeback from behind, a win held on the last sliver of HP, an
// evolution mid-fight. A match is rebuilt from its MatchLog, so the moments are exact and cost
// nothing to keep: the result card, a share post and the replay's "jump to" marks read them.
import type { BattleEvent, BattleState } from './battle';
import { replay, type MatchLog } from './replay';

export type MomentKind = 'one_shot' | 'streak' | 'sweep' | 'comeback' | 'last_stand' | 'evolve' | 'big_hit';

export interface Moment {
  kind: MomentKind;
  turn: number;
  /// the side the moment belongs to: the hitter, the winner or the one that evolved
  side: 0 | 1;
  /// English, one line, names only: "Emberfang knocked out Tidewing in one hit"
  text: string;
  /// how much a viewer cares, higher first; used to pick the headline and the top three
  score: number;
}

export interface Highlights {
  winner: 0 | 1 | 2;
  turns: number;
  /// the best moments, best first, at most three and never two of the same kind
  moments: Moment[];
  /// the line a share post leads with
  headline: string;
}

const BASE: Record<MomentKind, number> = { comeback: 10, sweep: 8, one_shot: 6, last_stand: 6, streak: 5, evolve: 3, big_hit: 2 };
/// a winner whose last Xomu ends at or under this share of its HP held on
const LAST_STAND = 0.2;

/// the moments of a finished match, rebuilt from its log
export function highlights(log: MatchLog): Highlights {
  const s = replay(log, { log: true });
  return momentsOf(s, s.log ?? []);
}

/// the moments in a battle's event stream; `s` is the battle as it ended
export function momentsOf(s: BattleState, events: BattleEvent[]): Highlights {
  const winner = s.winner ?? 2;
  const found: Moment[] = [];
  const maxHp = new Map<string, number>();
  s.sides.forEach((side, i) => side.team.forEach((f) => maxHp.set(`${i}:${f.name}`, f.maxHp)));
  const alive: [number, number] = [s.sides[0].team.length, s.sides[1].team.length];
  // the Xomu whose move came last on each side, so a hit and a knockout can be credited
  const lastMover: [string | null, string | null] = [null, null];
  const streak: [{ who: string | null; n: number; victims: string[] }, { who: string | null; n: number; victims: string[] }] = [
    { who: null, n: 0, victims: [] },
    { who: null, n: 0, victims: [] },
  ];
  let biggest: { n: number; turn: number; side: 0 | 1; who: string; victim: string } | null = null;
  const worstGap = [0, 0];
  // the last single hit each Xomu took, to tell a one-hit knockout from a worn-down one
  const hitThisTurn = new Map<string, { n: number; turn: number }>();

  for (const e of events) {
    const foe = (1 - e.side) as 0 | 1;
    if (e.kind === 'move' && e.who) lastMover[e.side] = e.who;
    if (e.kind === 'damage' && e.text && e.n) {
      const who = lastMover[foe];
      const key = `${e.side}:${e.text}`;
      hitThisTurn.set(key, { n: e.n, turn: e.turn });
      if (who && (!biggest || e.n > biggest.n)) biggest = { n: e.n, turn: e.turn, side: foe, who, victim: e.text };
    }
    if (e.kind === 'faint' && e.text) {
      alive[e.side]--;
      for (const side of [0, 1] as const) worstGap[side] = Math.min(worstGap[side], alive[side] - alive[1 - side]);
      const who = lastMover[foe];
      const hit = hitThisTurn.get(`${e.side}:${e.text}`);
      const full = maxHp.get(`${e.side}:${e.text}`) ?? Infinity;
      if (who && hit && hit.turn === e.turn && hit.n >= full) {
        found.push({ kind: 'one_shot', turn: e.turn, side: foe, text: `${who} knocked out ${e.text} in one hit`, score: BASE.one_shot });
      }
      // the fallen side's run ends; the hitter's run grows
      streak[e.side] = { who: null, n: 0, victims: [] };
      const run = streak[foe];
      if (who && run.who === who) (run.n++, run.victims.push(e.text));
      else streak[foe] = { who, n: who ? 1 : 0, victims: who ? [e.text] : [] };
      const now = streak[foe];
      if (now.who && now.n >= 2) {
        const sweep = now.n >= s.sides[e.side].team.length;
        found.push({
          kind: sweep ? 'sweep' : 'streak',
          turn: e.turn,
          side: foe,
          text: sweep ? `${now.who} swept the whole team alone` : `${now.who} knocked out ${now.n} in a row`,
          score: BASE[sweep ? 'sweep' : 'streak'] + now.n,
        });
      }
    }
    if (e.kind === 'evolve' && e.text) found.push({ kind: 'evolve', turn: e.turn, side: e.side, text: `${e.text} evolved mid-battle`, score: BASE.evolve });
  }

  if (winner !== 2) {
    const gap = -worstGap[winner];
    if (gap >= 2) {
      const left = s.sides[winner].team.length - gap;
      found.push({ kind: 'comeback', turn: s.turn, side: winner, text: `Came back from ${Math.max(left, 1)} against ${s.sides[winner].team.length}`, score: BASE.comeback + gap });
    }
    const last = s.sides[winner].team.filter((f) => f.hp > 0);
    if (last.length === 1 && last[0].hp <= last[0].maxHp * LAST_STAND) {
      found.push({ kind: 'last_stand', turn: s.turn, side: winner, text: `${last[0].name} won it on ${last[0].hp} HP`, score: BASE.last_stand });
    }
  }
  if (biggest) found.push({ kind: 'big_hit', turn: biggest.turn, side: biggest.side, text: `${biggest.who} hit ${biggest.victim} for ${biggest.n}`, score: BASE.big_hit });

  // one of each kind, the best one, then the top three
  const best = new Map<MomentKind, Moment>();
  for (const m of found) {
    const had = best.get(m.kind);
    if (!had || m.score > had.score) best.set(m.kind, m);
  }
  // a sweep already tells the run of knockouts that led to it
  if (best.has('sweep')) best.delete('streak');
  const moments = [...best.values()].sort((a, b) => b.score - a.score || a.turn - b.turn).slice(0, 3);
  const turns = Math.max(1, s.turn - (winner === 2 ? 0 : 1));
  const headline = moments[0]?.text ?? (winner === 2 ? `A draw after ${turns} turns` : `Won in ${turns} turns`);
  return { winner, turns, moments, headline };
}
