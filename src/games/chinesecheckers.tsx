"use client";
import { useEffect, useRef, useState } from "react";
import type { BoardProps, Outcome, TurnGame } from "@/lib/types";
import { SEAT_COLORS } from "@/lib/palette";
import { play } from "@/lib/sound";

// Chinese Checkers on the 121-hole star. Move one step, or chain jumps over any pieces.
// First to fill the opposite corner wins (a corner that's full counts once it holds at least one of your pieces).
type Cube = [number, number, number];
const CELLS: Cube[] = [];
for (let x = -8; x <= 8; x++) for (let z = -8; z <= 8; z++) {
  const y = -x - z;
  if (Math.abs(y) > 8) continue;
  const up = x >= -4 && y >= -4 && z >= -4, down = x <= 4 && y <= 4 && z <= 4;
  if (up || down) CELLS.push([x, y, z]);
}
const INDEX = new Map(CELLS.map((c, i) => [`${c[0]},${c[2]}`, i]));
const idx = (x: number, z: number) => INDEX.get(`${x},${z}`);
const DIRS: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]]; // (dx, dz)
const NEXT = CELLS.map(([x, , z]) => DIRS.map(([dx, dz]) => [idx(x + dx, z + dz), idx(x + 2 * dx, z + 2 * dz)] as const));

// Corners clockwise from the top: top, top-right, bottom-right, bottom, bottom-left, top-left.
const inCamp = ([x, y, z]: Cube, k: number) => [z <= -5, x >= 5, y <= -5, z >= 5, x <= -5, y >= 5][k];
const CAMPS = [0, 1, 2, 3, 4, 5].map((k) => CELLS.flatMap((c, i) => (inCamp(c, k) ? [i] : [])));
const TIPS: Cube[] = [[4, 4, -8], [8, -4, -4], [4, -8, 4], [-4, -4, 8], [-8, 4, 4], [-4, 8, -4]];
const START: Record<number, number[]> = { 2: [3, 0], 3: [3, 5, 1], 4: [3, 4, 0, 1] };
const target = (k: number) => (k + 3) % 6;
const dist = (a: Cube, b: Cube) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]));

type S = { players: number; b: (number | null)[]; turn: number; last: number[] | null; moves: number };
type M = { from: number; to: number };

/** Every hole a piece can reach this turn, with the path to it. */
export function reach(b: S["b"], from: number): Map<number, number[]> {
  const out = new Map<number, number[]>();
  for (const [step] of NEXT[from]) if (step !== undefined && b[step] === null) out.set(step, [from, step]);
  const queue = [[from]];
  const seen = new Set([from]);
  while (queue.length) {
    const path = queue.shift()!, at = path[path.length - 1];
    for (const [over, land] of NEXT[at]) {
      if (over === undefined || land === undefined || b[over] === null || (b[land] !== null && land !== from) || seen.has(land)) continue;
      seen.add(land);
      const p = [...path, land];
      if (land !== from) out.set(land, p);
      queue.push(p);
    }
  }
  return out;
}

const won = (s: S, p: number) => {
  const camp = CAMPS[target(START[s.players][p])];
  return camp.every((i) => s.b[i] !== null) && camp.some((i) => s.b[i] === p);
};

export const game: TurnGame<S, M> = {
  id: "chinese-checkers",
  minPlayers: 2,
  maxPlayers: 4,
  init: (players) => {
    const b: S["b"] = Array(CELLS.length).fill(null);
    START[players].forEach((k, p) => CAMPS[k].forEach((i) => (b[i] = p)));
    return { players, b, turn: 0, last: null, moves: 0 };
  },
  current: (s) => s.turn,
  apply(s, m) {
    if (s.b[m.from] !== s.turn) return s;
    const path = reach(s.b, m.from).get(m.to);
    if (!path) return s;
    const b = [...s.b];
    b[m.from] = null; b[m.to] = s.turn;
    return { ...s, b, last: path, turn: (s.turn + 1) % s.players, moves: s.moves + 1 };
  },
  outcome(s): Outcome {
    for (let p = 0; p < s.players; p++) if (won(s, p)) return { winner: p };
    return s.moves >= 600 ? { winner: null, draw: true } : null;
  },
  ai(s) {
    const me = s.turn, tip = TIPS[target(START[s.players][me])], goal = new Set(CAMPS[target(START[s.players][me])]);
    let best: M | null = null, score = -Infinity;
    s.b.forEach((c, from) => {
      if (c !== me) return;
      const d0 = dist(CELLS[from], tip);
      for (const to of reach(s.b, from).keys()) {
        const d1 = dist(CELLS[to], tip);
        // Progress first; then prefer moving stragglers, filling the goal corner, and not leaving it.
        const v = (d0 - d1) * 10 + d0 * 0.6 + (goal.has(to) ? 3 : 0) - (goal.has(from) ? 4 : 0) + Math.random();
        if (v > score) { score = v; best = { from, to }; }
      }
    });
    return best ?? { from: s.b.indexOf(me), to: s.b.indexOf(me) };
  },
  aiDelay: (s) => 350 + (s.last?.length ?? 2) * 140,
};

const U = 6.2;
const px = (i: number) => { const [x, , z] = CELLS[i]; return [(x + z / 2) * U, z * U * 0.866]; };

export function Board({ state, onMove, disabled, mySeats, colors }: BoardProps<S, M>) {
  const [sel, setSel] = useState<number | null>(null);
  const col = (p: number) => colors?.[p] ?? SEAT_COLORS[p];
  const dests = sel !== null && !disabled ? reach(state.b, sel) : new Map<number, number[]>();
  const moving = useRef<SVGGElement>(null);

  // Glide the last moved piece along its path (each hop of a jump chain).
  useEffect(() => {
    const el = moving.current, path = state.last;
    if (!el || !path) return;
    const [ex, ey] = px(path[path.length - 1]);
    el.animate(path.map((i, k) => { const [x, y] = px(i); return { transform: `translate(${x - ex}px, ${y - ey}px)`, offset: k / (path.length - 1) }; }),
      { duration: 160 * (path.length - 1), easing: "ease-in-out" });
    play("place", 0.5);
  }, [state.last]);

  const owners = START[state.players];
  const click = (i: number) => {
    if (disabled) return;
    if (state.b[i] === state.turn && mySeats.includes(state.turn)) setSel(sel === i ? null : i);
    else if (sel !== null && dests.has(i)) { onMove({ from: sel, to: i }); setSel(null); }
  };
  // The star is two big triangles through the corner holes.
  const star = (sign: 1 | -1) => ([[8, -4], [-4, -4], [-4, 8]] as const)
    .map(([x, z]) => px(idx(x * sign, z * sign)!).join(",")).join(" ");

  return (
    <svg viewBox="-50 -54 100 108" className="w-[min(100cqw,calc((100cqh-80px)*0.92),620px)] select-none">
      <polygon points={star(1)} fill="#2b3036" stroke="#2b3036" strokeWidth="9" strokeLinejoin="round" />
      <polygon points={star(-1)} fill="#2b3036" stroke="#2b3036" strokeWidth="9" strokeLinejoin="round" />
      {owners.map((k, p) => (
        <g key={p}>
          {[k, target(k)].map((camp) => CAMPS[camp].map((i) => { const [x, y] = px(i); return <circle key={`${camp}-${i}`} cx={x} cy={y} r={U * 0.62} fill={col(p)} opacity="0.16" />; }))}
        </g>
      ))}
      {CELLS.map((_, i) => {
        const [x, y] = px(i), c = state.b[i];
        const dest = dests.has(i);
        return (
          <g key={i} onClick={() => click(i)} className={dest || (c === state.turn && !disabled) ? "cursor-pointer" : ""}>
            <circle cx={x} cy={y} r={U * 0.5} fill="transparent" />
            <circle cx={x} cy={y} r={U * 0.22} fill={dest ? "#e9a93c" : "#16191d"} />
          </g>
        );
      })}
      {state.b.map((c, i) => {
        if (c === null) return null;
        const [x, y] = px(i);
        const isLast = state.last?.[state.last.length - 1] === i;
        return (
          <g key={`p${i}`} ref={isLast ? moving : undefined} onClick={() => click(i)} className={c === state.turn && !disabled ? "cursor-pointer" : ""}>
            <circle cx={x} cy={y + 0.5} r={U * 0.4} fill="black" opacity="0.35" />
            <circle cx={x} cy={y} r={U * 0.4} fill={col(c)} stroke="white" strokeWidth="0.55" />
            <circle cx={x - U * 0.12} cy={y - U * 0.13} r={U * 0.1} fill="white" opacity="0.5" />
            {sel === i && <circle cx={x} cy={y} r={U * 0.55} fill="none" stroke="white" strokeWidth="0.6" />}
          </g>
        );
      })}
    </svg>
  );
}
