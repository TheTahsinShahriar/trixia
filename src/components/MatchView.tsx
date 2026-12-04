"use client";
import { useEffect, useRef, useState } from "react";
import type { AnyGame } from "@/games/versus";
import type { Outcome } from "@/lib/types";
import { reward } from "@/lib/profile";
import { play, type Sound } from "@/lib/sound";
import { Icon } from "./Icon";
import { pickedName } from "@/games/withColors";

const SEAT_NAMES: Record<string, string[]> = {
  chess: ["White", "Black"],
  ludo: ["Red", "Green", "Yellow", "Blue"],
  carrom: ["White", "Black"],
  "tic-tac-toe": ["X", "O"],
  "connect-four": ["Yellow", "Red"],
  checkers: ["Light", "Dark"],
  draughts: ["Light", "Dark"],
  "snakes-ladders": ["Red", "Green", "Yellow", "Blue"],
  reversi: ["Black", "White"],
  gomoku: ["Black", "White"],
  morris: ["White", "Black"],
  mancala: ["South", "North"],
  "dots-boxes": ["Blue", "Red", "Green", "Yellow"],
};

export function seatLabel(gameId: string, seat: number, state?: { seats?: number[]; colors?: number[] }) {
  const picked = pickedName(state, seat);
  if (picked) return picked;
  const names = SEAT_NAMES[gameId] ?? [];
  // Ludo and Snakes & Ladders name seats after the colour each player picked.
  const idx = gameId === "ludo" && state?.seats ? state.seats[seat] : gameId === "snakes-ladders" && state?.colors ? state.colors[seat] : seat;
  return names[idx] ?? `Player ${seat + 1}`;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
const count = (xs: unknown[]) => xs.filter(Boolean).length;
/** Which sound a state change should make, judged by comparing the two states. */
function moveSound(id: string, prev: any, next: any): Sound | null {
  switch (id) {
    case "chess": {
      const pieces = (fen: string) => fen.split(" ")[0].replace(/[^a-zA-Z]/g, "").length;
      return pieces(next.fen) < pieces(prev.fen) ? "capture" : "place";
    }
    case "checkers": case "draughts": return count(next.b) < count(prev.b) ? "capture" : "place";
    case "ludo": {
      if (next.picking !== prev.picking) return "select";
      const home = (s: any) => s.tokens.flat().filter((p: number) => p === -1).length;
      return home(next) > home(prev) ? "capture" : "place";
    }
    case "carrom": case "mini-golf": case "stones": case "bowling": case "darts": case "archery": return "strike";
    case "sea-battle": {
      if (next.last == null || next.last === prev.last) return "select";
      const shooter = 1 - next.turn, fleet = next.fleets[1 - shooter];
      return fleet?.some((sh: number[]) => sh.includes(next.last)) ? "capture" : "slide";
    }
    case "flip": return next.side !== prev.side ? "capture" : next.discard?.length > (prev.discard?.length ?? 0) ? "place" : "slide";
    case "crazy-eights": case "hearts": case "spades": case "gin-rummy": case "word-tiles": case "border-flags": case "cribbage": case "hex": case "wall-race": return "place";
    case "backgammon": return next.dice?.length > (prev.dice?.length ?? 0) ? "dice" : next.bar?.[0] + next.bar?.[1] > prev.bar?.[0] + prev.bar?.[1] ? "capture" : "place";
    case "go-fish": return next.hands[prev.turn]?.length > prev.hands[prev.turn]?.length ? "place" : "slide";
    case "snakes-ladders": return !next.last ? "select" : next.last.to < next.last.land ? "capture" : "place";
    case "last-card": return next.discard?.length > (prev.discard?.length ?? 0) ? "place" : "slide";
    default: return "place";
  }
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export function MatchView({
  g, state, mySeats, onMove, players, names, busy, onRematch, rematchHint, onUndo, onAim, peerAim,
}: {
  g: AnyGame; state: unknown; mySeats: number[]; onMove: (m: unknown) => void; players: number;
  names?: string[]; busy?: boolean; onRematch?: () => void; rematchHint?: string; onUndo?: () => void;
  onAim?: (aim: unknown) => void; peerAim?: unknown;
}) {
  const outcome: Outcome = g.game.outcome(state);
  const turn = g.game.current(state);
  const myTurn = !outcome && mySeats.includes(turn) && !busy;
  // Freestyle carrom has no sides, so players go by name alone.
  const sideless = g.game.id === "carrom" && (state as { mode?: string }).mode === "freestyle";
  const label = (s: number) => names?.[s] ? (sideless ? names[s] : `${names[s]} (${seatLabel(g.game.id, s, state as never)})`) : sideless ? `Player ${s + 1}` : seatLabel(g.game.id, s, state as never);
  const solo = mySeats.length === 1;
  const won = !!outcome && !outcome.draw && solo && outcome.winner === mySeats[0];
  const [earned, setEarned] = useState<number | null>(null);
  const [peek, setPeek] = useState(false);
  const rewarded = useRef(false);
  const prevState = useRef(state);

  // Sound for every state change, whoever made the move (you, the computer or an online friend).
  useEffect(() => {
    const prev = prevState.current;
    prevState.current = state;
    if (prev === state) return;
    const s = moveSound(g.game.id, prev, state);
    if (s) play(s);
    if (g.game.id === "carrom") {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const pocketed = (x: any) => x.coins.filter((c: { in: boolean }) => c.in).length;
      if (pocketed(state) > pocketed(prev)) setTimeout(() => play("pocket"), 700);
    }
  }, [state, g.game.id]);

  useEffect(() => {
    if (!outcome) { rewarded.current = false; return; }
    if (rewarded.current) return;
    rewarded.current = true;
    // XP only counts when exactly one side is the local player (vs AI or online).
    if (solo) { const xp = won ? 25 : 5; reward(won, xp); queueMicrotask(() => setEarned(xp)); }
    setTimeout(() => play(won || !solo || outcome.draw ? "win" : "lose", 0.5), 350);
  }, [outcome, solo, won]);

  let status: string;
  if (outcome) status = outcome.draw ? "Draw" : solo ? (won ? "You won" : `${label(outcome.winner!)} won`) : `${label(outcome.winner!)} won`;
  else if (myTurn) status = solo ? "Your turn" : `${label(turn)} to move`;
  else status = mySeats.length === 0 ? `${label(turn)} to move` : `Waiting for ${label(turn)}…`;

  const title = !outcome ? "" : outcome.draw ? "It's a draw" : solo ? (won ? "You won!" : "You lost") : `${label(outcome.winner!)} wins`;

  return (
    <div className="flex flex-col land-row items-center gap-5 [@container(max-height:500px)]:gap-3">
      <div className="flex land-col items-center gap-2 shrink-0">
        <div aria-live="polite" className={`h-8 px-3 rounded-full border text-sm flex items-center gap-2 ${outcome ? "border-emerald-500/30 text-emerald-300" : myTurn ? "border-blue-500/40 text-fg" : "border-line text-muted"}`}>
          <span className={`w-1.5 h-1.5 rounded-full ${outcome ? "bg-emerald-400" : myTurn ? "bg-blue-500 animate-pulse" : "bg-faint"}`} />{status}
        </div>
        {onUndo && !outcome && (
          <button onClick={onUndo} title="Undo your last move" className="h-8 px-2.5 rounded-full border border-line text-sm text-muted hover:text-fg hover:bg-white/5 flex items-center gap-1">
            <Icon name="undo" size={16} /> Undo
          </button>
        )}
      </div>

      <div className="relative">
        <g.Board state={state} mySeats={mySeats} onMove={onMove} disabled={!myTurn} players={players} names={names} onAim={myTurn ? onAim : undefined} peerAim={myTurn ? null : peerAim} />
        {outcome && !peek && (
          <div className="absolute inset-0 flex items-center justify-center bg-bg/60 backdrop-blur-[3px] rounded-xl fade-up">
            <div className="rounded-xl border border-line-strong bg-surface px-8 py-6 flex flex-col items-center gap-3 text-center shadow-2xl min-w-64">
              <Icon name={outcome.draw ? "handshake" : won || !solo ? "trophy" : "sentiment_dissatisfied"} size={40} fill
                className={outcome.draw ? "text-muted" : won || !solo ? "text-amber-400" : "text-faint"} />
              <div className="text-xl font-semibold tracking-tight">{title}</div>
              {earned !== null && <div className="text-sm text-muted">+{earned} XP · +{won ? 10 : 1} coins</div>}
              <div className="flex gap-2 mt-2">
                <button onClick={() => setPeek(true)} className="btn-secondary">View board</button>
                {onRematch ? <button onClick={onRematch} className="btn-primary"><Icon name="replay" size={18} />Play again</button>
                  : rematchHint && <span className="text-sm text-muted self-center">{rematchHint}</span>}
              </div>
            </div>
          </div>
        )}
      </div>
      {outcome && peek && onRematch && <button onClick={onRematch} className="btn-primary"><Icon name="replay" size={18} />Play again</button>}
    </div>
  );
}
