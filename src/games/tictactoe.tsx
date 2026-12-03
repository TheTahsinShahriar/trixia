"use client";
import type { BoardProps, Outcome, TurnGame } from "@/lib/types";

type S = { cells: (number | null)[]; turn: number };
type M = number;
const LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];

function outcome(s: S): Outcome {
  for (const [a, b, c] of LINES)
    if (s.cells[a] !== null && s.cells[a] === s.cells[b] && s.cells[a] === s.cells[c]) return { winner: s.cells[a] };
  return s.cells.every((c) => c !== null) ? { winner: null, draw: true } : null;
}

function minimax(s: S, me: number): number {
  const o = outcome(s);
  if (o) return o.draw ? 0 : o.winner === me ? 1 : -1;
  const scores = s.cells.flatMap((c, i) => (c === null ? [minimax(game.apply(s, i), me)] : []));
  return s.turn === me ? Math.max(...scores) : Math.min(...scores);
}

export const game: TurnGame<S, M> = {
  id: "tic-tac-toe",
  minPlayers: 2,
  maxPlayers: 2,
  init: () => ({ cells: Array(9).fill(null), turn: 0 }),
  current: (s) => s.turn,
  apply: (s, i) => (s.cells[i] !== null ? s : { cells: s.cells.map((c, j) => (j === i ? s.turn : c)), turn: 1 - s.turn }),
  outcome,
  ai(s) {
    const free = s.cells.flatMap((c, i) => (c === null ? [i] : []));
    let best = free[0], bestScore = -Infinity;
    for (const i of free) {
      const sc = minimax(game.apply(s, i), s.turn) + Math.random() * 0.1;
      if (sc > bestScore) [best, bestScore] = [i, sc];
    }
    return best;
  },
};

export function Board({ state, onMove, disabled, colors }: BoardProps<S, M>) {
  const line = LINES.find(([a, b, c]) => state.cells[a] !== null && state.cells[a] === state.cells[b] && state.cells[a] === state.cells[c]) ?? [];
  return (
    <div className="grid grid-cols-3 grid-rows-3 gap-px bg-line-strong w-[min(100cqw,calc(100cqh-64px),420px)] aspect-square rounded-xl overflow-hidden border border-line-strong">
      {state.cells.map((c, i) => (
        <button
          key={i}
          disabled={disabled || c !== null}
          onClick={() => onMove(i)}
          className={`flex items-center justify-center transition-colors ${line.includes(i) ? "bg-blue-500/15" : "bg-bg hover:bg-surface disabled:hover:bg-bg"}`}
        >
          {c === 0 && <svg viewBox="0 0 10 10" className="w-1/2 h-1/2 fade-up"><path d="M1 1l8 8M9 1 1 9" stroke={colors?.[0] ?? "#3b82f6"} strokeWidth="1.2" strokeLinecap="round" /></svg>}
          {c === 1 && <svg viewBox="0 0 10 10" className="w-1/2 h-1/2 fade-up"><circle cx="5" cy="5" r="4" fill="none" stroke={colors?.[1] ?? "#ededed"} strokeWidth="1.2" /></svg>}
        </button>
      ))}
    </div>
  );
}
