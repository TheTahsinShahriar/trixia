"use client";
import { useEffect, useState } from "react";
import { SEAT_COLORS, SEAT_DEEP } from "@/lib/palette";
import type { BoardProps, Outcome, TurnGame } from "@/lib/types";
import { play } from "@/lib/sound";
import { ColorPicker } from "@/components/ColorPicker";
import { useAsset, useAssetSet } from "@/lib/assets";

/** Artwork names in the ludo set: a token per colour, the six die faces and the board. */
export const LUDO_KEYS = ["token-red", "token-green", "token-yellow", "token-blue", "die-1", "die-2", "die-3", "die-4", "die-5", "die-6", "board"];
const TOKEN_KEYS = ["token-red", "token-green", "token-yellow", "token-blue"];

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

/** Flat die. While rolling it tumbles and flickers through random faces, then lands on the value.
 *  Give it `onRoll` and the die itself is the control: tap (or Enter/Space) to roll; it pulses while waiting. */
export function Die({ value, rolling, color, size = "w-16 h-16", onRoll }: { value: number | null; rolling: boolean; color: string; size?: string; onRoll?: () => void }) {
  const [face, setFace] = useState(1);
  useEffect(() => {
    if (!rolling) return;
    const t = setInterval(() => setFace(1 + Math.floor(Math.random() * 6)), 70);
    return () => clearInterval(t);
  }, [rolling]);
  const v = rolling ? face : value;
  const art = useAsset("ludo", `die-${v}`);
  const die = (
    <div className={`${size} shrink-0 ${rolling ? "anim-tumble" : value ? "anim-land" : ""}`} key={rolling ? "r" : `v${value}`}>
      {art ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={art} alt={`Die showing ${v}`} draggable={false} className="w-full h-full object-contain" />
      ) : <svg viewBox="0 0 100 100" className="w-full h-full">
        <rect x="3" y="3" width="94" height="94" rx="22" fill="#eef1f4" stroke={color} strokeWidth="6" />
        {(v ? PIPS[v] : []).map(([x, y], i) => <circle key={i} cx={x} cy={y} r="8.5" fill="#1f2328" />)}
        {!v && <circle cx="50" cy="50" r="6" fill="#b9c1c9" />}
      </svg>}
    </div>
  );
  if (!onRoll) return die;
  return (
    <button type="button" onClick={onRoll} aria-label="Roll the dice" title="Tap to roll"
      className="relative rounded-[22%] touch-manipulation active:scale-90 hover:scale-105 transition-transform focus-visible:outline-2 focus-visible:outline-offset-4">
      <span className="absolute -inset-1.5 rounded-[26%] border-2 anim-ping-soft pointer-events-none" style={{ borderColor: color }} />
      {die}
    </button>
  );
}

/** A Ludo token: a map-pin, white rim around a glossy coloured dome, standing on a coloured ring. */
function Pawn({ color, deep, size, art }: { color: string; deep: string; size: number; art?: string }) {
  if (art) return <image href={art} x={-36 * size} y={-44 * size} width={72 * size} height={72 * size} />;
  return (
    <g transform={`scale(${size})`}>
      <ellipse cy="26" rx="27" ry="10" fill={deep} opacity="0.35" />
      <ellipse cy="26" rx="22" ry="8" fill="none" stroke={deep} strokeWidth="5" />
      <path d="M0 27C-6 14-24 4-24-16A24 24 0 1 1 24-16C24 4 6 14 0 27Z" fill="#f4f3ef" stroke="#9c988f" strokeWidth="2.5" strokeLinejoin="round" />
      <circle cy="-16" r="15" fill={color} />
      <path d="M-15-16A15 15 0 0 0 15-16A15 11 0 0 1-15-16Z" fill={deep} opacity="0.55" />
      <ellipse cx="-5" cy="-23" rx="5.5" ry="3.8" fill="white" opacity="0.6" />
    </g>
  );
}

const STAR ="M0,-0.32 L0.094,-0.13 L0.304,-0.099 L0.152,0.049 L0.188,0.258 L0,0.16 L-0.188,0.258 L-0.152,0.049 L-0.304,-0.099 L-0.094,-0.13Z";
// Flat palette, same family as the chess board.
// Dark board to match the app: charcoal track and yard insets, colour only where it carries meaning.
// A light board like the printed classic, in soft paper tones and the app's slightly muted seat colours.
const BOARD = { cell: "#efede7", line: "#c4bfb4", star: "#a29d92", yardInner: "#efede7" };

export function Board({ state, onMove, disabled, mySeats, names }: BoardProps<S, M>) {
  const [roll, setRoll] = useState<number | null>(null);
  const art = useAssetSet("ludo");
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
    <div className="flex flex-col land-row items-center gap-4">
      <svg viewBox="0 0 100 100" className="sq-board select-none rounded-xl border border-line-strong overflow-hidden shadow-[0_8px_30px_rgb(0_0_0/0.35)]" style={{ background: BOARD.line }}>
        {/* Yards: solid colour with a light inset holding four token spots. */}
        {[0, 1, 2, 3].map((s) => {
          const [x, y] = [[0, 0], [9, 0], [9, 9], [0, 9]][s];
          const active = state.seats.includes(s);
          return (
            <g key={s} opacity={active ? 1 : 0.35}>
              <rect x={x * u} y={y * u} width={6 * u} height={6 * u} fill={COLORS[s]} />
              <rect x={(x + 1) * u} y={(y + 1) * u} width={4 * u} height={4 * u} rx="0.8" fill={BOARD.yardInner} stroke={SEAT_DEEP[s]} strokeWidth="0.35" />
              {[0, 1, 2, 3].map((k) => <circle key={k} cx={(YARD[s][0] + (k % 2) * 2 + 0.5) * u} cy={(YARD[s][1] + Math.floor(k / 2) * 2 + 0.5) * u} r={u * 0.42} fill={COLORS[s]} opacity="0.9" />)}
            </g>
          );
        })}
        {/* Track: light cells separated by thin lines (the board background shows through). */}
        {TRACK.map(([x, y], i) => {
          const startSeat = [0, 13, 26, 39].indexOf(i);
          return (
            <g key={i}>
              <rect x={x * u + 0.18} y={y * u + 0.18} width={u - 0.36} height={u - 0.36} fill={startSeat >= 0 ? COLORS[startSeat] : BOARD.cell} />
              {SAFE.includes(i) && startSeat < 0 && <path d={STAR} transform={`translate(${(x + 0.5) * u} ${(y + 0.5) * u}) scale(${u * 1.05})`} fill="white" stroke={BOARD.star} strokeWidth="0.035" strokeLinejoin="round" />}
              {startSeat >= 0 && <path d={STAR} transform={`translate(${(x + 0.5) * u} ${(y + 0.5) * u}) scale(${u * 1.05})`} fill="white" opacity="0.9" />}
            </g>
          );
        })}
        {/* Home columns */}
        {[0, 1, 2, 3].map((s) => homeOf(s).map(([x, y], i) => (
          <rect key={`${s}${i}`} x={x * u + 0.18} y={y * u + 0.18} width={u - 0.36} height={u - 0.36} fill={COLORS[s]} />
        )))}
        {/* Arrows on the square where each colour turns into its home lane. */}
        {([[0, 7, 0], [7, 0, 90], [14, 7, 180], [7, 14, 270]] as const).map(([x, y, rot], s) => (
          <path key={s} d="M-1.3 0H1.3M0.4-0.9L1.3 0L0.4 0.9" transform={`translate(${(x + 0.5) * u} ${(y + 0.5) * u}) rotate(${rot})`} fill="none" stroke={COLORS[s]} strokeWidth="0.45" strokeLinecap="round" strokeLinejoin="round" />
        ))}
        {/* Centre */}
        {[0, 1, 2, 3].map((s) => {
          const c = 7.5 * u, pts = [[[6, 6], [6, 9]], [[6, 6], [9, 6]], [[9, 6], [9, 9]], [[6, 9], [9, 9]]][s];
          return <polygon key={s} points={`${pts[0][0] * u},${pts[0][1] * u} ${pts[1][0] * u},${pts[1][1] * u} ${c},${c}`} fill={COLORS[s]} />;
        })}
        {/* A custom board image, when there is one, covers the drawn board. */}
        {art.board && <image href={art.board} width="100" height="100" preserveAspectRatio="xMidYMid slice" />}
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
              {clickable && <circle r={u * 0.56} fill="none" stroke="#1f2328" strokeWidth="0.45"><animate attributeName="r" values={`${u * 0.48};${u * 0.62};${u * 0.48}`} dur="1.1s" repeatCount="indefinite" /></circle>}
              <g key={o.p} className={o.p >= 0 ? "anim-hop" : ""}>
                <Pawn color={COLORS[o.seat]} deep={SEAT_DEEP[o.seat]} size={u * 0.016} art={art[TOKEN_KEYS[o.seat]]} />
              </g>
            </g>
          );
        })}
      </svg>
      <div className="flex land-col items-center gap-3">
        <Die value={shown} rolling={rolling} color={colour} size="w-[clamp(56px,9cqmin,84px)] h-[clamp(56px,9cqmin,84px)]"
          onRoll={disabled || roll !== null || rolling || animating ? undefined : doRoll} />
        <span className="text-sm text-muted min-w-28">
          {rolling ? "Rolling…" : roll !== null && opts.length > 1 ? "Pick a token" : !disabled && !animating && roll === null ? "Tap the die to roll" : ""}
        </span>
      </div>
    </div>
  );
}
