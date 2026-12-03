"use client";
import { useState } from "react";
import { Chess, type Move, type Square } from "chess.js";
import type { BoardProps, Outcome, TurnGame } from "@/lib/types";

type S = { fen: string; last?: [string, string] };
type M = { from: string; to: string; promotion?: string };

const VAL: Record<string, number> = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
const GLYPH: Record<string, string> = { k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟" };
const FILES = "abcdefgh";

function evaluate(c: Chess): number {
  // From white's perspective: material + light centralisation bonus.
  let score = 0;
  c.board().forEach((row, y) =>
    row.forEach((sq, x) => {
      if (!sq) return;
      const centre = 3.5 - Math.max(Math.abs(3.5 - x), Math.abs(3.5 - y));
      const v = VAL[sq.type] + (sq.type === "k" ? 0 : centre * 8) + (sq.type === "p" ? (sq.color === "w" ? 7 - y : y) * 6 : 0);
      score += sq.color === "w" ? v : -v;
    }),
  );
  return score;
}

function order(moves: Move[]) {
  return moves.sort((a, b) => (b.captured ? VAL[b.captured] - VAL[b.piece] / 10 : 0) - (a.captured ? VAL[a.captured] - VAL[a.piece] / 10 : 0));
}

function negamax(c: Chess, d: number, a: number, b: number): number {
  if (c.isCheckmate()) return -100000 - d;
  if (c.isDraw()) return 0;
  if (d === 0) return (c.turn() === "w" ? 1 : -1) * evaluate(c);
  let best = -Infinity;
  for (const m of order(c.moves({ verbose: true }))) {
    c.move(m);
    const v = -negamax(c, d - 1, -b, -a);
    c.undo();
    if (v > best) best = v;
    if (v > a) a = v;
    if (a >= b) break;
  }
  return best;
}

export const game: TurnGame<S, M> = {
  id: "chess",
  minPlayers: 2,
  maxPlayers: 2,
  init: () => ({ fen: new Chess().fen() }),
  current: (s) => (new Chess(s.fen).turn() === "w" ? 0 : 1),
  apply(s, m) {
    const c = new Chess(s.fen);
    try {
      c.move({ from: m.from, to: m.to, promotion: m.promotion ?? "q" });
    } catch {
      return s;
    }
    return { fen: c.fen(), last: [m.from, m.to] };
  },
  outcome(s): Outcome {
    const c = new Chess(s.fen);
    if (c.isCheckmate()) return { winner: c.turn() === "w" ? 1 : 0 };
    if (c.isGameOver()) return { winner: null, draw: true };
    return null;
  },
  ai(s) {
    const c = new Chess(s.fen);
    let best: Move | null = null, bv = -Infinity;
    for (const m of order(c.moves({ verbose: true }))) {
      c.move(m);
      const v = -negamax(c, 2, -Infinity, Infinity) + Math.random() * 10;
      c.undo();
      if (v > bv) [best, bv] = [m, v];
    }
    return { from: best!.from, to: best!.to, promotion: best!.promotion };
  },
};

export function Board({ state, onMove, disabled, mySeats }: BoardProps<S, M>) {
  const [sel, setSel] = useState<string | null>(null);
  const c = new Chess(state.fen);
  const flip = mySeats.length === 1 && mySeats[0] === 1;
  const targets = sel && !disabled ? c.moves({ square: sel as Square, verbose: true }).map((m) => m.to) : [];
  const click = (sq: string) => {
    if (disabled) return;
    const p = c.get(sq as Square);
    if (p && p.color === c.turn()) return setSel(sq);
    if (sel && targets.includes(sq as Square)) {
      onMove({ from: sel, to: sq, promotion: "q" });
      setSel(null);
    }
  };
  const inCheck = c.inCheck();
  const rows = [...Array(8).keys()];
  return (
    <div className="grid grid-cols-8 rounded-xl overflow-hidden shadow-2xl w-[min(92vw,520px)] aspect-square select-none">
      {(flip ? [...rows].reverse() : rows).flatMap((y) =>
        (flip ? [...rows].reverse() : rows).map((x) => {
          const sq = FILES[x] + (8 - y);
          const p = c.get(sq as Square);
          const dark = (x + y) % 2 === 1;
          const isLast = state.last?.includes(sq);
          return (
            <button key={sq} onClick={() => click(sq)}
              className={`relative flex items-center justify-center text-[min(9vw,52px)] leading-none ${dark ? "bg-emerald-800" : "bg-emerald-100"} ${isLast ? "after:absolute after:inset-0 after:bg-yellow-300/40" : ""} ${sel === sq ? "after:absolute after:inset-0 after:bg-sky-400/50" : ""}`}>
              {p && (
                <span className={`relative z-10 ${p.color === "w" ? "text-white [text-shadow:0_0_2px_#000,0_1px_2px_#000]" : "text-stone-900 [text-shadow:0_0_1px_#fff]"} ${inCheck && p.type === "k" && p.color === c.turn() ? "drop-shadow-[0_0_8px_red]" : ""}`}>
                  {GLYPH[p.type]}
                </span>
              )}
              {targets.includes(sq as Square) && <span className="absolute z-20 w-1/3 h-1/3 rounded-full bg-sky-500/60" />}
            </button>
          );
        }),
      )}
    </div>
  );
}
