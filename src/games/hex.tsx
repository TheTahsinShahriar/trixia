"use client";
import type { BoardProps, Outcome, TurnGame } from "@/lib/types";
import { PLAYER } from "@/lib/palette";

// Hex on an 11×11 rhombus. Red joins top to bottom, blue joins left to right. Someone always wins: no draws.
const N = 11;
type S = { b: (number | null)[]; turn: number; last: number | null; path: number[] };
type M = number;

const nbrs = (i: number) => {
  const r = Math.floor(i / N), c = i % N, out: number[] = [];
  for (const [dr, dc] of [[-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0]]) {
    const y = r + dr, x = c + dc;
    if (y >= 0 && y < N && x >= 0 && x < N) out.push(y * N + x);
  }
  return out;
};
const NB = [...Array(N * N).keys()].map(nbrs);
const starts = (p: number) => [...Array(N).keys()].map((k) => (p === 0 ? k : k * N));
const isEnd = (p: number, i: number) => (p === 0 ? Math.floor(i / N) === N - 1 : i % N === N - 1);

/** A winning chain for p, if there is one: breadth-first from p's first edge to the far edge. */
function winningPath(b: S["b"], p: number): number[] {
  const prev = new Map<number, number>();
  const q = starts(p).filter((i) => b[i] === p);
  q.forEach((i) => prev.set(i, -1));
  while (q.length) {
    const i = q.shift()!;
    if (isEnd(p, i)) { const path = []; for (let k = i; k !== -1; k = prev.get(k)!) path.push(k); return path; }
    for (const j of NB[i]) if (b[j] === p && !prev.has(j)) { prev.set(j, i); q.push(j); }
  }
  return [];
}

/** Fewest empty cells p still needs to connect (own stones are free, the opponent's block). 0-1 BFS. */
function distance(b: S["b"], p: number): number {
  const d = Array(N * N).fill(Infinity), dq: number[] = [];
  for (const i of starts(p)) {
    if (b[i] === 1 - p) continue;
    const w = b[i] === p ? 0 : 1;
    if (w < d[i]) { d[i] = w; if (w) dq.push(i); else dq.unshift(i); }
  }
  while (dq.length) {
    const i = dq.shift()!;
    if (isEnd(p, i)) return d[i];
    for (const j of NB[i]) {
      if (b[j] === 1 - p) continue;
      const w = b[j] === p ? 0 : 1;
      if (d[i] + w < d[j]) { d[j] = d[i] + w; if (w) dq.push(j); else dq.unshift(j); }
    }
  }
  return 99;
}

export const game: TurnGame<S, M> = {
  id: "hex",
  minPlayers: 2,
  maxPlayers: 2,
  init: () => ({ b: Array(N * N).fill(null), turn: 0, last: null, path: [] }),
  current: (s) => s.turn,
  apply(s, i) {
    if (s.path.length || s.b[i] !== null || i < 0 || i >= N * N) return s;
    const b = s.b.map((x, j) => (j === i ? s.turn : x));
    return { b, turn: 1 - s.turn, last: i, path: winningPath(b, s.turn) };
  },
  outcome: (s): Outcome => (s.path.length ? { winner: s.b[s.path[0]] } : null),
  ai(s) {
    const me = s.turn, b = s.b.slice();
    if (b.every((x) => x === null)) return Math.floor((N * N) / 2) + (Math.random() < 0.5 ? 1 : -1);
    // Try each empty cell near the action: the best one shortens my path most and lengthens theirs most.
    let best = -1, score = -Infinity;
    for (let i = 0; i < N * N; i++) {
      if (b[i] !== null) continue;
      const near = NB[i].some((j) => b[j] !== null) || NB[i].some((j) => NB[j].some((k) => b[k] !== null));
      if (!near) continue;
      b[i] = me;
      const mine = distance(b, me), theirs = distance(b, 1 - me);
      b[i] = null;
      if (mine === 0) return i;
      const v = theirs * 1.05 - mine + Math.random() * 0.4;
      if (v > score) { score = v; best = i; }
    }
    return best >= 0 ? best : b.findIndex((x) => x === null);
  },
  aiDelay: () => 500,
};

/* ---------- view ---------- */

const R = 1; // hex radius
const W = Math.sqrt(3) * R;
const pos = (i: number) => { const r = Math.floor(i / N), c = i % N; return [W * (c + r / 2) + W, 1.5 * R * r + 1.6 * R]; };
const hexPath = (x: number, y: number, k = 0.96) => {
  const pts = [...Array(6).keys()].map((a) => { const t = (Math.PI / 3) * a + Math.PI / 6; return `${(x + Math.cos(t) * R * k).toFixed(3)},${(y + Math.sin(t) * R * k).toFixed(3)}`; });
  return `M${pts.join("L")}Z`;
};
const VW = W * (N + (N - 1) / 2) + W * 2, VH = 1.5 * R * (N - 1) + 3.2 * R;

export function Board({ state: s, onMove, disabled, colors }: BoardProps<S, M>) {
  const col = [colors?.[0] ?? PLAYER.red, colors?.[1] ?? PLAYER.blue];
  const over = s.path.length > 0;
  const corner = (r: number, c: number) => pos(r * N + c);
  // Edge bands: red along the top and bottom rows, blue down the left and right.
  const [tl, tr, bl, br] = [corner(0, 0), corner(0, N - 1), corner(N - 1, 0), corner(N - 1, N - 1)];
  const e = 1.25;
  return (
    <svg viewBox={`0 0 ${VW} ${VH}`} className="w-[min(100cqw,calc((100cqh-40px)*1.5),900px)] select-none">
      <path d={`M${tl[0] - W * 0.6},${tl[1] - e}L${tr[0] + W * 0.6},${tr[1] - e}`} stroke={col[0]} strokeWidth="0.35" strokeLinecap="round" opacity="0.85" />
      <path d={`M${bl[0] - W * 0.6},${bl[1] + e}L${br[0] + W * 0.6},${br[1] + e}`} stroke={col[0]} strokeWidth="0.35" strokeLinecap="round" opacity="0.85" />
      <path d={`M${tl[0] - W * 0.75},${tl[1] - 0.5}L${bl[0] - W * 0.75},${bl[1] + 0.5}`} stroke={col[1]} strokeWidth="0.35" strokeLinecap="round" opacity="0.85" />
      <path d={`M${tr[0] + W * 0.75},${tr[1] - 0.5}L${br[0] + W * 0.75},${br[1] + 0.5}`} stroke={col[1]} strokeWidth="0.35" strokeLinecap="round" opacity="0.85" />
      {s.b.map((p, i) => {
        const [x, y] = pos(i);
        const canPlay = !disabled && !over && p === null;
        return (
          <g key={i} onClick={canPlay ? () => onMove(i) : undefined} className={canPlay ? "cursor-pointer group" : ""}>
            <path d={hexPath(x, y)} fill="rgb(255 255 255 / 0.05)" stroke="rgb(255 255 255 / 0.14)" strokeWidth="0.05" className={canPlay ? "group-hover:fill-white/15 transition-colors" : ""} />
            {p !== null && (
              <g className={i === s.last ? "anim-land" : ""} style={{ transformBox: "fill-box", transformOrigin: "center" }}>
                <path d={hexPath(x, y, 0.82)} fill={col[p]} opacity={over && !s.path.includes(i) ? 0.55 : 1} />
                {i === s.last && !over && <circle cx={x} cy={y} r="0.18" fill="white" opacity="0.85" />}
              </g>
            )}
          </g>
        );
      })}
      {over && (
        <polyline points={s.path.map((i) => pos(i).join(",")).join(" ")} fill="none" stroke="white" strokeWidth="0.16" strokeLinecap="round" strokeLinejoin="round" opacity="0.85"
          pathLength={1} style={{ animation: "draw-line 0.9s ease-out both" }} />
      )}
    </svg>
  );
}
