"use client";
import { useEffect, useState } from "react";
import { SEAT_COLORS, SEAT_DEEP } from "@/lib/palette";
import type { BoardProps, Outcome, TurnGame } from "@/lib/types";
import { play } from "@/lib/sound";
import { ColorPicker } from "@/components/ColorPicker";

// Token progress: -1 = yard, 0..50 = main track (relative to the seat's start), 51..56 = home column, 57 = finished.
// `seats[p]` is the colour/yard player p chose; `picking` is who is choosing a colour (null once everyone has).
type S = { players: number; seats: number[]; tokens: number[][]; turn: number; sixes: number; lastRoll: number | null; winners: number[]; picking?: number | null };
type Roll = { roll: number; token: number | null };
type M = Roll | { color: number };

const COLORS = SEAT_COLORS;
const SAFE = [0, 8, 13, 21, 26, 34, 39, 47];
const FINISH = 57;

const absPos = (seat: number, prog: number) => (prog < 0 || prog > 50 ? -1 : (prog + seat * 13) % 52);

/** A random colour nobody has taken yet. */
export const pickFree = (taken: number[]) => { const free = [0, 1, 2, 3].filter((c) => !taken.includes(c)); return free[Math.floor(Math.random() * free.length)]; };

export function movable(s: S, roll: number): number[] {
  const t = s.tokens[s.turn];
  return t.flatMap((p, i) => {
    if (p === FINISH) return [];
    if (p === -1) return roll === 6 ? [i] : [];
    return p + roll <= FINISH ? [i] : [];
  });
}

function nextTurn(s: S, from: number) {
  let n = from;
  for (let k = 0; k < s.players; k++) {
    n = (n + 1) % s.players;
    if (!s.winners.includes(n)) return n;
  }
  return from;
}

function apply(s: S, mv: M): S {
  if ("color" in mv) {
    if (s.picking == null || mv.color < 0 || mv.color > 3 || s.seats.includes(mv.color)) return s;
    const seats = s.seats.map((x, i) => (i === s.picking ? mv.color : x));
    return { ...s, seats, picking: s.picking + 1 < s.players ? s.picking + 1 : null };
  }
  if (s.picking != null) return s;
  const m: Roll = mv;
  const tokens = s.tokens.map((t) => t.slice());
  const winners = s.winners.slice();
  const seat = s.seats[s.turn];
  let extra = m.roll === 6;
  if (m.token !== null) {
    const cur = tokens[s.turn][m.token];
    const np = cur === -1 ? 0 : cur + m.roll;
    tokens[s.turn][m.token] = np;
    const a = absPos(seat, np);
    if (a >= 0 && !SAFE.includes(a))
      tokens.forEach((t, pi) => {
        if (pi === s.turn) return;
        t.forEach((p, ti) => {
          if (absPos(s.seats[pi], p) === a) { t[ti] = -1; extra = true; }
        });
      });
    if (np === FINISH) extra = true;
    if (tokens[s.turn].every((p) => p === FINISH) && !winners.includes(s.turn)) winners.push(s.turn);
  }
  const sixes = m.roll === 6 ? s.sixes + 1 : 0;
  if (sixes >= 3) extra = false;
  const done = winners.includes(s.turn);
  const turn = extra && !done ? s.turn : nextTurn({ ...s, winners }, s.turn);
  return { ...s, tokens, winners, turn, sixes: turn === s.turn ? sixes : 0, lastRoll: m.roll };
}

export const game: TurnGame<S, M> = {
  id: "ludo",
  minPlayers: 2,
  maxPlayers: 4,
  init: (n) => ({
    players: n,
    seats: Array(n).fill(-1),
    picking: 0,
    tokens: Array.from({ length: n }, () => [-1, -1, -1, -1]),
    turn: 0, sixes: 0, lastRoll: null, winners: [],
  }),
  current: (s) => s.picking ?? s.turn,
  apply,
  outcome: (s): Outcome => (s.winners.length >= s.players - 1 ? { winner: s.winners[0] } : null),
  ai(s) {
    if (s.picking != null) return { color: pickFree(s.seats) };
    const roll = 1 + Math.floor(Math.random() * 6);
    const opts = movable(s, roll);
    if (!opts.length) return { roll, token: null };
    const score = (i: number) => {
      const after = apply(s, { roll, token: i });
      const captured = after.tokens.some((t, pi) => pi !== s.turn && t.some((p, ti) => p === -1 && s.tokens[pi][ti] !== -1));
      const p = s.tokens[s.turn][i];
      return (captured ? 100 : 0) + (p === -1 ? 50 : 0) + (p + roll === FINISH ? 80 : 0) + (SAFE.includes(absPos(s.seats[s.turn], p + roll)) ? 20 : 0) + p;
    };
    return { roll, token: opts.sort((a, b) => score(b) - score(a))[0] };
  },
};

// --- Board geometry on a 15x15 grid ---
const TRACK: [number, number][] = (() => {
  const t: [number, number][] = [];
  // Start at red's entry (col 1,row 6) and walk clockwise.
  for (let x = 1; x <= 5; x++) t.push([x, 6]);
  for (let y = 5; y >= 0; y--) t.push([6, y]);
  t.push([7, 0]);
  for (let y = 0; y <= 5; y++) t.push([8, y]);
  for (let x = 9; x <= 14; x++) t.push([x, 6]);
  t.push([14, 7]);
  for (let x = 14; x >= 9; x--) t.push([x, 8]);
  for (let y = 9; y <= 14; y++) t.push([8, y]);
  t.push([7, 14]);
  for (let y = 14; y >= 9; y--) t.push([6, y]);
  for (let x = 5; x >= 0; x--) t.push([x, 8]);
  t.push([0, 7]);
  t.push([0, 6]);
  return t;
})();
const HOME: [number, number][][] = [
  [1, 2, 3, 4, 5, 6].map((x) => [x, 7] as [number, number]),
  [1, 2, 3, 4, 5, 6].map((y) => [7, y] as [number, number]),
  [13, 12, 11, 10, 9, 8].map((x) => [x, 7] as [number, number]),
  [13, 12, 11, 10, 9, 8].map((y) => [7, y] as [number, number]),
];
const YARD: [number, number][] = [[1.5, 1.5], [10.5, 1.5], [10.5, 10.5], [1.5, 10.5]];

function cellOf(seat: number, prog: number, idx: number): [number, number] {
  if (prog === -1) return [YARD[seat][0] + (idx % 2) * 2, YARD[seat][1] + Math.floor(idx / 2) * 2];
  if (prog === FINISH) return [7, 7];
  if (prog > 50) return HOME[seat][prog - 51];
  return TRACK[(prog + seat * 13) % 52];
}

const PIPS: Record<number, [number, number][]> = {
  1: [[50, 50]], 2: [[30, 30], [70, 70]], 3: [[30, 30], [50, 50], [70, 70]],
  4: [[30, 30], [70, 30], [30, 70], [70, 70]], 5: [[30, 30], [70, 30], [50, 50], [30, 70], [70, 70]],
  6: [[30, 28], [70, 28], [30, 50], [70, 50], [30, 72], [70, 72]],
};

/** Flat die. While rolling it tumbles and flickers through random faces, then lands on the value. */
export function Die({ value, rolling, color, size = "w-16 h-16" }: { value: number | null; rolling: boolean; color: string; size?: string }) {
  const [face, setFace] = useState(1);
  useEffect(() => {
    if (!rolling) return;
    const t = setInterval(() => setFace(1 + Math.floor(Math.random() * 6)), 70);
    return () => clearInterval(t);
  }, [rolling]);
  const v = rolling ? face : value;
  return (
    <div className={`${size} shrink-0 ${rolling ? "anim-tumble" : value ? "anim-land" : ""}`} key={rolling ? "r" : `v${value}`}>
      <svg viewBox="0 0 100 100" className="w-full h-full">
        <rect x="3" y="3" width="94" height="94" rx="22" fill="#eef1f4" stroke={color} strokeWidth="6" />
        {(v ? PIPS[v] : []).map(([x, y], i) => <circle key={i} cx={x} cy={y} r="8.5" fill="#1f2328" />)}
        {!v && <circle cx="50" cy="50" r="6" fill="#b9c1c9" />}
      </svg>
    </div>
  );
}

// Pawn drawn in a 100-unit box centred on the square: head, collar, flared body and base.
const PAWN_PARTS = (
  <>
    <circle cy="-24" r="15" />
    <path d="M-9-10C-10 4-20 16-25 28H25C20 16 10 4 9-10Z" />
    <ellipse cy="-9" rx="14" ry="4.5" />
    <ellipse cy="29" rx="30" ry="9" />
  </>
);

/** A Ludo pawn: white outline layer underneath, colour on top, a darker base for depth and a small highlight. */
function Pawn({ color, deep, size }: { color: string; deep: string; size: number }) {
  return (
    <g transform={`scale(${size}) translate(0 -4)`}>
      <ellipse cy="37" rx="27" ry="7" fill="black" opacity="0.4" />
      <g fill="white" stroke="white" strokeWidth="9" strokeLinejoin="round">{PAWN_PARTS}</g>
      <g fill={color}>{PAWN_PARTS}</g>
      <ellipse cy="29" rx="30" ry="9" fill={deep} />
      <ellipse cy="-9" rx="14" ry="4.5" fill={deep} />
      <circle cx="-5" cy="-29" r="4.5" fill="white" opacity="0.55" />
    </g>
  );
}

const STAR ="M0,-0.32 L0.094,-0.13 L0.304,-0.099 L0.152,0.049 L0.188,0.258 L0,0.16 L-0.188,0.258 L-0.152,0.049 L-0.304,-0.099 L-0.094,-0.13Z";
// Flat palette, same family as the chess board.
// Dark board to match the app: charcoal track and yard insets, colour only where it carries meaning.
const BOARD = { cell: "#2b3036", line: "#16191d", star: "#68737f", yardInner: "#1c1f24" };

export function Board({ state, onMove, disabled, mySeats, names }: BoardProps<S, M>) {
  const [roll, setRoll] = useState<number | null>(null);
  const [rolling, setRolling] = useState(false);
  const opts = roll !== null ? movable(state, roll) : [];

  // Displayed positions step one square at a time toward the real state, so tokens hop along the track.
  // Captured tokens wait until every advancing token has landed, then return to the yard.
  const [disp, setDisp] = useState(state.tokens);
  useEffect(() => {
    const t = setInterval(() => setDisp((d) => {
      const moving = d.some((row, pi) => row.some((p, ti) => p !== -1 && state.tokens[pi][ti] > p));
      let changed = false;
      const next = d.map((row, pi) => row.map((p, ti) => {
        const target = state.tokens[pi]?.[ti] ?? p;
        if (p === target) return p;
        changed = true;
        if (target === -1) return moving ? p : -1;
        if (p === -1 || target < p) return target;
        return p + 1;
      }));
      if (!changed) { clearInterval(t); return d; }
      return next;
    }), 140);
    return () => clearInterval(t);
  }, [state.tokens]);
  const animating = disp.some((row, pi) => row.some((p, ti) => p !== state.tokens[pi][ti]));

  if (state.picking != null) return <ColorPicker taken={state.seats} picking={state.picking} canPick={!disabled && mySeats.includes(state.picking)} names={names} onPick={(color) => onMove({ color })} />;

  const doRoll = () => {
    const r = 1 + Math.floor(Math.random() * 6);
    setRolling(true);
    play("dice", 0.7);
    setTimeout(() => {
      setRolling(false);
      const ms = movable(state, r);
      if (ms.length === 0 || ms.length === 1 || new Set(ms.map((i) => state.tokens[state.turn][i])).size === 1) {
        setRoll(r);
        setTimeout(() => { setRoll(null); onMove({ roll: r, token: ms[0] ?? null }); }, ms.length ? 250 : 700);
        return;
      }
      setRoll(r);
    }, 650);
  };
  const pick = (i: number) => { if (roll !== null) { onMove({ roll, token: i }); setRoll(null); } };
  const u = 100 / 15;
  const shown = roll ?? state.lastRoll;
  const colour = COLORS[state.seats[state.turn]];
  const homeOf = (seat: number) => HOME[seat].slice(0, 5);

  // Group tokens per cell so stacked tokens fan out instead of overlapping.
  const placed = disp.flatMap((t, pi) => t.map((p, ti) => ({ pi, ti, p, seat: state.seats[pi], c: cellOf(state.seats[pi], p, ti) })));
  const keyOf = (c: [number, number]) => `${c[0]},${c[1]}`;
  const stacks = new Map<string, number[]>();
  placed.forEach((o, k) => stacks.set(keyOf(o.c), [...(stacks.get(keyOf(o.c)) ?? []), k]));

  return (
    <div className="flex flex-col items-center gap-4">
      <svg viewBox="0 0 100 100" className="w-[min(100cqw,calc(100cqh-140px),620px)] select-none rounded-lg border border-line-strong overflow-hidden" style={{ background: BOARD.line }}>
        {/* Yards: solid colour with a light inset holding four token spots. */}
        {[0, 1, 2, 3].map((s) => {
          const [x, y] = [[0, 0], [9, 0], [9, 9], [0, 9]][s];
          const active = state.seats.includes(s);
          return (
            <g key={s} opacity={active ? 1 : 0.35}>
              <rect x={x * u} y={y * u} width={6 * u} height={6 * u} fill={SEAT_DEEP[s]} />
              <rect x={(x + 1) * u} y={(y + 1) * u} width={4 * u} height={4 * u} rx="1.6" fill={BOARD.yardInner} />
              {[0, 1, 2, 3].map((k) => <circle key={k} cx={(YARD[s][0] + (k % 2) * 2 + 0.5) * u} cy={(YARD[s][1] + Math.floor(k / 2) * 2 + 0.5) * u} r={u * 0.4} fill={SEAT_DEEP[s]} opacity="0.45" />)}
            </g>
          );
        })}
        {/* Track: light cells separated by thin lines (the board background shows through). */}
        {TRACK.map(([x, y], i) => {
          const startSeat = [0, 13, 26, 39].indexOf(i);
          return (
            <g key={i}>
              <rect x={x * u + 0.18} y={y * u + 0.18} width={u - 0.36} height={u - 0.36} fill={startSeat >= 0 ? SEAT_DEEP[startSeat] : BOARD.cell} />
              {SAFE.includes(i) && startSeat < 0 && <path d={STAR} transform={`translate(${(x + 0.5) * u} ${(y + 0.5) * u}) scale(${u * 1.05})`} fill={BOARD.star} />}
              {startSeat >= 0 && <path d={STAR} transform={`translate(${(x + 0.5) * u} ${(y + 0.5) * u}) scale(${u * 1.05})`} fill="white" opacity="0.85" />}
            </g>
          );
        })}
        {/* Home columns */}
        {[0, 1, 2, 3].map((s) => homeOf(s).map(([x, y], i) => (
          <rect key={`${s}${i}`} x={x * u + 0.18} y={y * u + 0.18} width={u - 0.36} height={u - 0.36} fill={SEAT_DEEP[s]} />
        )))}
        {/* Centre */}
        {[0, 1, 2, 3].map((s) => {
          const c = 7.5 * u, pts = [[[6, 6], [6, 9]], [[6, 6], [9, 6]], [[9, 6], [9, 9]], [[6, 9], [9, 9]]][s];
          return <polygon key={s} points={`${pts[0][0] * u},${pts[0][1] * u} ${pts[1][0] * u},${pts[1][1] * u} ${c},${c}`} fill={SEAT_DEEP[s]} />;
        })}
        {/* Tokens: flat discs. Each hop bounces; a captured token glides back to its yard. */}
        {placed.map((o, k) => {
          const stack = stacks.get(keyOf(o.c))!;
          const n = stack.length, j = stack.indexOf(k);
          const off = n > 1 ? (j - (n - 1) / 2) * (o.p === FINISH ? 0.55 : 0.3) : 0;
          const clickable = !disabled && o.pi === state.turn && opts.includes(o.ti);
          const [x, y] = o.c;
          const toYard = o.p === -1;
          return (
            <g key={`${o.pi}-${o.ti}`} onClick={() => clickable && pick(o.ti)}
              style={{ cursor: clickable ? "pointer" : "default", transition: `transform ${toYard ? ".55s cubic-bezier(.45,0,.25,1)" : ".14s ease-out"}`, transform: `translate(${(x + 0.5 + off) * u}px, ${(y + 0.5) * u}px)` }}>
              {clickable && <circle r={u * 0.56} fill="none" stroke="white" strokeWidth="0.45"><animate attributeName="r" values={`${u * 0.48};${u * 0.62};${u * 0.48}`} dur="1.1s" repeatCount="indefinite" /></circle>}
              <g key={o.p} className={o.p >= 0 ? "anim-hop" : ""}>
                <Pawn color={COLORS[o.seat]} deep={SEAT_DEEP[o.seat]} size={u * 0.0112} />
              </g>
            </g>
          );
        })}
      </svg>
      <div className="flex items-center gap-3">
        <Die value={shown} rolling={rolling} color={colour} />
        <button onClick={doRoll} disabled={disabled || roll !== null || rolling || animating} className="btn-primary min-w-32">
          {rolling ? "Rolling…" : roll !== null && opts.length > 1 ? "Pick a token" : "Roll dice"}
        </button>
      </div>
    </div>
  );
}
