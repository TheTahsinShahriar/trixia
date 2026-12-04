"use client";
import { useEffect, useRef, useState } from "react";
import type { BoardProps, Outcome, TurnGame } from "@/lib/types";
import { SEAT_COLORS } from "@/lib/palette";
import { useHoldAim, gauss, useSmooth } from "./aim";

// Darts, count-up: eight visits of three darts each; the highest total wins. Board units are millimetres from the
// bull, as on a real board. The move is where the dart landed, so the reducer only has to score it.

const ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
const BULL = 6.35, OUTER = 15.9, T_IN = 99, T_OUT = 107, D_IN = 162, D_OUT = 170, ROUNDS = 8, PER = 3;

type Hit = { x: number; y: number; score: number; label: string };
type S = { players: number; round: number; turn: number; visit: Hit[]; totals: number[]; rounds: number[][]; last: { who: number; hit: Hit } | null };
type M = { x: number; y: number };

/** Score for a dart at (x, y) mm from the bull, with a label like "T20", "D5", "Bull" or "Miss". */
export function scoreAt(x: number, y: number): { score: number; label: string } {
  const r = Math.hypot(x, y);
  if (r <= BULL) return { score: 50, label: "Bull" };
  if (r <= OUTER) return { score: 25, label: "25" };
  if (r > D_OUT) return { score: 0, label: "Miss" };
  const deg = ((Math.atan2(x, -y) * 180) / Math.PI + 360 + 9) % 360; // 0 at the top (the 20), clockwise
  const n = ORDER[Math.floor(deg / 18)];
  if (r >= D_IN) return { score: n * 2, label: `D${n}` };
  if (r >= T_IN && r <= T_OUT) return { score: n * 3, label: `T${n}` };
  return { score: n, label: `${n}` };
}

function apply(s: S, m: M): S {
  if (s.round >= ROUNDS || !Number.isFinite(m.x) || !Number.isFinite(m.y)) return s;
  const { score, label } = scoreAt(m.x, m.y);
  const hit = { x: m.x, y: m.y, score, label };
  const visit = [...s.visit, hit], totals = [...s.totals];
  totals[s.turn] += score;
  const last = { who: s.turn, hit };
  if (visit.length < PER) return { ...s, visit, totals, last };
  const rounds = s.rounds.map((r) => [...r]);
  rounds[s.turn].push(visit.reduce((a, h) => a + h.score, 0));
  const turn = (s.turn + 1) % s.players;
  return { ...s, visit: [], totals, rounds, turn, round: turn === 0 ? s.round + 1 : s.round, last };
}

export const game: TurnGame<S, M> = {
  id: "darts",
  minPlayers: 2,
  maxPlayers: 4,
  version: 1,
  init: (players) => ({ players, round: 0, turn: 0, visit: [], totals: Array(players).fill(0), rounds: [...Array(players)].map(() => []), last: null }),
  current: (s) => s.turn,
  apply,
  outcome(s): Outcome {
    if (s.round < ROUNDS) return null;
    const best = Math.max(...s.totals);
    return s.totals.filter((t) => t === best).length > 1 ? { winner: null, draw: true } : { winner: s.totals.indexOf(best) };
  },
  ai: () => {
    // Goes for treble 20 most of the time, the bull now and then; a decent pub player's hand.
    const bull = Math.random() < 0.2;
    return { x: gauss(17), y: (bull ? 0 : -103) + gauss(17) };
  },
  aiDelay: () => 900,
};

const seg = (r0: number, r1: number, a0: number, a1: number) => {
  const p = (r: number, a: number) => `${r * Math.sin(a)} ${-r * Math.cos(a)}`;
  return `M${p(r0, a0)}L${p(r1, a0)}A${r1} ${r1} 0 0 1 ${p(r1, a1)}L${p(r0, a1)}A${r0} ${r0} 0 0 0 ${p(r0, a0)}Z`;
};

function Dartboard() {
  return (
    <g>
      <circle r="228" fill="#16181b" />
      {ORDER.map((n, i) => {
        const a0 = ((i * 18 - 9) * Math.PI) / 180, a1 = a0 + (18 * Math.PI) / 180, dark = i % 2 === 0;
        const ring = dark ? "#d8483f" : "#2f9e63";
        const a = (i * 18 * Math.PI) / 180;
        return (
          <g key={n}>
            <path d={seg(OUTER, T_IN, a0, a1)} fill={dark ? "#1b1d20" : "#ece4cf"} />
            <path d={seg(T_IN, T_OUT, a0, a1)} fill={ring} />
            <path d={seg(T_OUT, D_IN, a0, a1)} fill={dark ? "#1b1d20" : "#ece4cf"} />
            <path d={seg(D_IN, D_OUT, a0, a1)} fill={ring} />
            <text x={196 * Math.sin(a)} y={-196 * Math.cos(a)} fontSize="22" fontWeight="600" fill="#e6e8eb" textAnchor="middle" dominantBaseline="central">{n}</text>
          </g>
        );
      })}
      <circle r={OUTER} fill="#2f9e63" />
      <circle r={BULL} fill="#d8483f" />
      <circle r={D_OUT} fill="none" stroke="#8a8f96" strokeWidth="1" opacity="0.6" />
    </g>
  );
}

function Dart({ x, y, color, fresh }: { x: number; y: number; color: string; fresh?: boolean }) {
  return (
    <g transform={`translate(${x} ${y})`} className={fresh ? "anim-dart" : ""}>
      <circle r="3.5" fill="#111" />
      <path d="M0 0L16 -26" stroke="#c9ced4" strokeWidth="3" strokeLinecap="round" />
      <path d="M14 -23 30 -32 22 -40 Z" fill={color} stroke="white" strokeWidth="1.2" strokeLinejoin="round" />
    </g>
  );
}

export function Board({ state, onMove, disabled, names, colors, onAim, peerAim }: BoardProps<S, M>) {
  const svg = useRef<SVGSVGElement>(null);
  const [flash, setFlash] = useState<string>("");
  const colorOf = (p: number) => colors?.[p] ?? SEAT_COLORS[p % 4];
  const nameOf = (p: number) => names?.[p] ?? `Player ${p + 1}`;
  const over = state.round >= ROUNDS;
  const lastKey = JSON.stringify(state.last);
  const seen = useRef(lastKey);
  useEffect(() => {
    const l = JSON.parse(lastKey) as S["last"];
    if (!l || lastKey === seen.current) return;
    seen.current = lastKey;
    setFlash(l.hit.label === "Miss" ? "Miss" : `${l.hit.label} · ${l.hit.score}`);
    const t = setTimeout(() => setFlash(""), 1100);
    return () => clearTimeout(t);
  }, [lastKey]);

  const { aim: myAim, handlers } = useHoldAim({
    enabled: !disabled && !over,
    sway: 7,
    toUnits: (cx, cy) => {
      const r = svg.current!.getBoundingClientRect(), k = 470 / r.width;
      return { x: (cx - r.left) * k - 235, y: (cy - r.top) * k - 235, perPx: k };
    },
    onThrow: (x, y) => onMove({ x, y }),
  });
  // Live view (online rooms): your sight as you hold; watchers see the thrower's sway, smoothed.
  useEffect(() => { onAim?.(myAim ? { x: myAim.x, y: myAim.y, w: myAim.wobble } : null); }, [myAim, onAim]);
  const peer = useSmooth(disabled && peerAim ? (peerAim as { x: number; y: number; w: number }) : null);
  const aim = peer ? { x: peer.x, y: peer.y, wobble: peer.w } : myAim;
  // Darts of the visit in progress stay in the board; once it's over, the last visit's darts show until the next throw.
  const shown = state.visit.length ? state.visit : [];
  const visitTotal = state.visit.reduce((a, h) => a + h.score, 0);

  return (
    <div className="flex flex-col wide-row items-center gap-4 [@container(min-aspect-ratio:8/5)]:gap-6">
      <div className="relative w-[min(100cqw,calc(100cqh-150px),620px)] [@container(min-aspect-ratio:8/5)]:w-[min(calc(100cqw-420px),calc(100cqh-20px),620px)] min-w-[260px]">
        <svg ref={svg} viewBox="-235 -235 470 470" className="w-full touch-none select-none" style={{ cursor: disabled ? "default" : "none" }} {...handlers}>
          <Dartboard />
          {shown.map((h, i) => <Dart key={i} x={h.x} y={h.y} color={colorOf(state.turn)} fresh={i === shown.length - 1} />)}
          {aim && (
            <g pointerEvents="none" transform={`translate(${aim.x} ${aim.y})`}>
              <circle r={4 + aim.wobble * 0.6} fill="none" stroke="white" strokeWidth="2" opacity="0.9" />
              <path d="M-14 0h8M6 0h8M0-14v8M0 6v8" stroke="white" strokeWidth="2" strokeLinecap="round" />
            </g>
          )}
        </svg>
        {flash && <div key={flash + state.totals.join()} className="absolute inset-x-0 top-[8%] text-center text-2xl font-semibold anim-land pointer-events-none drop-shadow">{flash}</div>}
      </div>
      <div className="field-side flex flex-col gap-3 text-sm">
        <div className="flex items-center justify-between gap-3">
          <span className="font-medium">Visit {Math.min(state.round + 1, ROUNDS)} <span className="text-faint">of {ROUNDS}</span></span>
          <span className="text-muted">{over ? "" : `Dart ${state.visit.length + 1} of ${PER}${visitTotal ? ` · ${visitTotal}` : ""}`}</span>
        </div>
        <div className="flex flex-col">
          {[...Array(state.players)].map((_, p) => (
            <div key={p} className={`flex items-center gap-2 py-1.5 border-t border-line ${p === state.turn && !over ? "text-fg" : "text-muted"}`}>
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: colorOf(p) }} />
              <span className="truncate flex-1">{nameOf(p)}</span>
              <span className="text-faint text-xs tabular-nums">{state.rounds[p].slice(-1)[0] ?? ""}</span>
              <span className="w-12 text-right font-semibold tabular-nums">{state.totals[p]}</span>
            </div>
          ))}
        </div>
        <p className="text-muted text-xs">{over ? "" : "Press and hold to aim, let go to throw. Hold too long and your hand starts to shake."}</p>
      </div>
    </div>
  );
}
