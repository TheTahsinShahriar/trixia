// Shared contract for every turn-based game in Trixia.
// A game is a pure, deterministic reducer, so online play only needs to sync moves.

export type Outcome = { winner: number | null; draw?: boolean } | null;

export interface TurnGame<S, M> {
  id: string;
  minPlayers: number;
  maxPlayers: number;
  /** `seed` is the same for every client in a room match, so shuffles replay identically. */
  init(players: number, seed: number): S;
  /** Seat index whose turn it is. */
  current(s: S): number;
  apply(s: S, m: M): S;
  outcome(s: S): Outcome;
  /** Pick a move for the computer. */
  ai(s: S): M;
  /** Optional: bump when the state shape changes, so matches saved by an older version are dropped instead of resumed. */
  version?: number;
  /** Optional: how long to wait before the computer moves (e.g. let an animation finish). */
  aiDelay?(s: S): number;
}

export interface BoardProps<S, M> {
  state: S;
  /** Seats the local user controls. */
  mySeats: number[];
  onMove: (m: M) => void;
  disabled: boolean;
  players: number;
  /** Display names per seat, when known. */
  names?: string[];
  /** Colour per seat, when players picked one. */
  colors?: string[];
  /** Shot games: report your aim as you line up (online rooms stream it to everyone watching). */
  onAim?: (aim: unknown) => void;
  /** Shot games: the aim of whoever is lining up a shot elsewhere, close to live; null when there's none. */
  peerAim?: unknown;
}
