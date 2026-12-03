"use client";
import { useEffect, useState } from "react";
import { VERSUS } from "@/games/versus";
import { MatchView } from "./MatchView";

export function LocalMatch({ gameId, mode, players }: { gameId: string; mode: "ai" | "local"; players: number }) {
  const g = VERSUS[gameId];
  const [history, setHistory] = useState<unknown[]>(() => [g.game.init(players)]);
  const [round, setRound] = useState(0);
  const state = history[history.length - 1];
  const mySeats = mode === "local" ? [...Array(players).keys()] : [0];
  const thinking = mode === "ai" && !g.game.outcome(state) && g.game.current(state) !== 0;
  const push = (s: unknown) => setHistory((h) => [...h, s]);

  useEffect(() => {
    if (!thinking) return;
    // Defer so the board paints the player's move before the AI blocks the thread.
    const t = setTimeout(() => setHistory((h) => [...h, g.game.apply(h[h.length - 1], g.game.ai(h[h.length - 1]))]), gameId === "carrom" ? 1600 : 450);
    return () => clearTimeout(t);
  }, [state, thinking, g, gameId]);

  // Undo back to the previous position where it was the local player's turn.
  const undo = () => setHistory((h) => {
    for (let i = h.length - 2; i >= 0; i--) if (mode === "local" || g.game.current(h[i]) === 0) return h.slice(0, i + 1);
    return h;
  });
  const canUndo = history.length > 1 && !thinking && gameId !== "ludo"; // dice rolls shouldn't be re-rollable

  return (
    <MatchView key={round} g={g} state={state} mySeats={mySeats} players={players} busy={thinking}
      names={mode === "ai" ? ["You", ...Array(players - 1).fill("Computer")] : undefined}
      onMove={(m) => push(g.game.apply(state, m))}
      onUndo={canUndo ? undo : undefined}
      onRematch={() => { setHistory([g.game.init(players)]); setRound((r) => r + 1); }} />
  );
}
