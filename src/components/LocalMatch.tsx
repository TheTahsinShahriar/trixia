"use client";
import { useEffect, useState } from "react";
import { VERSUS } from "@/games/versus";
import { MatchView } from "./MatchView";
import { after } from "@/lib/ticker";
import { randomSeed } from "@/lib/rng";

/** `side` is the seat you play against the computer (0 moves first). `setup`: an opening move that picks the game's version (Last Card). */
export function LocalMatch({ gameId, mode, players, side = 0, setup }: { gameId: string; mode: "ai" | "local"; players: number; side?: number; setup?: unknown }) {
  const g = VERSUS[gameId];
  const fresh = () => { const s = g.game.init(players, randomSeed()); return setup ? g.game.apply(s, setup) : s; };
  // Saved per game/mode/players so a reload continues the match.
  const key = `trixia:match:${gameId}:${mode}:${players}${side ? `:s${side}` : ""}${setup ? `:${JSON.stringify(setup)}` : ""}${g.game.version ? `:v${g.game.version}` : ""}`;
  const [history, setHistory] = useState<unknown[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) ?? "null");
      if (Array.isArray(saved) && saved.length) return saved;
    } catch {}
    return [fresh()];
  });
  const [round, setRound] = useState(0);
  useEffect(() => {
    try {
      if (g.game.outcome(history[history.length - 1])) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(history.slice(-200)));
    } catch {}
  }, [history, key, g]);
  const state = history[history.length - 1];
  const mySeats = mode === "local" ? [...Array(players).keys()] : [side];
  const thinking = mode === "ai" && !g.game.outcome(state) && g.game.current(state) !== side;
  const push = (s: unknown) => setHistory((h) => [...h, s]);

  useEffect(() => {
    if (!thinking) return;
    // Defer so the board paints the player's move first. `after` keeps firing in background tabs.
    return after(g.game.aiDelay?.(state) ?? 450, () => setHistory((h) => [...h, g.game.apply(h[h.length - 1], g.game.ai(h[h.length - 1]))]));
  }, [state, thinking, g, gameId]);

  // Undo back to the previous position where it was the local player's turn.
  const undo = () => setHistory((h) => {
    for (let i = h.length - 2; i >= 0; i--) if (mode === "local" || g.game.current(h[i]) === side) return h.slice(0, i + 1);
    return h;
  });
  const canUndo = history.length > 1 && !thinking && !["ludo", "snakes-ladders", "last-card", "yacht", "dominoes", "go-fish", "sea-battle", "flip", "crazy-eights", "hearts", "spades", "gin-rummy", "word-tiles", "backgammon", "border-flags", "cribbage"].includes(gameId); // dice rolls and draws shouldn't be re-rollable

  return (
    <MatchView key={round} g={g} state={state} mySeats={mySeats} players={players} busy={thinking}
      // Several computers get numbers so you can tell them apart.
      names={mode === "ai" ? [...Array(players).keys()].map((p) => (p === side ? "You" : players > 2 ? `Computer ${p < side ? p + 1 : p}` : "Computer")) : undefined}
      onMove={(m) => push(g.game.apply(state, m))}
      onUndo={canUndo ? undo : undefined}
      onRematch={() => { setHistory([fresh()]); setRound((r) => r + 1); }} />
  );
}
