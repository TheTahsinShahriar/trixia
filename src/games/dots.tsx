"use client";
import { PLAYER } from "@/lib/palette";
import type { BoardProps, Outcome, TurnGame } from "@/lib/types";

// Dots and Boxes, 2 to 4 players on a 5×5 grid of boxes. Draw a line; close a box to claim it and go again.
const N = 5;
const H = (N + 1) * N; // horizontal edges: row r (0..N), col c (0..N-1) → r*N + c
const E = H * 2;       // vertical edges after them: row r (0..N-1), col c (0..N) → H + r*(N+1) + c
type S = { players: number; lines: (number | null)[]; boxes: (number | null)[]; turn: number; last: number | null };
type M = number;

export const COLORS = [PLAYER.blue, PLAYER.red, PLAYER.green, PLAYER.amber, "#2fa8b8", "#d4689a"];

const edgesOf = (b: number) => {
  const r = Math.floor(b / N), c = b % N;
  return [r * N + c, (r + 1) * N + c, H + r * (N + 1) + c, H + r * (N + 1) + c + 1];
};
const boxesOf = (e: number): number[] => {
  if (e < H) { const r = Math.floor(e / N), c = e % N; return [r - 1, r].filter((x) => x >= 0 && x < N).map((x) => x * N + c); }
  const k = e - H, r = Math.floor(k / (N + 1)), c = k % (N + 1);
  return [c - 1, c].filter((x) => x >= 0 && x < N).map((x) => r * N + x);
};
const sides = (s: S, b: number) => edgesOf(b).filter((e) => s.lines[e] !== null).length;

function outcome(s: S): Outcome {
  if (s.boxes.some((b) => b === null)) return null;
  const score = [...Array(s.players).keys()].map((p) => s.boxes.filter((b) => b === p).length);
  const top = Math.max(...score), leaders = score.filter((x) => x === top).length;
  return leaders > 1 ? { winner: null, draw: true } : { winner: score.indexOf(top) };
}

export const game: TurnGame<S, M> = {
  id: "dots-boxes",
  minPlayers: 2,
  maxPlayers: 6,
  init: (players) => ({ players, lines: Array(E).fill(null), boxes: Array(N * N).fill(null), turn: 0, last: null }),
  current: (s) => s.turn,
  apply(s, e) {
    if (s.lines[e] !== null) return s;
    const lines = s.lines.map((l, i) => (i === e ? s.turn : l));
    const boxes = [...s.boxes];
    let scored = false;
    for (const b of boxesOf(e)) if (edgesOf(b).every((x) => lines[x] !== null)) { boxes[b] = s.turn; scored = true; }
    return { ...s, lines, boxes, last: e, turn: scored ? s.turn : (s.turn + 1) % s.players };
  },
  outcome,
  ai(s) {
    const free = s.lines.flatMap((l, i) => (l === null ? [i] : []));
    // 1. Take any box that's ready. 2. Otherwise avoid giving one away. 3. Otherwise give away the fewest.
    const closes = free.find((e) => boxesOf(e).some((b) => sides(s, b) === 3));
    if (closes !== undefined) return closes;
    const safe = free.filter((e) => boxesOf(e).every((b) => sides(s, b) < 2));
    if (safe.length) return safe[Math.floor(Math.random() * safe.length)];
    const cost = (e: number) => {
      let t = game.apply({ ...s, turn: 1 }, e), n = 0;
      for (;;) {
        const f = t.lines.findIndex((l, i) => l === null && boxesOf(i).some((b) => sides(t, b) === 3));
        if (f < 0) return n;
        t = game.apply(t, f); n++;
      }
    };
    return free.reduce((a, b) => (cost(b) < cost(a) ? b : a));
  },
};

export function Board({ state, onMove, disabled, players, colors }: BoardProps<S, M>) {
  const COL = COLORS.map((_, p) => p).map((p) => colors?.[p] ?? COLORS[p]);
  const U = 100 / (N + 0.6), o = U * 0.3, at = (k: number) => o + k * U;
  const score = (p: number) => state.boxes.filter((b) => b === p).length;
  const line = (e: number) => {
    const horiz = e < H;
    const [r, c] = horiz ? [Math.floor(e / N), e % N] : [Math.floor((e - H) / (N + 1)), (e - H) % (N + 1)];
    const [x1, y1, x2, y2] = horiz ? [at(c), at(r), at(c + 1), at(r)] : [at(c), at(r), at(c), at(r + 1)];
    const owner = state.lines[e];
    return (
      <g key={e} className={owner === null && !disabled ? "group cursor-pointer" : ""} onClick={() => owner === null && !disabled && onMove(e)}>
        <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="transparent" strokeWidth={U * 0.32} />
        {owner === null
          ? <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={COL[state.turn]} strokeWidth="1.7" strokeLinecap="round" className="opacity-0 group-hover:opacity-60 transition-opacity" />
          : <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={COL[owner]} strokeWidth="1.9" strokeLinecap="round"
              className={e === state.last ? "anim-draw" : ""} pathLength={1} />}
      </g>
    );
  };
  return (
    <div className="flex flex-col items-center gap-4">
      <svg viewBox="0 0 100 100" className="w-[min(100cqw,calc(100cqh-80px),660px)] select-none">
        {state.boxes.map((b, i) => b !== null && (
          <rect key={i} x={at(i % N) + 1} y={at(Math.floor(i / N)) + 1} width={U - 2} height={U - 2} rx="1.5" fill={COL[b]} opacity="0.28" className="fade-up" />
        ))}
        {[...Array(E).keys()].map(line)}
        {[...Array((N + 1) ** 2)].map((_, i) => <circle key={i} cx={at(i % (N + 1))} cy={at(Math.floor(i / (N + 1)))} r="1.6" fill="#ededed" />)}
      </svg>
      <div className="flex gap-6 text-base font-medium tabular-nums">
        {[...Array(players).keys()].map((p) => (
          <span key={p} className={`flex items-center gap-2 ${state.turn === p ? "text-fg" : "text-muted"}`}>
            <span className="w-3.5 h-3.5 rounded-full" style={{ background: COL[p] }} />{score(p)}
          </span>
        ))}
      </div>
    </div>
  );
}
