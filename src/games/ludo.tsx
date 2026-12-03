"use client";
import { useEffect, useState } from "react";
import type { BoardProps, Outcome, TurnGame } from "@/lib/types";
import { play } from "@/lib/sound";

// Token progress: -1 = yard, 0..50 = main track (relative to the seat's start), 51..56 = home column, 57 = finished.
type S = { players: number; seats: number[]; tokens: number[][]; turn: number; sixes: number; lastRoll: number | null; winners: number[] };
type M = { roll: number; token: number | null };

const COLORS = ["#ef4444", "#22c55e", "#eab308", "#3b82f6"]; // muted via opacity on the dark board // red, green, yellow, blue (clockwise)
const SAFE = [0, 8, 13, 21, 26, 34, 39, 47];
const FINISH = 57;

const absPos = (seat: number, prog: number) => (prog < 0 || prog > 50 ? -1 : (prog + seat * 13) % 52);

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

function apply(s: S, m: M): S {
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
    seats: n === 2 ? [0, 2] : n === 3 ? [0, 1, 2] : [0, 1, 2, 3],
    tokens: Array.from({ length: n }, () => [-1, -1, -1, -1]),
    turn: 0, sixes: 0, lastRoll: null, winners: [],
  }),
  current: (s) => s.turn,
  apply,
  outcome: (s): Outcome => (s.winners.length >= s.players - 1 ? { winner: s.winners[0] } : null),
  ai(s) {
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
  1: [[50, 50]], 2: [[28, 28], [72, 72]], 3: [[28, 28], [50, 50], [72, 72]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]], 5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
  6: [[28, 26], [72, 26], [28, 50], [72, 50], [28, 74], [72, 74]],
};

function Die({ value, rolling, color }: { value: number | null; rolling: boolean; color: string }) {
  return (
    <svg viewBox="0 0 100 100" className={`w-12 h-12 ${rolling ? "animate-[spin_0.5s_ease-out]" : ""}`}>
      <rect x="4" y="4" width="92" height="92" rx="20" fill="#f4f4f5" stroke={color} strokeWidth="5" />
      {(value ? PIPS[value] : []).map(([x, y], i) => <circle key={i} cx={x} cy={y} r="9" fill="#18181b" />)}
      {!value && <text x="50" y="62" textAnchor="middle" fontSize="34" fill="#a1a1aa" fontFamily="var(--font-geist-mono)">?</text>}
    </svg>
  );
}

const STAR = "M0,-0.32 L0.094,-0.13 L0.304,-0.099 L0.152,0.049 L0.188,0.258 L0,0.16 L-0.188,0.258 L-0.152,0.049 L-0.304,-0.099 L-0.094,-0.13Z";

export function Board({ state, onMove, disabled }: BoardProps<S, M>) {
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
    }, 450);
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
      <svg viewBox="-1 -1 102 102" className="w-[min(100cqw,calc(100cqh-140px),620px)] select-none">
        <rect x="-1" y="-1" width="102" height="102" rx="3" fill="#111" stroke="rgb(255 255 255 / 0.12)" strokeWidth="0.4" />
        {/* Yards */}
        {[0, 1, 2, 3].map((s) => {
          const [x, y] = [[0, 0], [9, 0], [9, 9], [0, 9]][s];
          const active = state.seats.includes(s);
          return (
            <g key={s} opacity={active ? 1 : 0.25}>
              <rect x={x * u + 0.8} y={y * u + 0.8} width={6 * u - 1.6} height={6 * u - 1.6} rx="2.5" fill={COLORS[s]} fillOpacity="0.14" stroke={COLORS[s]} strokeOpacity="0.6" strokeWidth="0.4" />
              <rect x={(x + 1) * u} y={(y + 1) * u} width={4 * u} height={4 * u} rx="2" fill="#0a0a0a" />
              {[0, 1, 2, 3].map((k) => <circle key={k} cx={(YARD[s][0] + (k % 2) * 2 + 0.5) * u} cy={(YARD[s][1] + Math.floor(k / 2) * 2 + 0.5) * u} r={u * 0.42} fill="none" stroke={COLORS[s]} strokeOpacity="0.35" strokeWidth="0.35" />)}
            </g>
          );
        })}
        {/* Track */}
        {TRACK.map(([x, y], i) => {
          const startSeat = [0, 13, 26, 39].indexOf(i);
          return (
            <g key={i}>
              <rect x={x * u + 0.15} y={y * u + 0.15} width={u - 0.3} height={u - 0.3} rx="0.6"
                fill={startSeat >= 0 ? COLORS[startSeat] : "#1c1c1c"} fillOpacity={startSeat >= 0 ? 0.55 : 1} />
              {SAFE.includes(i) && startSeat < 0 && <path d={STAR} transform={`translate(${(x + 0.5) * u} ${(y + 0.5) * u}) scale(${u})`} fill="rgb(255 255 255 / 0.28)" />}
            </g>
          );
        })}
        {/* Home columns */}
        {[0, 1, 2, 3].map((s) => homeOf(s).map(([x, y], i) => (
          <rect key={`${s}${i}`} x={x * u + 0.15} y={y * u + 0.15} width={u - 0.3} height={u - 0.3} rx="0.6" fill={COLORS[s]} fillOpacity={0.35 + i * 0.08} />
        )))}
        {/* Centre */}
        {[0, 1, 2, 3].map((s) => {
          const c = 7.5 * u, pts = [[[6, 6], [6, 9]], [[6, 6], [9, 6]], [[9, 6], [9, 9]], [[6, 9], [9, 9]]][s];
          return <polygon key={s} points={`${pts[0][0] * u},${pts[0][1] * u} ${pts[1][0] * u},${pts[1][1] * u} ${c},${c}`} fill={COLORS[s]} fillOpacity="0.7" stroke="#111" strokeWidth="0.4" />;
        })}
        {/* Tokens */}
        {placed.map((o, k) => {
          const stack = stacks.get(keyOf(o.c))!;
          const n = stack.length, j = stack.indexOf(k);
          const off = n > 1 ? (j - (n - 1) / 2) * (o.p === FINISH ? 0.55 : 0.3) : 0;
          const clickable = !disabled && o.pi === state.turn && opts.includes(o.ti);
          const [x, y] = o.c;
          return (
            <g key={`${o.pi}-${o.ti}`} onClick={() => clickable && pick(o.ti)} style={{ cursor: clickable ? "pointer" : "default", transition: "transform .13s ease-out", transform: `translate(${(x + 0.5 + off) * u}px, ${(y + 0.5) * u}px)` }}>
              {clickable && <circle r={u * 0.62} fill="none" stroke="white" strokeWidth="0.45"><animate attributeName="r" values={`${u * 0.5};${u * 0.66};${u * 0.5}`} dur="1.1s" repeatCount="indefinite" /></circle>}
              <circle r={u * 0.36} cy={u * 0.06} fill="black" opacity="0.45" />
              <circle r={u * 0.36} fill={COLORS[o.seat]} stroke="#fafafa" strokeWidth="0.45" />
              <circle r={u * 0.14} cx={-u * 0.09} cy={-u * 0.1} fill="white" opacity="0.45" />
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
