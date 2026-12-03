"use client";
import type { BoardProps, Outcome, TurnGame } from "@/lib/types";

// Reversi: place a disc to flank and flip your opponent's discs. Most discs when the board fills wins.
type S = { b: (number | null)[]; turn: number; passed: boolean; last: number | null; flipped: number[] };
type M = number | "pass";

const DIRS = [-9, -8, -7, -1, 1, 7, 8, 9];
const step = (i: number, d: number) => {
  const x = i % 8, nx = x + (d === -9 || d === -1 || d === 7 ? -1 : d === -7 || d === 1 || d === 9 ? 1 : 0);
  const n = i + d;
  return nx < 0 || nx > 7 || n < 0 || n > 63 ? -1 : n;
};

function flips(b: S["b"], i: number, me: number): number[] {
  if (b[i] !== null) return [];
  const out: number[] = [];
  for (const d of DIRS) {
    const run: number[] = [];
    let j = step(i, d);
    while (j >= 0 && b[j] === 1 - me) { run.push(j); j = step(j, d); }
    if (j >= 0 && b[j] === me && run.length) out.push(...run);
  }
  return out;
}
export const legal = (s: S, me = s.turn) => s.b.flatMap((_, i) => (flips(s.b, i, me).length ? [i] : []));

function outcome(s: S): Outcome {
  if (legal(s, 0).length || legal(s, 1).length) return null;
  const a = s.b.filter((c) => c === 0).length, z = s.b.filter((c) => c === 1).length;
  return a === z ? { winner: null, draw: true } : { winner: a > z ? 0 : 1 };
}

// Corner-heavy positional weights for the computer.
const W = [
  100, -20, 10, 5, 5, 10, -20, 100, -20, -40, -2, -2, -2, -2, -40, -20, 10, -2, 1, 1, 1, 1, -2, 10, 5, -2, 1, 0, 0, 1, -2, 5,
  5, -2, 1, 0, 0, 1, -2, 5, 10, -2, 1, 1, 1, 1, -2, 10, -20, -40, -2, -2, -2, -2, -40, -20, 100, -20, 10, 5, 5, 10, -20, 100,
];
const evalFor = (s: S, me: number) => s.b.reduce<number>((t, c, i) => t + (c === me ? W[i] : c === 1 - me ? -W[i] : 0), 0) + (legal(s, me).length - legal(s, 1 - me).length) * 4;

function search(s: S, me: number, depth: number, a: number, b: number): number {
  const o = outcome(s);
  if (o) return o.draw ? 0 : o.winner === me ? 10000 : -10000;
  if (depth === 0) return evalFor(s, me);
  const moves: M[] = legal(s).length ? legal(s) : ["pass"];
  if (s.turn === me) {
    for (const m of moves) { a = Math.max(a, search(game.apply(s, m), me, depth - 1, a, b)); if (a >= b) break; }
    return a;
  }
  for (const m of moves) { b = Math.min(b, search(game.apply(s, m), me, depth - 1, a, b)); if (a >= b) break; }
  return b;
}

export const game: TurnGame<S, M> = {
  id: "reversi",
  minPlayers: 2,
  maxPlayers: 2,
  init: () => {
    const b: S["b"] = Array(64).fill(null);
    b[27] = b[36] = 1; b[28] = b[35] = 0;
    return { b, turn: 0, passed: false, last: null, flipped: [] };
  },
  current: (s) => s.turn,
  apply(s, m) {
    if (m === "pass") return legal(s).length ? s : { ...s, turn: 1 - s.turn, passed: true, last: null, flipped: [] };
    const f = flips(s.b, m, s.turn);
    if (!f.length) return s;
    const b = [...s.b];
    b[m] = s.turn;
    for (const i of f) b[i] = s.turn;
    return { b, turn: 1 - s.turn, passed: false, last: m, flipped: f };
  },
  outcome,
  ai(s) {
    const moves = legal(s);
    if (!moves.length) return "pass";
    let best = moves[0], score = -Infinity;
    for (const m of moves) {
      const v = search(game.apply(s, m), s.turn, 3, -Infinity, Infinity) + Math.random();
      if (v > score) [best, score] = [m, v];
    }
    return best;
  },
};

export function Board({ state, onMove, disabled }: BoardProps<S, M>) {
  const moves = disabled ? [] : legal(state);
  const mustPass = !disabled && !moves.length && !outcome(state);
  const count = (p: number) => state.b.filter((c) => c === p).length;
  return (
    <div className="flex flex-col items-center gap-4">
      <div className="grid grid-cols-8 grid-rows-8 gap-px p-px bg-[#1d5a3c] w-[min(100cqw,calc(100cqh-110px),560px)] aspect-square rounded-lg overflow-hidden border border-line-strong">
        {state.b.map((c, i) => {
          const hint = moves.includes(i);
          const flip = state.flipped.indexOf(i);
          return (
            <button key={i} disabled={!hint} onClick={() => onMove(i)} className="bg-[#2e7d55] flex items-center justify-center group">
              {c !== null && (
                <span key={`${c}`} className={`w-[80%] aspect-square rounded-full shadow-[0_2px_3px_rgb(0_0_0/0.35)] ${c === 0 ? "bg-[#1f2328]" : "bg-[#f4f5f7]"} ${i === state.last ? "anim-land" : flip >= 0 ? "anim-flip" : ""}`}
                  style={flip >= 0 ? { animationDelay: `${flip * 35}ms` } : undefined} />
              )}
              {hint && <span className="w-[26%] aspect-square rounded-full bg-black/25 group-hover:bg-black/40 transition-colors" />}
            </button>
          );
        })}
      </div>
      <div className="flex items-center gap-5 text-sm text-muted">
        <span className="flex items-center gap-2"><span className="w-3.5 h-3.5 rounded-full bg-[#1f2328] border border-white/30" />{count(0)}</span>
        <span className="flex items-center gap-2"><span className="w-3.5 h-3.5 rounded-full bg-[#f4f5f7]" />{count(1)}</span>
        {mustPass && <button onClick={() => onMove("pass")} className="btn-secondary">No moves, pass</button>}
      </div>
    </div>
  );
}
