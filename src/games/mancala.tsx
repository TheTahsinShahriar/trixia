"use client";
import { useEffect, useState } from "react";
import type { BoardProps, Outcome, TurnGame } from "@/lib/types";

// Mancala (Kalah rules): 6 pits a side, 4 seeds each. Sow anticlockwise; land in your store to go again;
// land in an empty pit on your side to capture the seeds opposite. Most seeds in your store wins.
// Pits 0–5 belong to player 0 and store 6; pits 7–12 to player 1 and store 13.
type S = { p: number[]; turn: number; last: { pit: number; path: number[]; captured: number | null } | null };
type M = number;

const store = (pl: number) => (pl === 0 ? 6 : 13);
const owns = (pl: number, i: number) => (pl === 0 ? i >= 0 && i <= 5 : i >= 7 && i <= 12);
const legal = (s: S) => [...Array(14).keys()].filter((i) => owns(s.turn, i) && s.p[i] > 0);
const sideEmpty = (s: S, pl: number) => s.p.every((n, i) => !owns(pl, i) || n === 0);

function outcome(s: S): Outcome {
  if (!sideEmpty(s, 0) && !sideEmpty(s, 1)) return null;
  const a = s.p.slice(0, 7).reduce((x, y) => x + y), b = s.p.slice(7).reduce((x, y) => x + y);
  return a === b ? { winner: null, draw: true } : { winner: a > b ? 0 : 1 };
}

function apply(s: S, m: M): S {
  if (!owns(s.turn, m) || !s.p[m]) return s;
  const p = [...s.p];
  let n = p[m], i = m;
  p[m] = 0;
  const path: number[] = [];
  while (n) {
    i = (i + 1) % 14;
    if (i === store(1 - s.turn)) continue;
    p[i]++; n--; path.push(i);
  }
  let captured: number | null = null;
  if (owns(s.turn, i) && p[i] === 1 && p[12 - i] > 0) {
    captured = 12 - i;
    p[store(s.turn)] += p[12 - i] + 1;
    p[i] = p[12 - i] = 0;
  }
  const again = i === store(s.turn);
  const next: S = { p, turn: again ? s.turn : 1 - s.turn, last: { pit: m, path, captured } };
  // When a side runs out, the other side's seeds go to their owner's store.
  if (sideEmpty(next, 0) || sideEmpty(next, 1)) {
    for (let k = 0; k < 14; k++) if (k !== 6 && k !== 13 && p[k]) { p[k <= 5 ? 6 : 13] += p[k]; p[k] = 0; }
  }
  return next;
}

function search(s: S, me: number, depth: number, a: number, b: number): number {
  if (depth === 0 || outcome(s)) return s.p[store(me)] - s.p[store(1 - me)];
  const maxing = s.turn === me;
  for (const m of legal(s)) {
    const v = search(apply(s, m), me, depth - 1, a, b);
    if (maxing) a = Math.max(a, v); else b = Math.min(b, v);
    if (a >= b) break;
  }
  return maxing ? a : b;
}

export const game: TurnGame<S, M> = {
  id: "mancala",
  minPlayers: 2,
  maxPlayers: 2,
  init: () => ({ p: [4, 4, 4, 4, 4, 4, 0, 4, 4, 4, 4, 4, 4, 0], turn: 0, last: null }),
  current: (s) => s.turn,
  apply,
  outcome,
  ai(s) {
    let best = legal(s)[0], score = -Infinity;
    for (const m of legal(s)) {
      const v = search(apply(s, m), s.turn, 6, -Infinity, Infinity) + Math.random() * 0.5;
      if (v > score) [best, score] = [m, v];
    }
    return best;
  },
  aiDelay: (s) => 500 + (s.last?.path.length ?? 0) * 90,
};

function Seeds({ n, big }: { n: number; big?: boolean }) {
  const shown = Math.min(n, big ? 24 : 14);
  return (
    <div className="absolute inset-0 flex flex-wrap content-center justify-center gap-[3px] p-[18%]">
      {[...Array(shown)].map((_, i) => (
        <span key={i} className="w-[max(5px,1.1cqw)] aspect-square rounded-full shadow-[inset_0_-1px_0_rgb(0_0_0/0.25)]"
          style={{ background: ["#e5484d", "#ffb224", "#30a46c", "#3e63dd", "#f4f5f7"][(i * 7) % 5] }} />
      ))}
    </div>
  );
}

export function Board({ state, onMove, disabled, mySeats }: BoardProps<S, M>) {
  // Seeds drop into pits one at a time.
  const [anim, setAnim] = useState({ s: state, from: state.p, k: Infinity });
  if (anim.s !== state) setAnim({ s: state, from: anim.s.p, k: 0 }); // new move: restart the sowing
  const l = state.last, total = l?.path.length ?? 0;
  useEffect(() => {
    if (anim.k >= total) return;
    const t = setTimeout(() => setAnim((a) => ({ ...a, k: a.k + 1 })), 90);
    return () => clearTimeout(t);
  }, [anim.k, total]);
  let shownP = state.p;
  if (l && anim.k < total) {
    shownP = [...anim.from];
    shownP[l.pit] = 0;
    for (const i of l.path.slice(0, anim.k)) shownP[i]++;
  }

  const flip = mySeats.length === 1 && mySeats[0] === 1; // your side is always at the bottom
  const bottom = flip ? [7, 8, 9, 10, 11, 12] : [0, 1, 2, 3, 4, 5];
  const top = flip ? [5, 4, 3, 2, 1, 0] : [12, 11, 10, 9, 8, 7];
  const [left, right] = flip ? [6, 13] : [13, 6];
  const can = (i: number) => !disabled && owns(state.turn, i) && state.p[i] > 0;
  const pit = (i: number) => (
    <button key={i} disabled={!can(i)} onClick={() => onMove(i)}
      className={`relative aspect-square rounded-full bg-[#5b3f2a] shadow-[inset_0_3px_8px_rgb(0_0_0/0.45)] transition-all ${can(i) ? "hover:ring-2 hover:ring-white/50 cursor-pointer" : ""} ${state.last?.captured === i || state.last?.pit === i ? "ring-1 ring-white/25" : ""}`}>
      <Seeds n={shownP[i]} />
      <span className="absolute -bottom-0.5 inset-x-0 text-center text-[11px] text-white/70 font-medium">{shownP[i]}</span>
    </button>
  );
  const bank = (i: number) => (
    <div className="relative row-span-2 rounded-full bg-[#5b3f2a] shadow-[inset_0_3px_8px_rgb(0_0_0/0.45)]">
      <Seeds n={shownP[i]} big />
      <span key={shownP[i]} className="absolute bottom-2 inset-x-0 text-center text-sm text-white font-semibold anim-land">{shownP[i]}</span>
    </div>
  );
  return (
    <div className="w-[min(100cqw,760px)] rounded-[28px] bg-[#7a5636] p-[2.5%] border border-line-strong grid grid-cols-[1fr_repeat(6,minmax(0,1fr))_1fr] grid-rows-2 gap-[1.5%]">
      {bank(left)}
      {top.map(pit)}
      {bank(right)}
      {bottom.map(pit)}
    </div>
  );
}
