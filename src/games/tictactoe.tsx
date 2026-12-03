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

export function Board({ state, onMove, disabled }: BoardProps<S, M>) {
  return (
    <div className="grid grid-cols-3 gap-2 w-[min(90vw,360px)] aspect-square">
      {state.cells.map((c, i) => (
        <button
          key={i}
          disabled={disabled || c !== null}
          onClick={() => onMove(i)}
          className="rounded-xl bg-white/5 hover:bg-white/10 disabled:hover:bg-white/5 text-6xl font-black flex items-center justify-center transition"
        >
          {c === 0 && <span className="text-sky-400">X</span>}
          {c === 1 && <span className="text-rose-400">O</span>}
        </button>
      ))}
    </div>
  );
}
