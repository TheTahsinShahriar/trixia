"use client";
import { useEffect, useRef } from "react";
import type { AnyGame } from "@/games/versus";
import type { Outcome } from "@/lib/types";
import { reward } from "@/lib/profile";

const SEAT_NAMES: Record<string, string[]> = {
  chess: ["White", "Black"],
  ludo: ["Red", "Green", "Yellow", "Blue"],
  carrom: ["White", "Black"],
  "tic-tac-toe": ["X", "O"],
  "connect-four": ["Yellow", "Red"],
  checkers: ["Light", "Dark"],
  draughts: ["Light", "Dark"],
};

export function seatLabel(gameId: string, seat: number, state?: { seats?: number[] }) {
  const names = SEAT_NAMES[gameId] ?? [];
  const idx = gameId === "ludo" && state?.seats ? state.seats[seat] : seat;
  return names[idx] ?? `Player ${seat + 1}`;
}

export function MatchView({
  g, state, mySeats, onMove, players, names, busy, onRematch,
}: {
  g: AnyGame; state: unknown; mySeats: number[]; onMove: (m: unknown) => void; players: number;
  names?: string[]; busy?: boolean; onRematch?: () => void;
}) {
  const outcome: Outcome = g.game.outcome(state);
  const turn = g.game.current(state);
  const myTurn = !outcome && mySeats.includes(turn) && !busy;
  const label = (s: number) => names?.[s] ? `${names[s]} (${seatLabel(g.game.id, s, state as never)})` : seatLabel(g.game.id, s, state as never);
  const rewarded = useRef(false);
  useEffect(() => {
    if (!outcome) { rewarded.current = false; return; }
    if (rewarded.current || mySeats.length === 0) return;
    rewarded.current = true;
    // Only count wins/losses when exactly one side is the local player (vs AI or online).
    if (mySeats.length === 1) reward(outcome.winner === mySeats[0]);
  }, [outcome, mySeats]);

  let status: string;
  if (outcome) status = outcome.draw ? "It's a draw!" : mySeats.length === 1 ? (outcome.winner === mySeats[0] ? "You win! 🎉" : `${label(outcome.winner!)} wins`) : `${label(outcome.winner!)} wins! 🎉`;
  else status = myTurn ? (mySeats.length > 1 ? `${label(turn)} to move` : "Your turn") : `Waiting for ${label(turn)}…`;

  return (
    <div className="flex flex-col items-center gap-5">
      <div className={`px-5 py-2 rounded-full text-sm font-semibold ${outcome ? "bg-emerald-500/20 text-emerald-300" : myTurn ? "bg-sky-500/20 text-sky-300" : "bg-white/5 text-slate-300"}`}>{status}</div>
      <g.Board state={state} mySeats={mySeats} onMove={onMove} disabled={!myTurn} players={players} />
      {outcome && onRematch && <button onClick={onRematch} className="px-6 py-3 rounded-xl bg-sky-500 hover:bg-sky-400 font-bold">Play again</button>}
    </div>
  );
}
