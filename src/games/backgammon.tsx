"use client";
import { useState } from "react";
import type { BoardProps, Outcome, TurnGame } from "@/lib/types";
import { Die } from "./ludo";

// Backgammon, one game to 15 checkers borne off (no doubling cube).
// Points 0–23. Light (seat 0) moves from 23 down to 0 and bears off below 0; dark (seat 1) moves the other way.
// pts[i] > 0 counts light checkers, < 0 dark ones. The roller picks the dice values (like Yacht), so online play replays.
type S = {
  pts: number[]; bar: [number, number]; off: [number, number]; turn: number;
  dice: number[]; rolled: number[]; winner: number | null; moved: { from: number; to: number }[]; note: string;
};
type M = { roll: [number, number] } | { from: number; die: number };
export const OFF = -2, BAR = -1;

const sign = (p: number) => (p === 0 ? 1 : -1);
const rel = (p: number, i: number) => (p === 0 ? i : 23 - i); // a point counted from the player's own home end
const abs = rel;
const own = (s: S, p: number, i: number) => Math.max(0, s.pts[i] * sign(p));
const theirs = (s: S, p: number, i: number) => Math.max(0, -s.pts[i] * sign(p));

function allHome(s: S, p: number) {
  if (s.bar[p]) return false;
  for (let i = 0; i < 24; i++) if (own(s, p, i) && rel(p, i) > 5) return false;
  return true;
}
/** Where a checker from `from` lands with `die`, or null if it can't. */
function target(s: S, p: number, from: number, die: number): number | null {
  if (s.bar[p] && from !== BAR) return null;
  if (from === BAR) { if (!s.bar[p]) return null; }
  else if (!own(s, p, from)) return null;
  const r = from === BAR ? 24 - die : rel(p, from) - die;
  if (r < 0) {
    if (!allHome(s, p)) return null;
    if (r === -1) return OFF;
    // Overshooting is allowed only from the highest occupied point.
    for (let k = rel(p, from) + 1; k <= 5; k++) if (own(s, p, abs(p, k))) return null;
    return OFF;
  }
  const to = abs(p, r);
  return theirs(s, p, to) >= 2 ? null : to;
}
function step(s: S, from: number, die: number): S {
  const p = s.turn, to = target(s, p, from, die)!;
  const pts = [...s.pts], bar = [...s.bar] as [number, number], off = [...s.off] as [number, number];
  if (from === BAR) bar[p]--; else pts[from] -= sign(p);
  if (to === OFF) off[p]++;
  else {
    if (theirs(s, p, to) === 1) { pts[to] = 0; bar[1 - p]++; } // hit
    pts[to] += sign(p);
  }
  const k = s.dice.indexOf(die);
  return { ...s, pts, bar, off, dice: [...s.dice.slice(0, k), ...s.dice.slice(k + 1)], moved: [...s.moved, { from, to }] };
}
function singleSteps(s: S): { from: number; die: number }[] {
  const out: { from: number; die: number }[] = [];
  for (const die of new Set(s.dice)) {
    if (s.bar[s.turn]) { if (target(s, s.turn, BAR, die) !== null) out.push({ from: BAR, die }); continue; }
    for (let i = 0; i < 24; i++) if (target(s, s.turn, i, die) !== null) out.push({ from: i, die });
  }
  return out;
}
const keyOf = (s: S) => `${s.pts.join(",")}|${s.bar}|${s.off}|${s.dice.join("")}`;
function maxDepth(s: S, memo: Map<string, number>): number {
  const k = keyOf(s);
  if (memo.has(k)) return memo.get(k)!;
  let best = 0;
  if (s.off[s.turn] < 15) for (const m of singleSteps(s)) { best = Math.max(best, 1 + maxDepth(step(s, m.from, m.die), memo)); if (best === s.dice.length) break; }
  memo.set(k, best);
  return best;
}
/** Steps allowed now: you must use as many dice as possible, and the larger die if only one can be used. */
export function legalSteps(s: S): { from: number; die: number }[] {
  if (!s.dice.length || s.winner !== null) return [];
  const memo = new Map<string, number>();
  const all = singleSteps(s).map((m) => ({ m, d: 1 + maxDepth(step(s, m.from, m.die), memo) }));
  const most = Math.max(0, ...all.map((x) => x.d));
  let ok = all.filter((x) => x.d === most).map((x) => x.m);
  if (most === 1 && s.dice.length === 2 && s.dice[0] !== s.dice[1]) {
    const hi = Math.max(...ok.map((m) => m.die));
    ok = ok.filter((m) => m.die === hi);
  }
  return ok;
}
function endTurnIfStuck(s: S): S {
  if (s.winner !== null || !s.dice.length || legalSteps(s).length) return s;
  return { ...s, dice: [], turn: 1 - s.turn, note: s.moved.length ? "" : "No moves" };
}

export const game: TurnGame<S, M> = {
  id: "backgammon",
  minPlayers: 2,
  maxPlayers: 2,
  init: () => {
    const pts = Array(24).fill(0);
    for (const [i, n] of [[23, 2], [12, 5], [7, 3], [5, 5]]) { pts[i] = n; pts[23 - i] = -n; }
    return { pts, bar: [0, 0], off: [0, 0], turn: 0, dice: [], rolled: [], winner: null, moved: [], note: "" };
  },
  current: (s) => s.turn,
  apply(s, m) {
    if (s.winner !== null) return s;
    if ("roll" in m) {
      if (s.dice.length || !m.roll.every((v) => Number.isInteger(v) && v >= 1 && v <= 6)) return s;
      const [a, b] = m.roll;
      const t: S = { ...s, rolled: [a, b], dice: a === b ? [a, a, a, a] : [a, b], moved: [], note: "" };
      return endTurnIfStuck(t);
    }
    if (!legalSteps(s).some((x) => x.from === m.from && x.die === m.die)) return s;
    let t = step(s, m.from, m.die);
    if (t.off[s.turn] === 15) return { ...t, winner: s.turn, dice: [] };
    if (!t.dice.length) t = { ...t, turn: 1 - s.turn };
    return endTurnIfStuck(t);
  },
  outcome: (s): Outcome => (s.winner !== null ? { winner: s.winner } : null),
  ai(s) {
    if (!s.dice.length) return { roll: [1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)] };
    // Look at every full sequence of steps, score where it ends up, and take the first step of the best.
    const me = s.turn;
    let best: { m: { from: number; die: number }; v: number } | null = null;
    const seen = new Set<string>();
    const walk = (t: S, first: { from: number; die: number } | null) => {
      const steps = legalSteps(t);
      if (!steps.length || t.off[me] === 15) {
        const k = keyOf(t);
        if (seen.has(k) && first) return;
        seen.add(k);
        const v = evaluate(t, me) + Math.random() * 0.5;
        if (first && (!best || v > best.v)) best = { m: first, v };
        return;
      }
      for (const m of steps) walk(step(t, m.from, m.die), first ?? m);
    };
    walk(s, null);
    return best ? (best as { m: { from: number; die: number } }).m : legalSteps(s)[0];
  },
  aiDelay: (s) => (s.dice.length ? 550 : 700),
};

/** Higher is better for p: race lead, safe points, few lone checkers in reach, opponent on the bar. */
function evaluate(s: S, p: number) {
  const o = 1 - p;
  const pip = (q: number) => s.bar[q] * 25 + s.pts.reduce((a, n, i) => a + Math.max(0, n * sign(q)) * (rel(q, i) + 1), 0);
  let v = (pip(o) - pip(p)) * 1 + s.off[p] * 4 + s.bar[o] * 12;
  for (let i = 0; i < 24; i++) {
    const n = own(s, p, i), r = rel(p, i);
    if (n >= 2) v += r <= 5 ? 6 : r <= 11 ? 3 : 1;
    if (n === 1) {
      // A blot: how many of their checkers sit within direct reach behind it?
      let threat = s.bar[o] ? 2 : 0;
      for (let k = 1; k <= 11; k++) { const j = p === 0 ? i + k : i - k; if (j >= 0 && j < 24 && theirs(s, p, j)) threat += k <= 6 ? 2 : 1; }
      v -= threat * (r <= 5 ? 2.5 : 1.5) * (allHome(s, o) && pip(o) < pip(p) ? 0.3 : 1);
    }
  }
  return v;
}

/* ---------- view ---------- */

const LIGHT = "#ece8df", DARK = "#2a2f36";
// Layout from light's side: bottom row right-to-left is points 0–11, top row left-to-right is 12–23.
const PW = 10, H = 120, CH = 50; // point width, board height, point length
const colX = (i: number) => { const k = i < 12 ? 11 - i : i - 12; return k * PW + (k >= 6 ? 12 : 0) + 4; };

export function Board({ state: s, onMove, disabled, names }: BoardProps<S, M>) {
  const [sel, setSel] = useState<number | null>(null);
  const [rolling, setRolling] = useState(false);
  const me = s.turn, myTurn = !disabled && s.winner === null;
  const legal = myTurn ? legalSteps(s) : [];
  const froms = new Set(legal.map((m) => m.from));
  const dests = sel === null ? [] : legal.filter((m) => m.from === sel).map((m) => ({ die: m.die, to: target(s, me, sel, m.die)! }));
  const nameOf = (p: number) => names?.[p] ?? (p === 0 ? "Light" : "Dark");
  if (sel !== null && !froms.has(sel)) setSel(null);

  const roll = () => {
    setRolling(true);
    setTimeout(() => { setRolling(false); onMove({ roll: [1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)] }); }, 450);
  };
  const tapPoint = (i: number) => {
    if (!myTurn) return;
    const d = dests.find((x) => x.to === i);
    if (d && sel !== null) { onMove({ from: sel, die: d.die }); setSel(null); return; }
    setSel(froms.has(i) && sel !== i ? i : null);
  };
  const lastTo = new Set(s.moved.map((m) => m.to));

  const stack = (n: number, color: string, x: number, top: boolean, key: string, fresh: boolean) => {
    const shown = Math.min(n, 5);
    return [...Array(shown)].map((_, k) => {
      const cy = top ? 5 + k * 9.2 : H - 5 - k * 9.2;
      return (
        <g key={`${key}${k}`} className={fresh && k === shown - 1 ? "anim-land" : ""} style={{ transformBox: "fill-box", transformOrigin: "center" }}>
          <circle cx={x + PW / 2} cy={cy + 0.5} r="4.4" fill="black" opacity="0.3" />
          <circle cx={x + PW / 2} cy={cy} r="4.4" fill={color} stroke={color === LIGHT ? "#b6ad9c" : "#505862"} strokeWidth="0.5" />
          {k === shown - 1 && n > 5 && <text x={x + PW / 2} y={cy + 1.6} fontSize="4.4" textAnchor="middle" fontWeight="600" fill={color === LIGHT ? "#1f2328" : "#fff"}>{n}</text>}
        </g>
      );
    });
  };
  const W = 12 * PW + 12 + 8;

  return (
    <div className="flex flex-col items-center gap-3 w-[min(100cqw,calc((100cqh-150px)*1.2),760px)]">
      <div className="w-full flex justify-between text-sm">
        {[1, 0].map((p) => (
          <span key={p} className={`flex items-center gap-2 ${s.turn === p && s.winner === null ? "text-fg" : "text-muted"}`}>
            <span className="w-3 h-3 rounded-full border border-white/30" style={{ background: p ? DARK : LIGHT }} />{nameOf(p)}
            <span className="text-faint tabular-nums">· {s.off[p]} off</span>
          </span>
        ))}
      </div>
      <svg viewBox={`-2 -2 ${W + 22} ${H + 4}`} className="w-full select-none">
        <rect x="-2" y="-2" width={W + 4} height={H + 4} rx="3" fill="#3b2a1c" />
        <rect x="2" y="0" width={W - 4} height={H} rx="1.5" fill="#24503d" />
        <rect x={6 * PW + 4} y="0" width="12" height={H} fill="#3b2a1c" />
        {[...Array(24).keys()].map((i) => {
          const x = colX(i), top = i >= 12, d = dests.some((t) => t.to === i), from = froms.has(i);
          const n = Math.abs(s.pts[i]), color = s.pts[i] > 0 ? LIGHT : DARK;
          return (
            <g key={i} onClick={() => tapPoint(i)} className={myTurn && (d || from) ? "cursor-pointer" : ""}>
              <rect x={x} y={top ? 0 : H - CH - 8} width={PW} height={CH + 8} fill="transparent" />
              <path d={top ? `M${x},0L${x + PW / 2},${CH}L${x + PW},0Z` : `M${x},${H}L${x + PW / 2},${H - CH}L${x + PW},${H}Z`}
                fill={d ? "#e9a93c" : i % 2 ? "#c9a46a" : "#7d3532"} opacity={d ? 0.95 : 0.85} className="transition-colors" />
              {n > 0 && stack(n, color, x, top, `p${i}`, lastTo.has(i))}
              {sel === i && <circle cx={x + PW / 2} cy={top ? 5 + (Math.min(n, 5) - 1) * 9.2 : H - 5 - (Math.min(n, 5) - 1) * 9.2} r="5.2" fill="none" stroke="#4b8fe0" strokeWidth="1" />}
              {from && sel === null && <circle cx={x + PW / 2} cy={top ? CH + 4 : H - CH - 4} r="1" fill="white" opacity="0.6" />}
            </g>
          );
        })}
        {/* The bar: hit checkers wait here. */}
        {[0, 1].map((p) => s.bar[p] > 0 && (
          <g key={p} onClick={() => myTurn && p === me && froms.has(BAR) && setSel(sel === BAR ? null : BAR)} className={myTurn && p === me && froms.has(BAR) ? "cursor-pointer" : ""}>
            {[...Array(Math.min(s.bar[p], 4))].map((_, k) => (
              <circle key={k} cx={6 * PW + 10} cy={p === 0 ? H / 2 + 8 + k * 9 : H / 2 - 8 - k * 9} r="4.4" fill={p ? DARK : LIGHT}
                stroke={sel === BAR && p === me ? "#4b8fe0" : p ? "#505862" : "#b6ad9c"} strokeWidth={sel === BAR && p === me ? 1 : 0.5} className="anim-land" style={{ transformBox: "fill-box", transformOrigin: "center" }} />
            ))}
            {s.bar[p] > 4 && <text x={6 * PW + 10} y={H / 2 + (p === 0 ? 46 : -42)} fontSize="5" fill="white" textAnchor="middle">{s.bar[p]}</text>}
          </g>
        ))}
        {/* Bear-off trays: light's at the bottom right, dark's at the top right. */}
        {[0, 1].map((p) => {
          const canOff = p === me && dests.some((d) => d.to === OFF);
          return (
            <g key={p} onClick={() => canOff && tapPoint(OFF)} className={canOff ? "cursor-pointer" : ""}>
              <rect x={W + 4} y={p === 0 ? H / 2 + 2 : 0} width="14" height={H / 2 - 2} rx="2" fill={canOff ? "rgb(233 169 60 / 0.35)" : "rgb(255 255 255 / 0.05)"} stroke={canOff ? "#e9a93c" : "rgb(255 255 255 / 0.1)"} strokeWidth="0.5" />
              {[...Array(s.off[p])].map((_, k) => (
                <rect key={k} x={W + 6} y={p === 0 ? H - 4 - k * 3.6 : 1.5 + k * 3.6} width="10" height="2.8" rx="0.8" fill={p ? DARK : LIGHT} stroke={p ? "#505862" : "#b6ad9c"} strokeWidth="0.3" />
              ))}
            </g>
          );
        })}
      </svg>
      <div className="flex items-center gap-3 min-h-14">
        {myTurn && !s.dice.length && !rolling && (
          <div className="flex gap-2 items-center">
            {[0, 1].map((k) => <Die key={k} value={s.rolled[k] ?? null} rolling={false} color="#4b8fe0" size="w-14 h-14" onRoll={roll} />)}
            <span className="text-sm text-muted">Tap the dice to roll</span>
          </div>
        )}
        {(rolling || s.rolled.length > 0) && !(myTurn && !s.dice.length && !rolling) && (
          <div className="flex gap-2">
            {(rolling ? [1, 1] : s.rolled).map((v, k) => (
              <span key={k} className={!rolling && s.dice.length && !s.dice.includes(v) ? "opacity-35 transition-opacity" : "transition-opacity"}>
                <Die value={rolling ? null : v} rolling={rolling} color={s.dice.length || rolling ? "#4b8fe0" : "#596069"} size="w-12 h-12" />
              </span>
            ))}
            {!rolling && s.dice.length === 4 && <span className="self-center text-xs text-faint">×4</span>}
          </div>
        )}
        {s.note && !s.dice.length && <span className="text-sm text-muted">{nameOf(1 - s.turn)} couldn&apos;t move</span>}
        {myTurn && s.dice.length > 0 && <span className="text-sm text-muted">{sel === null ? "Pick a checker to move" : "Pick where it goes"}</span>}
      </div>
    </div>
  );
}
