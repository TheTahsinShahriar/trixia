"use client";
import { useEffect, useState } from "react";
import { VERSUS } from "@/games/versus";
import { MatchView } from "./MatchView";

export function LocalMatch({ gameId, mode, players }: { gameId: string; mode: "ai" | "local"; players: number }) {
  const g = VERSUS[gameId];
  const [state, setState] = useState(() => g.game.init(players));
  const mySeats = mode === "local" ? [...Array(players).keys()] : [0];

  const thinking = mode === "ai" && !g.game.outcome(state) && g.game.current(state) !== 0;

  useEffect(() => {
    if (!thinking) return;
    // Defer so the board renders the player's move before the AI blocks the thread.
    const t = setTimeout(() => {
      setState((s: unknown) => g.game.apply(s, g.game.ai(s)));
    }, gameId === "carrom" ? 1600 : 450);
    return () => clearTimeout(t);
  }, [state, thinking, g, gameId]);

  return (
    <MatchView g={g} state={state} mySeats={mySeats} players={players} busy={thinking}
      names={mode === "ai" ? ["You", ...Array(players - 1).fill("Computer")] : undefined}
      onMove={(m) => setState((s: unknown) => g.game.apply(s, m))}
      onRematch={() => setState(g.game.init(players))} />
  );
}
