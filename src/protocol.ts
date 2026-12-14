import type { Action, BattleEvent, BattleState } from './battle';
import type { SquadAction, SquadEvent, SquadLog, SquadState } from './battle2';
import type { Element } from './elements';
import type { VisualGenes } from './genome';
import type { MatchLog } from './replay';
import type { ArchetypeId, Rarity, Xomu } from './species';
import type { SideId as TacticsSide, TacticsAction, TacticsEvent, TacticsState, WinReason as TacticsWin } from './tactics';

// wire contract between the web client and the room server

export interface TeamPick {
  speciesId: string;
  seed: number;
  moves: string[];
  nickname?: string;
  /// a Living Coin creature account; the server rebuilds it from chain data
  creature?: string;
  /// 2 for a practice Xomu hatched with the second generation of traits
  gen?: 2;
}

// what the foe sees before the match: looks, never genes or moves
export interface PreviewMon {
  name: string;
  speciesId: string;
  elements: Element[];
  archetype: ArchetypeId;
  rarity: Rarity;
  market: number;
  visual?: VisualGenes;
  shiny?: boolean;
  stage?: 1 | 2 | 3;
}

// Open and Standard take every Xomu with full or normalized stats; Season only coins in rotation
export type Ladder = 'open' | 'standard' | 'season';

export interface RatingView {
  rating: number;
  rd: number;
  games: number;
  wins: number;
  losses: number;
  draws: number;
}

/// what an Open Challenge asks of whoever accepts it
export interface ChallengeTerms {
  ladder: Ladder;
  /// the acceptor's rating on that ladder within this many points of the host's; null for anyone
  range: number | null;
  /// a Living Coin the host holds: shown on the card, and with `holders` only its holders may accept
  coin: string | null;
  holders: boolean;
}

export interface ChallengeCoin {
  id: string;
  name: string;
  symbol: string;
  logo?: string;
}

/// an Open Challenge as the lobby list shows it
export interface ChallengeView extends ChallengeTerms {
  id: string;
  host: { name: string; rating: number };
  lead: PreviewMon;
  coinInfo: ChallengeCoin | null;
  createdAt: number;
  expiresAt: number;
  /// for the viewer: why they cannot accept; `friendlyOnly` means they may accept unrated
  blocked?: string;
  friendlyOnly?: boolean;
  mine?: boolean;
}

/// the host's own challenge; `accepted` once someone took it and the host has to join
export interface MyChallenge {
  challenge: ChallengeView | null;
  accepted?: { name: string; rating: number; friendly: boolean; deadline: number };
  /// why it closed, when it just did
  reason?: 'expired' | 'cancelled' | 'timeout' | 'left' | 'played';
}

export type RematchState = 'waiting' | 'offered' | 'ready' | 'gone';

/// Coin Squad quick calls to the teammate, in place of chat
export const PINGS = ['focus_left', 'focus_right', 'guard_me', 'swapping'] as const;
export type Ping = (typeof PINGS)[number];

/// quick reactions in a live match, in place of chat: a fixed set, so there is nothing to moderate
export const EMOTES = ['gg', 'nice', 'oops', 'wow', 'thanks', 'hmm'] as const;
export type Emote = (typeof EMOTES)[number];
export const EMOTE_TEXT: Record<Emote, string> = { gg: 'GG', nice: 'Nice!', oops: 'Oops', wow: 'Wow', thanks: 'Thanks', hmm: 'Hmm...' };
export const isEmote = (v: unknown): v is Emote => typeof v === 'string' && (EMOTES as readonly string[]).includes(v);

/// a live board match anyone may watch, as the watch list shows it
export interface LiveTactics {
  id: string;
  names: [string, string];
  ratings: [number | null, number | null];
  /// each side's lead Xomu, for the card
  leads: [Xomu | null, Xomu | null];
  turn: number;
  startedAt: number;
  watchers: number;
}

/// the coin a player squads for: their lead Xomu's species
export interface SquadCoin {
  id: string;
  name: string;
  symbol: string;
}

/// one seat of a 2v2 as everyone sees it at the preview
export interface SquadPlayer {
  name: string;
  rating: number;
  bot: boolean;
  coin: SquadCoin;
  team: PreviewMon[];
}

/// the viewer's side between turns: which seats have locked in, the teammate's pick, who left
export interface SquadMates {
  ready: [boolean, boolean];
  choice: [SquadAction | null, SquadAction | null];
  left: [boolean, boolean, boolean, boolean];
}

export type ClientMsg =
  | { type: 'hello'; name: string; token?: string }
  /// `room`: a friend code, unrated; `challenge`: accept an Open Challenge, `friendly` for unrated
  | { type: 'queue'; team: TeamPick[]; ladder?: Ladder; room?: string; challenge?: string; friendly?: boolean }
  /// follow the Open Challenge list and your own challenge on this socket
  | { type: 'challenge_watch' }
  | { type: 'challenge_open'; team: TeamPick[]; terms: ChallengeTerms }
  | { type: 'challenge_cancel' }
  /// ask for (or agree to) a rematch of a challenge match that just ended
  | { type: 'rematch'; matchId: string }
  | { type: 'cancel' }
  | { type: 'ready'; lead: number; clientSeed: string }
  | { type: 'action'; turn: number; action: Action }
  | { type: 'replace'; to: number }
  | { type: 'resume'; matchId: string; token: string }
  | { type: 'forfeit' }
  /// Coin Squad 2v2 with the first 2 Xomu; `party` is a friend's code, `rematch` the last match
  | { type: 'squad_queue'; team: TeamPick[]; party?: string; rematch?: string }
  | { type: 'squad_cancel' }
  | { type: 'squad_ready'; lead: number; clientSeed: string }
  | { type: 'squad_action'; turn: number; action: SquadAction }
  | { type: 'squad_ping'; ping: Ping }
  /// leave the match: your Xomu stand and Guard, your teammate plays on
  | { type: 'squad_forfeit' }
  | { type: 'squad_resume'; matchId: string; token: string }
  /// Xomu Tactics online with 4 Xomu: `room` is a friend's code (unrated), `ranked` for the ladder
  | { type: 'tactics_queue'; team: TeamPick[]; room?: string; ranked?: boolean }
  | { type: 'tactics_cancel' }
  /// `seq` is the number of actions the sender has seen; a stale one is refused with the true board
  | { type: 'tactics_action'; seq: number; action: TacticsAction }
  | { type: 'tactics_forfeit' }
  | { type: 'tactics_resume'; matchId: string; token: string }
  | { type: 'tactics_emote'; emote: Emote }
  /// follow a live ranked board match without a seat
  | { type: 'tactics_watch'; matchId: string }
  | { type: 'tactics_unwatch' }
  | { type: 'emote'; emote: Emote };

export type Awaiting = 'action' | 'replace' | 'wait' | 'none';
export type EndReason = 'ko' | 'turns' | 'forfeit' | 'disconnect';

export type ServerMsg =
  | { type: 'welcome'; playerId: string; token: string; name: string; wallet: string | null; ratings: Record<Ladder, RatingView> }
  | { type: 'queued'; ladder: Ladder }
  | {
      type: 'matched';
      matchId: string;
      token: string;
      side: 0 | 1;
      ladder: Ladder;
      opponent: { name: string; rating: number; team: PreviewMon[] };
      commitment: string;
      deadline: number;
    }
  | { type: 'start'; order: [number[], number[]] }
  | { type: 'state'; turn: number; view: BattleState; events: BattleEvent[]; awaiting: Awaiting; deadline: number | null }
  | {
      type: 'end';
      winner: 0 | 1 | 2;
      reason: EndReason;
      serverSeed: string;
      clientSeeds: [string, string];
      seed: number;
      log: MatchLog;
    }
  | { type: 'rating'; ladder: Ladder; before: RatingView; after: RatingView }
  /// the Open Challenge list, sent whole on every change; `now` lets clients show waiting time
  | { type: 'challenges'; rows: ChallengeView[]; now: number }
  | ({ type: 'challenge_mine' } & MyChallenge)
  /// to the acceptor: waiting for the host to join before `deadline`
  | { type: 'challenge_waiting'; id: string; host: string; deadline: number }
  /// `ready` carries the private challenge both players join for the rematch
  | { type: 'rematch'; matchId: string; state: RematchState; from?: string; challenge?: string }
  /// in the squad queue: `waiting` is a party missing a friend; bots fill seats at `botAt`
  | { type: 'squad_queued'; party: string | null; mates: { name: string; coin: SquadCoin }[]; coin: SquadCoin; waiting: boolean; botAt: number | null; botMs: number }
  | {
      type: 'squad_matched';
      matchId: string;
      token: string;
      /// your seat: side * 2 + slot
      seat: number;
      players: [SquadPlayer, SquadPlayer, SquadPlayer, SquadPlayer];
      /// false with a bot, a player still learning the basics, or the same player twice
      rated: boolean;
      commitment: string;
      deadline: number;
    }
  /// each seat's team order, lead first
  | { type: 'squad_start'; order: number[][] }
  | { type: 'squad_state'; turn: number; view: SquadState; events: SquadEvent[]; awaiting: Awaiting; deadline: number | null; mates: SquadMates }
  | { type: 'squad_ping'; seat: number; ping: Ping }
  | { type: 'squad_end'; winner: 0 | 1 | 2; reason: EndReason; serverSeed: string; clientSeeds: string[]; seed: number; log: SquadLog }
  | { type: 'squad_rating'; before: RatingView; after: RatingView }
  | { type: 'tactics_queued'; room: string | null; ranked: boolean }
  /// the board is full information, so both players get both teams and the whole state
  | {
      type: 'tactics_start';
      matchId: string;
      /// resumes the seat after a dropped connection
      token: string;
      side: TacticsSide;
      ranked: boolean;
      names: [string, string];
      ratings: [number | null, number | null];
      teams: [Xomu[], Xomu[]];
      state: TacticsState;
      seq: number;
      deadline: number | null;
    }
  /// one accepted action (`by` null when the clock ended a turn) and the board after it
  | { type: 'tactics_state'; seq: number; by: TacticsSide | null; action: TacticsAction | null; state: TacticsState; events: TacticsEvent[]; deadline: number | null }
  | { type: 'tactics_reject'; message: string; seq: number; state: TacticsState }
  | { type: 'tactics_end'; matchId: string; winner: 0 | 1 | 2; reason: TacticsWin | 'disconnect' | 'timeout' }
  | { type: 'tactics_rating'; before: RatingView; after: RatingView }
  | { type: 'tactics_emote'; side: TacticsSide; emote: Emote }
  /// what a watcher gets on joining: the match as it stands, then every tactics_state, emote and end
  | {
      type: 'tactics_watching';
      matchId: string;
      names: [string, string];
      ratings: [number | null, number | null];
      teams: [Xomu[], Xomu[]];
      state: TacticsState;
      seq: number;
      deadline: number | null;
      watchers: number;
    }
  | { type: 'emote'; side: 0 | 1; emote: Emote }
  | { type: 'error'; message: string };
