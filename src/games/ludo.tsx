"use client";
import { useState } from "react";
import type { BoardProps, Outcome, TurnGame } from "@/lib/types";

// Token progress: -1 = yard, 0..50 = main track (relative to the seat's start), 51..56 = home column, 57 = finished.
type S = { players: number; seats: number[]; tokens: number[][]; turn: number; sixes: number; lastRoll: number | null; winners: number[] };
type M = { roll: number; token: number | null };

const COLORS = ["#ef4444", "#22c55e", "#eab308", "#3b82f6"]; // red, green, yellow, blue (clockwise)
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

export function Board({ state, onMove, disabled }: BoardProps<S, M>) {
  const [roll, setRoll] = useState<number | null>(null);
  const opts = roll !== null ? movable(state, roll) : [];
  const doRoll = () => {
    const r = 1 + Math.floor(Math.random() * 6);
    const ms = movable(state, r);
    if (ms.length === 0) { onMove({ roll: r, token: null }); return; }
    if (ms.length === 1 || new Set(ms.map((i) => state.tokens[state.turn][i])).size === 1) { onMove({ roll: r, token: ms[0] }); return; }
    setRoll(r);
  };
  const pick = (i: number) => { if (roll !== null) { onMove({ roll, token: i }); setRoll(null); } };
  const u = 100 / 15;
  const shown = roll ?? state.lastRoll;
  const colour = COLORS[state.seats[state.turn]];
  return (
    <div className="flex flex-col items-center gap-4">
      <svg viewBox="0 0 100 100" className="w-[min(100cqw,calc(100cqh-136px),620px)] rounded-xl border border-line-strong bg-white">
        {[0, 1, 2, 3].map((s) => {
          const [x, y] = [[0, 0], [9, 0], [9, 9], [0, 9]][s];
          return <g key={s}><rect x={x * u} y={y * u} width={6 * u} height={6 * u} fill={COLORS[s]} /><rect x={(x + 0.8) * u} y={(y + 0.8) * u} width={4.4 * u} height={4.4 * u} rx={2} fill="white" /></g>;
        })}
        {TRACK.map(([x, y], i) => {
          const startSeat = [0, 13, 26, 39].indexOf(i);
          return <rect key={i} x={x * u} y={y * u} width={u} height={u} fill={startSeat >= 0 ? COLORS[startSeat] : SAFE.includes(i) ? "#e2e8f0" : "white"} stroke="#94a3b8" strokeWidth={0.15} />;
        })}
        {HOME.map((h, s) => h.slice(0, 5).map(([x, y], i) => <rect key={`${s}${i}`} x={x * u} y={y * u} width={u} height={u} fill={COLORS[s]} stroke="#94a3b8" strokeWidth={0.15} />))}
        {[0, 1, 2, 3].map((s) => {
          const c = 7.5 * u, pts = [[[6, 6], [6, 9]], [[6, 6], [9, 6]], [[9, 6], [9, 9]], [[6, 9], [9, 9]]][s];
          return <polygon key={s} points={`${pts[0][0] * u},${pts[0][1] * u} ${pts[1][0] * u},${pts[1][1] * u} ${c},${c}`} fill={COLORS[s]} />;
        })}
        {state.tokens.flatMap((t, pi) =>
          t.map((p, ti) => {
            const seat = state.seats[pi];
            const sameCell = state.tokens.flatMap((tt, pj) => tt.map((pp, tj) => ({ pj, tj, c: cellOf(state.seats[pj], pp, tj) }))).filter((o) => { const c = cellOf(seat, p, ti); return o.c[0] === c[0] && o.c[1] === c[1]; });
            const k = sameCell.findIndex((o) => o.pj === pi && o.tj === ti);
            const [x, y] = cellOf(seat, p, ti);
            const off = sameCell.length > 1 ? (k - (sameCell.length - 1) / 2) * 0.25 : 0;
            const clickable = !disabled && pi === state.turn && opts.includes(ti);
            return (
              <g key={`${pi}-${ti}`} onClick={() => clickable && pick(ti)} style={{ cursor: clickable ? "pointer" : "default", transition: "transform .3s" }} transform={`translate(${(x + 0.5 + off) * u} ${(y + 0.5) * u})`}>
                {clickable && <circle r={u * 0.55} fill="none" stroke="#0f172a" strokeWidth={0.5}><animate attributeName="r" values={`${u * 0.45};${u * 0.6};${u * 0.45}`} dur="1s" repeatCount="indefinite" /></circle>}
                <circle r={u * 0.38} fill={COLORS[seat]} stroke="white" strokeWidth={0.6} />
              </g>
            );
          }),
        )}
      </svg>
      <div className="flex items-center gap-4">
        <div className="w-12 h-12 rounded-lg bg-white text-black text-2xl font-semibold font-mono flex items-center justify-center" style={{ boxShadow: `0 0 0 2px ${colour}` }}>{shown ?? "–"}</div>
        <button onClick={doRoll} disabled={disabled || roll !== null} className="btn-primary">
          {roll !== null ? "Pick a token" : "Roll dice"}
        </button>
      </div>
    </div>
  );
}
