"use client";
import { useEffect, useRef, useState } from "react";
import type { BoardProps, Outcome, TurnGame } from "@/lib/types";
import { SEAT_COLORS } from "@/lib/palette";
import { rand } from "@/lib/rng";
import { useHoldAim, gauss, useSmooth } from "./aim";

// Archery: four ends of three arrows, shot from 18, 30, 50 and then 70 metres, so the target shrinks each end.
// Each end has its own wind (the same for everyone, set from the match seed): it pushes every arrow sideways, more
// at longer range, so aim off to allow for it. Rings score 10 down to 1; an inner ten counts as an X for tie-breaks.
// The move is where you aimed; the reducer adds the wind and scores, so every client agrees.

const RING = 12.2, FACE = 10 * RING, ENDS = 4, PER = 3;
const DIST = [18, 30, 50, 70], SCALE = [1, 0.74, 0.54, 0.4];
const COLORS = ["#f4f4f2", "#f4f4f2", "#2b2b2b", "#2b2b2b", "#3d86d6", "#3d86d6", "#e5484d", "#e5484d", "#f5c518", "#f5c518"];

type Arrow = { x: number; y: number; score: number; x10: boolean };
type S = { players: number; end: number; turn: number; wind: number[]; arrows: Arrow[]; totals: number[]; xs: number[]; ends: number[][]; last: { who: number; arrow: Arrow } | null };
type M = { x: number; y: number };

const drift = (s: S, end: number) => s.wind[end] * (14 + end * 12);

export function scoreArrow(x: number, y: number, end: number): Arrow {
  const r = Math.hypot(x, y) / SCALE[end];
  const ring = r > FACE ? 0 : 10 - Math.floor(r / RING);
  return { x, y, score: Math.max(0, Math.min(10, ring)), x10: r <= RING / 2 };
}

function apply(s: S, m: M): S {
  if (s.end >= ENDS || !Number.isFinite(m.x) || !Number.isFinite(m.y)) return s;
  const arrow = scoreArrow(m.x + drift(s, s.end), m.y, s.end);
  const arrows = [...s.arrows, arrow], totals = [...s.totals], xs = [...s.xs];
  totals[s.turn] += arrow.score; if (arrow.x10) xs[s.turn]++;
  const last = { who: s.turn, arrow };
  if (arrows.length < PER) return { ...s, arrows, totals, xs, last };
  const ends = s.ends.map((e) => [...e]);
  ends[s.turn].push(arrows.reduce((a, b) => a + b.score, 0));
  const turn = (s.turn + 1) % s.players;
  return { ...s, arrows: [], totals, xs, ends, turn, end: turn === 0 ? s.end + 1 : s.end, last };
}

export const game: TurnGame<S, M> = {
  id: "archery",
  minPlayers: 2,
  maxPlayers: 4,
  version: 1,
  init: (players, seed) => {
    let st = seed;
    const wind = DIST.map(() => { const [v, n] = rand(st); st = n; return Math.round((v * 2 - 1) * 10) / 10; });
    return { players, end: 0, turn: 0, wind, arrows: [], totals: Array(players).fill(0), xs: Array(players).fill(0), ends: [...Array(players)].map(() => []), last: null };
  },
  current: (s) => s.turn,
  apply,
  outcome(s): Outcome {
    if (s.end < ENDS) return null;
    const key = (p: number) => s.totals[p] * 100 + s.xs[p];
    const best = Math.max(...s.totals.map((_, p) => key(p)));
    const top = s.totals.map((_, p) => p).filter((p) => key(p) === best);
    return top.length > 1 ? { winner: null, draw: true } : { winner: top[0] };
  },
  ai: (s) => ({ x: -drift(s, s.end) + gauss(9), y: gauss(9) }),
  aiDelay: () => 1000,
};

function Target({ end }: { end: number }) {
  const k = SCALE[end];
  return (
    <g>
      {COLORS.map((c, i) => <circle key={i} r={(FACE - i * RING) * k} fill={c} stroke={i < 2 ? "#bbb" : i < 4 ? "#555" : "rgb(0 0 0 / 0.25)"} strokeWidth={0.6} />)}
      <circle r={(RING / 2) * k} fill="none" stroke="#7a6200" strokeWidth="0.5" />
      <path d={`M${-1.5 * k} 0h${3 * k}M0 ${-1.5 * k}v${3 * k}`} stroke="#7a6200" strokeWidth="0.5" />
    </g>
  );
}

export function Board({ state, onMove, disabled, names, colors, onAim, peerAim }: BoardProps<S, M>) {
  const svg = useRef<SVGSVGElement>(null);
  const [flash, setFlash] = useState("");
  const colorOf = (p: number) => colors?.[p] ?? SEAT_COLORS[p % 4];
  const nameOf = (p: number) => names?.[p] ?? `Player ${p + 1}`;
  const over = state.end >= ENDS;
  const end = Math.min(state.end, ENDS - 1);
  const lastKey = JSON.stringify(state.last);
  const seen = useRef(lastKey);
  useEffect(() => {
    const l = JSON.parse(lastKey) as S["last"];
    if (!l || lastKey === seen.current) return;
    seen.current = lastKey;
    const a = l.arrow;
    setFlash(a.score === 0 ? "Miss" : a.x10 ? "X · 10" : `${a.score}`);
    const t = setTimeout(() => setFlash(""), 1100);
    return () => clearTimeout(t);
  }, [lastKey]);

  const { aim: myAim, handlers } = useHoldAim({
    enabled: !disabled && !over, sway: 5, steady: 1.4,
    toUnits: (cx, cy) => {
      const r = svg.current!.getBoundingClientRect(), k = 300 / r.width;
      return { x: (cx - r.left) * k - 150, y: (cy - r.top) * k - 150, perPx: k };
    },
    onThrow: (x, y) => onMove({ x, y }),
  });
  // Live view (online rooms): your sight as you hold; watchers see the thrower's sway, smoothed.
  useEffect(() => { onAim?.(myAim ? { x: myAim.x, y: myAim.y, w: myAim.wobble } : null); }, [myAim, onAim]);
  const peer = useSmooth(disabled && peerAim ? (peerAim as { x: number; y: number; w: number }) : null);
  const aim = peer ? { x: peer.x, y: peer.y, wobble: peer.w } : myAim;
  const w = state.wind[end];

  return (
    <div className="flex flex-col wide-row items-center gap-4 [@container(min-aspect-ratio:8/5)]:gap-6">
      <div className="relative w-[min(100cqw,calc(100cqh-160px),600px)] [@container(min-aspect-ratio:8/5)]:w-[min(calc(100cqw-420px),calc(100cqh-20px),600px)] min-w-[260px]">
        <svg ref={svg} viewBox="-150 -150 300 300" className="w-full touch-none select-none rounded-2xl" style={{ cursor: disabled ? "default" : "none" }} {...handlers}>
          <defs>
            <linearGradient id="range" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#3a6b4c" /><stop offset="1" stopColor="#24432f" /></linearGradient>
          </defs>
          <rect x="-150" y="-150" width="300" height="300" fill="url(#range)" />
          <rect x={-FACE * SCALE[end] - 6} y={-FACE * SCALE[end] - 6} width={(FACE * SCALE[end] + 6) * 2} height={(FACE * SCALE[end] + 6) * 2} rx="6" fill="#c9b48a" opacity="0.9" />
          <g key={end} className="anim-land"><Target end={end} /></g>
          {state.arrows.map((a, i) => (
            <g key={i} transform={`translate(${a.x} ${a.y})`} className={i === state.arrows.length - 1 ? "anim-dart" : ""}>
              <circle r="1.8" fill="#111" />
              <circle r="4.2" fill="none" stroke={colorOf(state.turn)} strokeWidth="1.6" />
            </g>
          ))}
          {aim && (
            <g pointerEvents="none" transform={`translate(${aim.x} ${aim.y})`}>
              <circle r={3 + aim.wobble * 0.5} fill="none" stroke="white" strokeWidth="1.2" />
              <path d="M-10 0h6M4 0h6M0-10v6M0 4v6" stroke="white" strokeWidth="1.2" strokeLinecap="round" />
            </g>
          )}
        </svg>
        {flash && <div key={flash + state.totals.join()} className="absolute inset-x-0 top-[6%] text-center text-2xl font-semibold anim-land pointer-events-none drop-shadow">{flash}</div>}
      </div>
      <div className="field-side flex flex-col gap-3 text-sm">
        <div className="flex items-center justify-between gap-3">
          <span className="font-medium">{DIST[end]} m <span className="text-faint">· end {end + 1} of {ENDS}</span></span>
          <span className="text-muted">{over ? "" : `Arrow ${state.arrows.length + 1} of ${PER}`}</span>
        </div>
        <div className="flex items-center gap-2 text-muted">
          <span className="text-xs">Wind</span>
          <span className="flex-1 h-1.5 rounded-full bg-white/[0.07] relative overflow-hidden">
            <span className="absolute top-0 bottom-0 bg-sky-400/80 rounded-full" style={{ left: w < 0 ? `${50 + w * 50}%` : "50%", width: `${Math.abs(w) * 50}%` }} />
          </span>
          <span className="text-xs tabular-nums w-14 text-right">{w === 0 ? "calm" : `${Math.abs(w).toFixed(1)} ${w > 0 ? "→" : "←"}`}</span>
        </div>
        <div className="flex flex-col">
          {[...Array(state.players)].map((_, p) => (
            <div key={p} className={`flex items-center gap-2 py-1.5 border-t border-line ${p === state.turn && !over ? "text-fg" : "text-muted"}`}>
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: colorOf(p) }} />
              <span className="truncate flex-1">{nameOf(p)}</span>
              <span className="text-faint text-xs tabular-nums">{state.xs[p] ? `${state.xs[p]}X` : ""}</span>
              <span className="w-10 text-right font-semibold tabular-nums">{state.totals[p]}</span>
            </div>
          ))}
        </div>
        <p className="text-muted text-xs">{over ? "" : "Press and hold to draw, let go to loose. The wind pushes every arrow sideways: aim off for it."}</p>
      </div>
    </div>
  );
}
