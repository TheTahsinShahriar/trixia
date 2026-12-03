"use client";
import type { BoardProps, Outcome, TurnGame } from "@/lib/types";

// Gomoku: get five (or more) in a row on a 15×15 grid.
const N = 15;
type S = { b: (number | null)[]; turn: number; last: number | null; line: number[] };
type M = number;
const DIRS: [number, number][] = [[1, 0], [0, 1], [1, 1], [1, -1]];
const at = (b: S["b"], x: number, y: number) => (x < 0 || y < 0 || x >= N || y >= N ? undefined : b[y * N + x]);

function fiveThrough(b: S["b"], i: number): number[] {
  const p = b[i], x = i % N, y = Math.floor(i / N);
  if (p === null) return [];
  for (const [dx, dy] of DIRS) {
    const run = [i];
    for (let k = 1; at(b, x + dx * k, y + dy * k) === p; k++) run.push((y + dy * k) * N + x + dx * k);
    for (let k = 1; at(b, x - dx * k, y - dy * k) === p; k++) run.push((y - dy * k) * N + x - dx * k);
    if (run.length >= 5) return run;
  }
  return [];
}

function outcome(s: S): Outcome {
  if (s.line.length) return { winner: s.b[s.line[0]] };
  return s.b.every((c) => c !== null) ? { winner: null, draw: true } : null;
}

// Computer: score each empty cell near the stones by the lines it would make for itself and block for the opponent.
const WEIGHT = [0, 1, 12, 120, 2400, 100000];
function lineScore(b: S["b"], i: number, p: number) {
  const x = i % N, y = Math.floor(i / N);
  let total = 0;
  for (const [dx, dy] of DIRS) {
    let count = 1, open = 0;
    for (const dir of [1, -1]) {
      let k = 1;
      while (at(b, x + dx * k * dir, y + dy * k * dir) === p) { count++; k++; }
      if (at(b, x + dx * k * dir, y + dy * k * dir) === null) open++;
    }
    if (count >= 5) return WEIGHT[5] * 10;
    total += WEIGHT[Math.min(count, 5)] * (open === 2 ? 2 : open === 1 ? 1 : 0.1);
  }
  return total;
}

export const game: TurnGame<S, M> = {
  id: "gomoku",
  minPlayers: 2,
  maxPlayers: 2,
  init: () => ({ b: Array(N * N).fill(null), turn: 0, last: null, line: [] }),
  current: (s) => s.turn,
  apply(s, i) {
    if (s.b[i] !== null || s.line.length) return s;
    const b = s.b.map((c, j) => (j === i ? s.turn : c));
    return { b, turn: 1 - s.turn, last: i, line: fiveThrough(b, i) };
  },
  outcome,
  ai(s) {
    if (s.b.every((c) => c === null)) return Math.floor((N * N) / 2);
    let best = -1, score = -Infinity;
    for (let i = 0; i < N * N; i++) {
      if (s.b[i] !== null) continue;
      const x = i % N, y = Math.floor(i / N);
      let near = false;
      for (let dy = -2; dy <= 2 && !near; dy++) for (let dx = -2; dx <= 2; dx++) if (at(s.b, x + dx, y + dy) != null) { near = true; break; }
      if (!near) continue;
      const v = lineScore(s.b, i, s.turn) * 1.1 + lineScore(s.b, i, 1 - s.turn) + Math.random();
      if (v > score) [best, score] = [i, v];
    }
    return best;
  },
};

export function Board({ state, onMove, disabled, colors }: BoardProps<S, M>) {
  const stone = [colors?.[0] ?? "#1f2328", colors?.[1] ?? "#f4f5f7"];
  const c = 100 / N;
  return (
    <svg viewBox="0 0 100 100" className="w-[min(100cqw,calc(100cqh-64px),600px)] rounded-lg border border-line-strong select-none" style={{ background: "#c9a46a" }}>
      {[...Array(N)].map((_, k) => (
        <g key={k} stroke="#7a5a2e" strokeWidth="0.15">
          <line x1={c / 2} y1={c / 2 + k * c} x2={100 - c / 2} y2={c / 2 + k * c} />
          <line x1={c / 2 + k * c} y1={c / 2} x2={c / 2 + k * c} y2={100 - c / 2} />
        </g>
      ))}
      {[[3, 3], [11, 3], [7, 7], [3, 11], [11, 11]].map(([x, y]) => <circle key={x * 99 + y} cx={c / 2 + x * c} cy={c / 2 + y * c} r="0.55" fill="#7a5a2e" />)}
      {state.b.map((p, i) => {
        const x = c / 2 + (i % N) * c, y = c / 2 + Math.floor(i / N) * c;
        if (p === null) return disabled || state.line.length ? null : (
          <circle key={i} cx={x} cy={y} r={c * 0.45} fill="transparent" className="cursor-pointer hover:fill-black/15" onClick={() => onMove(i)} />
        );
        return (
          <g key={i} className={i === state.last ? "anim-land" : ""} style={{ transformBox: "fill-box", transformOrigin: "center" }}>
            <circle cx={x} cy={y + 0.25} r={c * 0.43} fill="black" opacity="0.25" />
            <circle cx={x} cy={y} r={c * 0.43} fill={stone[p]} stroke={p ? "#00000022" : "#ffffff18"} strokeWidth="0.2" />
            {(i === state.last || state.line.includes(i)) && <circle cx={x} cy={y} r={c * 0.12} fill={state.line.includes(i) ? "#e9a93c" : p ? "#1f2328" : "#f4f5f7"} />}
          </g>
        );
      })}
    </svg>
  );
}
