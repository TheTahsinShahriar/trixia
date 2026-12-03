"use client";
import { useEffect, useState } from "react";
import { VERSUS } from "@/games/versus";
import { MatchView } from "./MatchView";
import { after } from "@/lib/ticker";
import { randomSeed } from "@/lib/rng";

export function LocalMatch({ gameId, mode, players }: { gameId: string; mode: "ai" | "local"; players: number }) {
  const g = VERSUS[gameId];
  // Saved per game/mode/players so a reload continues the match.
  const key = `trixia:match:${gameId}:${mode}:${players}`;
  const [history, setHistory] = useState<unknown[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) ?? "null");
      if (Array.isArray(saved) && saved.length) return saved;
    } catch {}
    return [g.game.init(players, randomSeed())];
  });
  const [round, setRound] = useState(0);
  useEffect(() => {
    try {
      if (g.game.outcome(history[history.length - 1])) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(history.slice(-200)));
    } catch {}
  }, [history, key, g]);
  const state = history[history.length - 1];
  const mySeats = mode === "local" ? [...Array(players).keys()] : [0];
  const thinking = mode === "ai" && !g.game.outcome(state) && g.game.current(state) !== 0;
  const push = (s: unknown) => setHistory((h) => [...h, s]);

  useEffect(() => {
    if (!thinking) return;
    // Defer so the board paints the player's move first. `after` keeps firing in background tabs.
    return after(g.game.aiDelay?.(state) ?? 450, () => setHistory((h) => [...h, g.game.apply(h[h.length - 1], g.game.ai(h[h.length - 1]))]));
  }, [state, thinking, g, gameId]);

  // Undo back to the previous position where it was the local player's turn.
  const undo = () => setHistory((h) => {
    for (let i = h.length - 2; i >= 0; i--) if (mode === "local" || g.game.current(h[i]) === 0) return h.slice(0, i + 1);
    return h;
  });
  const canUndo = history.length > 1 && !thinking && !["ludo", "snakes-ladders", "last-card"].includes(gameId); // dice rolls and draws shouldn't be re-rollable

  return (
    <MatchView key={round} g={g} state={state} mySeats={mySeats} players={players} busy={thinking}
      names={mode === "ai" ? ["You", ...Array(players - 1).fill("Computer")] : undefined}
      onMove={(m) => push(g.game.apply(state, m))}
      onUndo={canUndo ? undo : undefined}
      onRematch={() => { setHistory([g.game.init(players, randomSeed())]); setRound((r) => r + 1); }} />
  );
}
