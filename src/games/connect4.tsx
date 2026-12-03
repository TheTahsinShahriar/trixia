"use client";
import type { BoardProps, Outcome, TurnGame } from "@/lib/types";

const W = 7, H = 6;
type S = { grid: (number | null)[]; turn: number; last: number };
type M = number; // column

const at = (g: S["grid"], x: number, y: number) => (x < 0 || x >= W || y < 0 || y >= H ? undefined : g[y * W + x]);

function outcome(s: S): Outcome {
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const v = at(s.grid, x, y);
      if (v === null || v === undefined) continue;
      for (const [dx, dy] of [[1,0],[0,1],[1,1],[1,-1]])
        if ([1, 2, 3].every((k) => at(s.grid, x + dx * k, y + dy * k) === v)) return { winner: v };
    }
  return s.grid.every((c) => c !== null) ? { winner: null, draw: true } : null;
}

const legal = (s: S) => [...Array(W).keys()].filter((x) => s.grid[x] === null);

function apply(s: S, col: number): S {
  for (let y = H - 1; y >= 0; y--)
    if (s.grid[y * W + col] === null) {
      const grid = s.grid.slice();
      grid[y * W + col] = s.turn;
      return { grid, turn: 1 - s.turn, last: y * W + col };
    }
  return s;
}

function heuristic(s: S, me: number) {
  let score = 0;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      for (const [dx, dy] of [[1,0],[0,1],[1,1],[1,-1]]) {
        const cells = [0, 1, 2, 3].map((k) => at(s.grid, x + dx * k, y + dy * k));
        if (cells.includes(undefined)) continue;
        const mine = cells.filter((c) => c === me).length, theirs = cells.filter((c) => c === 1 - me).length;
        if (theirs === 0) score += [0, 1, 4, 16, 1000][mine];
        if (mine === 0) score -= [0, 1, 5, 20, 1000][theirs];
      }
  return score;
}

function search(s: S, depth: number, a: number, b: number, me: number): number {
  const o = outcome(s);
  if (o) return o.draw ? 0 : o.winner === me ? 1e6 + depth : -1e6 - depth;
  if (depth === 0) return heuristic(s, me);
  const max = s.turn === me;
  let best = max ? -Infinity : Infinity;
  for (const c of [3, 2, 4, 1, 5, 0, 6].filter((c) => s.grid[c] === null)) {
    const v = search(apply(s, c), depth - 1, a, b, me);
    if (max) { best = Math.max(best, v); a = Math.max(a, v); } else { best = Math.min(best, v); b = Math.min(b, v); }
    if (b <= a) break;
  }
  return best;
}

export const game: TurnGame<S, M> = {
  id: "connect-four",
  minPlayers: 2,
  maxPlayers: 2,
  init: () => ({ grid: Array(W * H).fill(null), turn: 0, last: -1 }),
  current: (s) => s.turn,
  apply,
  outcome,
  ai(s) {
    let best = legal(s)[0], bv = -Infinity;
    for (const c of legal(s)) {
      const v = search(apply(s, c), 5, -Infinity, Infinity, s.turn) + Math.random();
      if (v > bv) [best, bv] = [c, v];
    }
    return best;
  },
};

export function Board({ state, onMove, disabled }: BoardProps<S, M>) {
  return (
    <div className="bg-indigo-700 p-3 rounded-2xl grid grid-cols-7 gap-2 w-[min(92vw,460px)] shadow-xl">
      {state.grid.map((c, i) => (
        <button
          key={i}
          disabled={disabled || state.grid[i % W] !== null}
          onClick={() => onMove(i % W)}
          className={`aspect-square rounded-full transition ${
            c === 0 ? "bg-amber-400" : c === 1 ? "bg-rose-500" : "bg-slate-900/80 hover:bg-slate-900/50"
          } ${i === state.last ? "ring-4 ring-white/70" : ""}`}
        />
      ))}
    </div>
  );
}
