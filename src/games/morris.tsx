"use client";
import { useState } from "react";
import type { BoardProps, Outcome, TurnGame } from "@/lib/types";

// Nine Men's Morris: place 9 pieces each, then slide them along the lines. Three in a row (a mill) removes an
// opponent's piece. With three pieces left you may fly anywhere. Fewer than three pieces or no moves loses.
const RINGS = [
  [[0, 0], [3, 0], [6, 0], [6, 3], [6, 6], [3, 6], [0, 6], [0, 3]],
  [[1, 1], [3, 1], [5, 1], [5, 3], [5, 5], [3, 5], [1, 5], [1, 3]],
  [[2, 2], [3, 2], [4, 2], [4, 3], [4, 4], [3, 4], [2, 4], [2, 3]],
];
const POS = RINGS.flat();
const ADJ: number[][] = POS.map((_, i) => {
  const r = Math.floor(i / 8), k = i % 8, out = [r * 8 + ((k + 1) % 8), r * 8 + ((k + 7) % 8)];
  if (k % 2) { if (r > 0) out.push(i - 8); if (r < 2) out.push(i + 8); }
  return out;
});
const MILLS: number[][] = [
  ...[0, 1, 2].flatMap((r) => [0, 2, 4, 6].map((k) => [r * 8 + k, r * 8 + k + 1, r * 8 + ((k + 2) % 8)])),
  ...[1, 3, 5, 7].map((k) => [k, 8 + k, 16 + k]),
];

type S = { b: (number | null)[]; hand: number[]; turn: number; removing: boolean; quiet: number; last: number[] };
type M = { place: number } | { from: number; to: number } | { remove: number };

const count = (s: S, p: number) => s.b.filter((c) => c === p).length;
const inMill = (b: S["b"], i: number) => b[i] !== null && MILLS.some((m) => m.includes(i) && m.every((j) => b[j] === b[i]));

export function legal(s: S): M[] {
  const me = s.turn, them = 1 - me;
  if (s.removing) {
    const theirs = s.b.flatMap((c, i) => (c === them ? [i] : []));
    const free = theirs.filter((i) => !inMill(s.b, i));
    return (free.length ? free : theirs).map((i) => ({ remove: i }));
  }
  if (s.hand[me] > 0) return s.b.flatMap((c, i) => (c === null ? [{ place: i }] : []));
  const flying = count(s, me) === 3;
  return s.b.flatMap((c, from) => c !== me ? [] : (flying ? s.b.map((_, j) => j) : ADJ[from]).filter((to) => s.b[to] === null).map((to) => ({ from, to })));
}

function outcome(s: S): Outcome {
  for (const p of [0, 1]) if (s.hand[p] === 0 && count(s, p) < 3) return { winner: 1 - p };
  if (!s.removing && !legal(s).length) return { winner: 1 - s.turn };
  return s.quiet >= 80 ? { winner: null, draw: true } : null;
}

const apply = (s: S, m: M): S => (legal(s).some((x) => JSON.stringify(x) === JSON.stringify(m)) ? play(s, m) : s);

/** Applies a move already known to be legal (the search only generates legal ones). */
function play(s: S, m: M): S {
  const b = [...s.b], hand = [...s.hand];
  if ("remove" in m) {
    b[m.remove] = null;
    return { ...s, b, removing: false, turn: 1 - s.turn, quiet: 0, last: [m.remove] };
  }
  let to: number;
  if ("place" in m) { b[m.place] = s.turn; hand[s.turn]--; to = m.place; }
  else { b[m.from] = null; b[m.to] = s.turn; to = m.to; }
  const mill = MILLS.some((ml) => ml.includes(to) && ml.every((j) => b[j] === s.turn));
  const last = "place" in m ? [to] : [m.from, to];
  if (mill) return { ...s, b, hand, removing: true, quiet: 0, last };
  return { ...s, b, hand, turn: 1 - s.turn, quiet: s.hand.every((h) => h === 0) ? s.quiet + 1 : 0, last };
}

function evaluate(s: S, me: number) {
  const o = outcome(s);
  if (o) return o.draw ? 0 : o.winner === me ? 1e5 : -1e5;
  const them = 1 - me;
  let v = (count(s, me) + s.hand[me] - count(s, them) - s.hand[them]) * 100;
  for (const m of MILLS) {
    const mine = m.filter((i) => s.b[i] === me).length, theirs = m.filter((i) => s.b[i] === them).length;
    if (mine === 2 && !theirs) v += 12;
    if (theirs === 2 && !mine) v -= 14;
  }
  if (s.removing) v += s.turn === me ? 80 : -80;
  return v;
}
function search(s: S, me: number, depth: number, a: number, b: number): number {
  if (depth === 0 || outcome(s)) return evaluate(s, me);
  const moves = legal(s);
  if (s.turn === me) { for (const m of moves) { a = Math.max(a, search(play(s, m), me, depth - 1, a, b)); if (a >= b) break; } return a; }
  for (const m of moves) { b = Math.min(b, search(play(s, m), me, depth - 1, a, b)); if (a >= b) break; }
  return b;
}

export const game: TurnGame<S, M> = {
  id: "morris",
  minPlayers: 2,
  maxPlayers: 2,
  init: () => ({ b: Array(24).fill(null), hand: [9, 9], turn: 0, removing: false, quiet: 0, last: [] }),
  current: (s) => s.turn,
  apply,
  outcome,
  ai(s) {
    const moves = legal(s);
    const depth = moves.length > 14 ? 2 : 3;
    let best = moves[0], score = -Infinity;
    for (const m of moves) {
      const v = search(play(s, m), s.turn, depth, -Infinity, Infinity) + Math.random();
      if (v > score) [best, score] = [m, v];
    }
    return best;
  },
};

const PIECE = ["#f4f5f7", "#1f2328"];

export function Board({ state, onMove, disabled }: BoardProps<S, M>) {
  const [sel, setSel] = useState<number | null>(null);
  const moves = disabled ? [] : legal(state);
  const P = (i: number) => [8 + POS[i][0] * 14, 8 + POS[i][1] * 14];
  const placing = !state.removing && state.hand[state.turn] > 0;
  const targets = new Set(moves.flatMap((m) => ("place" in m ? [m.place] : "remove" in m ? [m.remove] : sel !== null && m.from === sel ? [m.to] : [])));
  const movable = new Set(moves.flatMap((m) => ("from" in m ? [m.from] : [])));
  const click = (i: number) => {
    if (disabled) return;
    if (state.removing) { if (targets.has(i)) onMove({ remove: i }); return; }
    if (placing) { if (targets.has(i)) onMove({ place: i }); return; }
    if (movable.has(i)) setSel(i === sel ? null : i);
    else if (sel !== null && targets.has(i)) { onMove({ from: sel, to: i }); setSel(null); }
  };
  const tray = (p: number) => (
    <div className="flex gap-1.5 h-6 items-center">
      {[...Array(state.hand[p])].map((_, k) => <span key={k} className="w-[clamp(14px,2.6cqw,20px)] aspect-square rounded-full border border-white/20 shadow-[0_1px_2px_rgb(0_0_0/0.4)]" style={{ background: PIECE[p] }} />)}
    </div>
  );
  return (
    <div className="flex flex-col items-center gap-3">
      {tray(1)}
      <svg viewBox="0 0 100 100" className="w-[min(100cqw,calc(100cqh-130px),620px)] rounded-lg border border-line-strong select-none" style={{ background: "#2b3036" }}>
        <g stroke="#7d8b99" strokeWidth="0.7" fill="none">
          {[0, 1, 2].map((r) => <rect key={r} x={8 + r * 14} y={8 + r * 14} width={84 - r * 28} height={84 - r * 28} />)}
          <path d="M50 8V36M50 64V92M8 50H36M64 50H92" />
        </g>
        {POS.map((_, i) => {
          const [x, y] = P(i), c = state.b[i];
          const target = targets.has(i);
          return (
            <g key={i} onClick={() => click(i)} className={target || movable.has(i) ? "cursor-pointer" : ""}>
              <circle cx={x} cy={y} r="6" fill="transparent" />
              {c === null && <circle cx={x} cy={y} r={target ? 2.2 : 1.6} fill={target ? "#e9a93c" : "#7d8b99"} />}
              {c !== null && (
                <g className={state.last.includes(i) ? "anim-land" : ""} style={{ transformBox: "fill-box", transformOrigin: "center" }}>
                  <circle cx={x} cy={y + 0.5} r="4.4" fill="black" opacity="0.3" />
                  <circle cx={x} cy={y} r="4.2" fill={PIECE[c]} stroke={c ? "#4a525c" : "#c6ced7"} strokeWidth="0.5" />
                  <circle cx={x} cy={y} r="2.4" fill="none" stroke={c ? "#3a414a" : "#d9dee4"} strokeWidth="0.4" />
                  {(sel === i || (state.removing && target)) && <circle cx={x} cy={y} r="5.4" fill="none" stroke={state.removing ? "#dc5350" : "#e9a93c"} strokeWidth="0.7" />}
                </g>
              )}
            </g>
          );
        })}
      </svg>
      {tray(0)}
      <p className="text-sm text-muted h-5">{!disabled && (state.removing ? "Mill! Remove one of their pieces" : placing ? `Place a piece · ${state.hand[state.turn]} left` : count(state, state.turn) === 3 ? "Three left: you can fly anywhere" : sel === null ? "Pick a piece to move" : "Now pick where it goes")}</p>
    </div>
  );
}
