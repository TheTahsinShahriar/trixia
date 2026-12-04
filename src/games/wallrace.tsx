"use client";
import { useState } from "react";
import type { BoardProps, Outcome, TurnGame } from "@/lib/types";
import { PLAYER } from "@/lib/palette";
import { Icon } from "@/components/Icon";

// Wall Race: get your pawn to the far side of a 9×9 board first. On your turn, step one square or put down
// a two-square wall to slow the other player. Walls can never seal anyone off completely.
const N = 9, G = N - 1, WALLS = 10;
type Wall = { o: "h" | "v"; r: number; c: number }; // anchored at the groove crossing below-right of square (r, c)
type S = { pos: [number, number]; h: boolean[]; v: boolean[]; left: [number, number]; turn: number; winner: number | null; last: Wall | number | null };
type M = { to: number } | { wall: Wall };

const goalRow = (p: number) => (p === 0 ? 0 : N - 1);
/** Is there a wall between neighbouring squares a and b? */
function blocked(s: Pick<S, "h" | "v">, a: number, b: number) {
  const [r, c] = [Math.floor(a / N), a % N], [r2, c2] = [Math.floor(b / N), b % N];
  if (c === c2) { const top = Math.min(r, r2); return (c < G && s.h[top * G + c]) || (c > 0 && s.h[top * G + c - 1]); }
  const left = Math.min(c, c2); return (r < G && s.v[r * G + left]) || (r > 0 && s.v[(r - 1) * G + left]);
}
function steps(s: Pick<S, "h" | "v">, i: number) {
  const r = Math.floor(i / N), c = i % N, out: number[] = [];
  for (const j of [r > 0 ? i - N : -1, r < N - 1 ? i + N : -1, c > 0 ? i - 1 : -1, c < N - 1 ? i + 1 : -1]) if (j >= 0 && !blocked(s, i, j)) out.push(j);
  return out;
}
/** Squares away from the goal row, walking around walls (pawns ignored). */
function dist(s: Pick<S, "h" | "v">, from: number, p: number) {
  const seen = new Set([from]);
  let q = [from], d = 0;
  while (q.length) {
    const next: number[] = [];
    for (const i of q) {
      if (Math.floor(i / N) === goalRow(p)) return d;
      for (const j of steps(s, i)) if (!seen.has(j)) { seen.add(j); next.push(j); }
    }
    q = next; d++;
  }
  return Infinity;
}
/** Where the player to move can go, including jumps over the other pawn. */
export function pawnMoves(s: S): number[] {
  const me = s.pos[s.turn], them = s.pos[1 - s.turn], out: number[] = [];
  for (const j of steps(s, me)) {
    if (j !== them) { out.push(j); continue; }
    // Jump straight over, or to the side when a wall or the edge is behind them.
    const straight = them + (them - me);
    const inLine = Math.abs(them - me) === N ? straight >= 0 && straight < N * N : Math.floor(straight / N) === Math.floor(them / N);
    if (inLine && steps(s, them).includes(straight)) out.push(straight);
    else for (const k of steps(s, them)) if (k !== me && k !== straight) out.push(k);
  }
  return out;
}
function wallFits(s: S, w: Wall) {
  if (w.r < 0 || w.c < 0 || w.r >= G || w.c >= G) return false;
  const k = w.r * G + w.c;
  if (s.h[k] || s.v[k]) return false; // same spot, or crossing
  if (w.o === "h" && ((w.c > 0 && s.h[k - 1]) || (w.c < G - 1 && s.h[k + 1]))) return false;
  if (w.o === "v" && ((w.r > 0 && s.v[k - G]) || (w.r < G - 1 && s.v[k + G]))) return false;
  const t = withWall(s, w);
  return dist(t, s.pos[0], 0) < Infinity && dist(t, s.pos[1], 1) < Infinity;
}
const withWall = (s: S, w: Wall) => {
  const k = w.r * G + w.c;
  return { ...s, h: w.o === "h" ? s.h.map((x, i) => x || i === k) : s.h, v: w.o === "v" ? s.v.map((x, i) => x || i === k) : s.v };
};

export const game: TurnGame<S, M> = {
  id: "wall-race",
  minPlayers: 2,
  maxPlayers: 2,
  init: () => ({ pos: [(N - 1) * N + 4, 4], h: Array(G * G).fill(false), v: Array(G * G).fill(false), left: [WALLS, WALLS], turn: 0, winner: null, last: null }),
  current: (s) => s.turn,
  apply(s, m) {
    if (s.winner !== null) return s;
    const me = s.turn;
    if ("to" in m) {
      if (!pawnMoves(s).includes(m.to)) return s;
      const pos = [...s.pos] as [number, number]; pos[me] = m.to;
      return { ...s, pos, turn: 1 - me, last: m.to, winner: Math.floor(m.to / N) === goalRow(me) ? me : null };
    }
    if (!s.left[me] || !wallFits(s, m.wall)) return s;
    const left = [...s.left] as [number, number]; left[me]--;
    return { ...withWall(s, m.wall), left, turn: 1 - me, last: m.wall };
  },
  outcome: (s): Outcome => (s.winner !== null ? { winner: s.winner } : null),
  ai(s) {
    const me = s.turn, op = 1 - me;
    const myD = dist(s, s.pos[me], me), opD = dist(s, s.pos[op], op);
    // Best step: the one that most shortens my route.
    const moves = pawnMoves(s);
    let step = moves[0], stepD = Infinity;
    for (const j of moves) {
      const d = Math.floor(j / N) === goalRow(me) ? -1 : dist(s, j, me) + Math.random() * 0.3;
      if (d < stepD) { stepD = d; step = j; }
    }
    // Wall only when they're ahead (or level and close), and only if it costs them more than me.
    if (s.left[me] && (opD < myD || (opD === myD && opD <= 4) || opD <= 2)) {
      let best: Wall | null = null, gain = 0.5;
      for (const o of ["h", "v"] as const) for (let r = 0; r < G; r++) for (let c = 0; c < G; c++) {
        const w = { o, r, c };
        if (!wallFits(s, w)) continue;
        const t = withWall(s, w);
        const g = dist(t, s.pos[op], op) - opD - (dist(t, s.pos[me], me) - myD) * 1.1 + Math.random() * 0.2;
        if (g > gain) { gain = g; best = w; }
      }
      if (best && (gain >= 1.5 || opD < myD)) return { wall: best };
    }
    return { to: step };
  },
  aiDelay: () => 550,
};

/* ---------- view ---------- */

const C = 10, GAP = 2.4, P = C + GAP, SIZE = N * C + G * GAP;
const xy = (i: number) => [(i % N) * P, Math.floor(i / N) * P];
function wallRect(w: Wall) {
  const x = w.c * P, y = w.r * P;
  return w.o === "h" ? { x, y: y + C, width: C * 2 + GAP, height: GAP } : { x: x + C, y, width: GAP, height: C * 2 + GAP };
}

export function Board({ state: s, onMove, disabled, colors, names }: BoardProps<S, M>) {
  const col = [colors?.[0] ?? PLAYER.amber, colors?.[1] ?? PLAYER.blue];
  const [walling, setWalling] = useState(false);
  const [o, setO] = useState<"h" | "v">("h");
  const [preview, setPreview] = useState<Wall | null>(null);
  const myTurn = !disabled && s.winner === null;
  const moves = myTurn && !walling ? pawnMoves(s) : [];
  const nameOf = (p: number) => names?.[p] ?? `Player ${p + 1}`;
  const placed: Wall[] = [];
  s.h.forEach((x, k) => x && placed.push({ o: "h", r: Math.floor(k / G), c: k % G }));
  s.v.forEach((x, k) => x && placed.push({ o: "v", r: Math.floor(k / G), c: k % G }));
  const lastWall = s.last && typeof s.last === "object" ? s.last : null;
  const ok = preview ? wallFits(s, preview) : false;

  const tapSquare = (i: number) => {
    if (!myTurn) return;
    if (!walling) { if (moves.includes(i)) onMove({ to: i }); return; }
    const w = { o, r: Math.min(Math.floor(i / N), G - 1), c: Math.min(i % N, G - 1) };
    if (preview && preview.o === w.o && preview.r === w.r && preview.c === w.c && ok) { onMove({ wall: w }); setPreview(null); setWalling(false); }
    else setPreview(w);
  };

  return (
    <div className="flex flex-col items-center gap-3 w-[min(100cqw,calc(100cqh-160px),600px)]">
      <div className="w-full flex justify-between text-sm">
        {[1, 0].map((p) => (
          <span key={p} className={`flex items-center gap-2 ${s.turn === p && s.winner === null ? "text-fg" : "text-muted"}`}>
            <span className="w-3 h-3 rounded-full" style={{ background: col[p] }} />{nameOf(p)}
            <span className="flex gap-[3px]" aria-label={`${s.left[p]} walls left`}>{[...Array(WALLS)].map((_, k) => <span key={k} className={`w-[3px] h-3 rounded-full ${k < s.left[p] ? "bg-[#c9a46a]" : "bg-white/10"}`} />)}</span>
          </span>
        ))}
      </div>
      <svg viewBox={`-2 -2 ${SIZE + 4} ${SIZE + 4}`} className="w-full select-none touch-manipulation">
        {/* Goal rows */}
        <rect x="-2" y="-2" width={SIZE + 4} height="1.2" rx="0.6" fill={col[0]} opacity="0.7" />
        <rect x="-2" y={SIZE + 0.8} width={SIZE + 4} height="1.2" rx="0.6" fill={col[1]} opacity="0.7" />
        {[...Array(N * N).keys()].map((i) => {
          const [x, y] = xy(i), can = moves.includes(i);
          return (
            <g key={i} onClick={() => tapSquare(i)} onMouseEnter={() => walling && myTurn && setPreview({ o, r: Math.min(Math.floor(i / N), G - 1), c: Math.min(i % N, G - 1) })}
              className={myTurn && (can || walling) ? "cursor-pointer" : ""}>
              <rect x={x} y={y} width={C} height={C} rx="1.2" fill={can ? "rgb(255 255 255 / 0.16)" : "rgb(255 255 255 / 0.05)"} className="transition-colors" />
              {can && <circle cx={x + C / 2} cy={y + C / 2} r="1.3" fill="white" opacity="0.5" />}
            </g>
          );
        })}
        {placed.map((w) => {
          const fresh = lastWall && lastWall.o === w.o && lastWall.r === w.r && lastWall.c === w.c;
          return <rect key={`${w.o}${w.r}${w.c}`} {...wallRect(w)} rx="0.8" fill="#c9a46a" className={fresh ? "anim-land" : ""} style={{ transformBox: "fill-box", transformOrigin: "center" }} />;
        })}
        {walling && preview && <rect {...wallRect(preview)} rx="0.8" fill={ok ? "#c9a46a" : "#e5484d"} opacity="0.55" className="pointer-events-none" />}
        {s.pos.map((i, p) => {
          const [x, y] = xy(i);
          return (
            <g key={p} style={{ transform: `translate(${x + C / 2}px, ${y + C / 2}px)`, transition: "transform 0.25s ease-out" }} className="pointer-events-none">
              <circle r="3.6" cy="0.4" fill="black" opacity="0.3" />
              <circle r="3.6" fill={col[p]} />
              <circle r="1.6" fill="white" opacity="0.3" />
            </g>
          );
        })}
      </svg>
      {myTurn && (
        <div className="flex flex-wrap justify-center items-center gap-2">
          <button onClick={() => { setWalling(!walling); setPreview(null); }} disabled={!s.left[s.turn]} className={walling ? "btn-primary" : "btn-secondary"}>
            <Icon name="fence" size={18} />{walling ? "Placing a wall" : `Wall (${s.left[s.turn]})`}
          </button>
          {walling && <button onClick={() => { const n = o === "h" ? "v" : "h"; setO(n); if (preview) setPreview({ ...preview, o: n }); }} className="btn-secondary"><Icon name="rotate_90_degrees_cw" size={18} />{o === "h" ? "Across" : "Down"}</button>}
          {walling && preview && <button onClick={() => { if (ok) { onMove({ wall: preview }); setPreview(null); setWalling(false); } }} disabled={!ok} className="btn-primary"><Icon name="check" size={18} />Place</button>}
        </div>
      )}
      {myTurn && walling && <p className="text-xs text-faint text-center">Tap where the wall should go (its top-left square), then Place. Red means it would block someone in.</p>}
    </div>
  );
}
