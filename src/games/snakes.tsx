"use client";
import { useEffect, useState } from "react";
import type { BoardProps, TurnGame } from "@/lib/types";
import { play } from "@/lib/sound";
import { Die, pickFree } from "./ludo";
import { ColorPicker } from "@/components/ColorPicker";
import { SEAT_COLORS } from "@/lib/palette";

// Snakes & Ladders on a 10×10 board, with several maps. The first move picks the map.
type Last = { seat: number; roll: number; from: number; land: number; to: number };
// After the map, each player picks a colour in seat order (`picking`); `colors[p]` indexes SEAT_COLORS.
type S = { players: number; pos: number[]; turn: number; map: number | null; last: Last | null; winner: number | null; colors?: number[]; picking?: number | null };
type M = { map: number } | { color: number } | { roll: number };

export const MAPS: { name: string; blurb: string; tint: [string, string]; ladders: [number, number][]; snakes: [number, number][] }[] = [
  {
    name: "Classic", blurb: "The board you grew up with", tint: ["#d9dee4", "#c6ced7"],
    ladders: [[1, 38], [4, 14], [9, 31], [21, 42], [28, 84], [36, 44], [51, 67], [71, 91], [80, 100]],
    snakes: [[16, 6], [47, 26], [49, 11], [56, 53], [62, 19], [64, 60], [87, 24], [93, 73], [95, 75], [98, 78]],
  },
  {
    name: "Garden", blurb: "Lots of ladders, few snakes", tint: ["#d5e0d7", "#c1d1c5"],
    ladders: [[3, 22], [8, 30], [20, 41], [27, 56], [39, 60], [50, 69], [58, 77], [66, 87], [72, 93], [85, 96]],
    snakes: [[33, 12], [61, 43], [79, 59], [97, 82]],
  },
  {
    name: "Viper Pit", blurb: "Snakes everywhere", tint: ["#e2d8d4", "#d1c3bd"],
    ladders: [[5, 26], [24, 45], [40, 61], [63, 81], [76, 94]],
    snakes: [[18, 2], [29, 9], [37, 17], [46, 15], [54, 34], [59, 38], [68, 48], [74, 53], [83, 62], [89, 67], [92, 51], [99, 41]],
  },
  {
    name: "Skyline", blurb: "Huge climbs, huge falls", tint: ["#d6dce9", "#c2cbde"],
    ladders: [[2, 58], [15, 47], [31, 89], [43, 77]],
    snakes: [[97, 12], [86, 35], [70, 7], [52, 23], [64, 42], [94, 66]],
  },
];

/** Colour of player p: their pick, or the seat default for games saved before colour picking existed. */
export const colorOf = (s: S, p: number) => SEAT_COLORS[s.colors?.[p] ?? -1] ?? SEAT_COLORS[p];
const STEP_MS = 160, SLIDE_MS = 650;

function jump(map: number, p: number) {
  const m = MAPS[map];
  return (m.ladders.find(([a]) => a === p) ?? m.snakes.find(([a]) => a === p))?.[1] ?? p;
}

export const game: TurnGame<S, M> = {
  id: "snakes-ladders",
  minPlayers: 2,
  maxPlayers: 4,
  init: (players) => ({ players, pos: Array(players).fill(0), turn: 0, map: null, last: null, winner: null, colors: Array(players).fill(-1), picking: 0 }),
  current: (s) => (s.map !== null && s.picking != null ? s.picking : s.turn),
  apply(s, m) {
    if ("map" in m) return s.map === null ? { ...s, map: Math.max(0, Math.min(MAPS.length - 1, m.map)) } : s;
    if ("color" in m) {
      const colors = s.colors ?? [];
      if (s.map === null || s.picking == null || m.color < 0 || m.color > 3 || colors.includes(m.color)) return s;
      return { ...s, colors: colors.map((x, i) => (i === s.picking ? m.color : x)), picking: s.picking + 1 < s.players ? s.picking + 1 : null };
    }
    if (s.map === null || s.picking != null || s.winner !== null) return s;
    const from = s.pos[s.turn];
    const land = from + m.roll > 100 ? from : from + m.roll; // exact roll needed to finish
    const to = jump(s.map, land);
    const pos = s.pos.map((p, i) => (i === s.turn ? to : p));
    const winner = to === 100 ? s.turn : null;
    const turn = winner !== null || m.roll === 6 ? s.turn : (s.turn + 1) % s.players; // a six rolls again
    return { ...s, pos, turn, winner, last: { seat: s.turn, roll: m.roll, from, land, to } };
  },
  outcome: (s) => (s.winner !== null ? { winner: s.winner } : null),
  ai: (s) => (s.map === null ? { map: Math.floor(Math.random() * MAPS.length) }
    : s.picking != null ? { color: pickFree(s.colors ?? []) }
    : { roll: 1 + Math.floor(Math.random() * 6) }),
  aiDelay: (s) => (s.last ? (s.last.land - s.last.from) * STEP_MS + (s.last.to !== s.last.land ? SLIDE_MS : 0) + 650 : 600),
};

/** Square number (1–100) to grid cell; rows snake back and forth from the bottom. */
function cell(n: number): [number, number] {
  const k = Math.max(1, n) - 1, r = Math.floor(k / 10);
  const c = r % 2 ? 9 - (k % 10) : k % 10;
  return [c, 9 - r];
}
const centre = (n: number): [number, number] => { const [x, y] = cell(n); return [x * 10 + 5, y * 10 + 5]; };

function Ladder({ a, b }: { a: number; b: number }) {
  const [x1, y1] = centre(a), [x2, y2] = centre(b);
  const len = Math.hypot(x2 - x1, y2 - y1), nx = -(y2 - y1) / len * 2.3, ny = (x2 - x1) / len * 2.3;
  const rungs = Math.max(2, Math.floor(len / 4.2));
  return (
    <g stroke="#8a6440" strokeLinecap="round">
      {[...Array(rungs)].map((_, i) => {
        const t = (i + 0.7) / (rungs + 0.4), x = x1 + (x2 - x1) * t, y = y1 + (y2 - y1) * t;
        return <line key={i} x1={x - nx} y1={y - ny} x2={x + nx} y2={y + ny} strokeWidth="0.9" />;
      })}
      <line x1={x1 - nx} y1={y1 - ny} x2={x2 - nx} y2={y2 - ny} strokeWidth="1.1" />
      <line x1={x1 + nx} y1={y1 + ny} x2={x2 + nx} y2={y2 + ny} strokeWidth="1.1" />
    </g>
  );
}

const SNAKE_COLORS = ["#7a8f5c", "#a8735a", "#8a7aa6", "#5f8a8b", "#9a8a5a"];
function Snake({ a, b, i }: { a: number; b: number; i: number }) {
  const [x1, y1] = centre(a), [x2, y2] = centre(b);
  const len = Math.hypot(x2 - x1, y2 - y1), nx = -(y2 - y1) / len, ny = (x2 - x1) / len;
  const waves = Math.max(1.5, len / 14), amp = Math.min(3.2, len / 8);
  const pts = [...Array(33)].map((_, k) => {
    const t = k / 32, w = Math.sin(t * Math.PI * 2 * waves) * amp * Math.sin(Math.PI * Math.min(1, t * 1.6));
    return `${(x1 + (x2 - x1) * t + nx * w).toFixed(2)},${(y1 + (y2 - y1) * t + ny * w).toFixed(2)}`;
  }).join(" ");
  const col = SNAKE_COLORS[i % SNAKE_COLORS.length];
  const ang = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  return (
    <g strokeLinecap="round" strokeLinejoin="round" fill="none">
      <polyline points={pts} stroke={col} strokeWidth="2.6" />
      <polyline points={pts} stroke="white" strokeWidth="0.5" strokeDasharray="0.6 2.2" opacity="0.6" />
      <g transform={`translate(${x1} ${y1}) rotate(${ang})`}>
        <ellipse rx="2.6" ry="2.1" fill={col} />
        <circle cx="0.9" cy="-0.9" r="0.55" fill="white" /><circle cx="0.9" cy="0.9" r="0.55" fill="white" />
        <circle cx="1.05" cy="-0.9" r="0.28" fill="#1f2328" /><circle cx="1.05" cy="0.9" r="0.28" fill="#1f2328" />
      </g>
    </g>
  );
}

export function MapBoard({ map, children, className }: { map: number; children?: React.ReactNode; className?: string }) {
  const m = MAPS[map];
  return (
    <svg viewBox="0 0 100 100" className={className}>
      {[...Array(100)].map((_, k) => {
        const n = k + 1, [x, y] = cell(n);
        return (
          <g key={n}>
            <rect x={x * 10} y={y * 10} width="10" height="10" fill={n === 100 ? "#e3c46e" : m.tint[(x + y) % 2]} />
            <text x={x * 10 + 1.1} y={y * 10 + 3.4} fontSize="3" fill="#5f6b78" fontFamily="var(--font-geist-mono)">{n}</text>
          </g>
        );
      })}
      {m.ladders.map(([a, b]) => <Ladder key={a} a={a} b={b} />)}
      {m.snakes.map(([a, b], i) => <Snake key={a} a={a} b={b} i={i} />)}
      {children}
    </svg>
  );
}

export function Board({ state, onMove, disabled, mySeats, names }: BoardProps<S, M>) {
  const [rolling, setRolling] = useState(false);
  // Displayed positions walk one square at a time, then slide along a snake or ladder.
  const [disp, setDisp] = useState(state.pos);
  useEffect(() => {
    const t = setInterval(() => setDisp((d) => {
      if (d.every((p, i) => p === state.pos[i])) { clearInterval(t); return d; }
      const l = state.last;
      return d.map((p, i) => {
        if (p === state.pos[i]) return p;
        if (l && l.seat === i && p >= l.from && p < l.land) return p + 1;
        return state.pos[i];
      });
    }), STEP_MS);
    return () => clearInterval(t);
  }, [state.pos, state.last]);
  const animating = disp.some((p, i) => p !== state.pos[i]);

  if (state.map === null) {
    const canPick = !disabled && mySeats.includes(state.turn);
    return (
      <div className="flex flex-col items-center gap-4 w-[min(100cqw,640px)]">
        <p className="text-muted text-sm">{canPick ? "Pick a map" : "Waiting for the first player to pick a map…"}</p>
        <div className="grid grid-cols-2 gap-4 w-full">
          {MAPS.map((m, i) => (
            <button key={m.name} disabled={!canPick} onClick={() => onMove({ map: i })}
              className="group text-left flex flex-col gap-2 disabled:opacity-60 fade-up" style={{ animationDelay: `${i * 50}ms` }}>
              <MapBoard map={i} className="w-full rounded-lg border border-line-strong transition-transform group-enabled:group-hover:-translate-y-0.5" />
              <div><div className="font-medium">{m.name}</div><div className="text-sm text-muted">{m.blurb}</div></div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (state.picking != null && state.colors)
    return <ColorPicker taken={state.colors} picking={state.picking} canPick={!disabled && mySeats.includes(state.picking)} names={names} onPick={(color) => onMove({ color })} />;

  const doRoll = () => {
    const r = 1 + Math.floor(Math.random() * 6);
    setRolling(true);
    play("dice", 0.7);
    setTimeout(() => { setRolling(false); onMove({ roll: r }); }, 650);
  };

  // Spread tokens sharing a square.
  const byCell = new Map<number, number[]>();
  disp.forEach((p, i) => byCell.set(Math.max(1, p), [...(byCell.get(Math.max(1, p)) ?? []), i]));
  const l = state.last;

  return (
    <div className="flex flex-col land-row items-center gap-4">
      <MapBoard map={state.map} className="sq-board select-none rounded-lg border border-line-strong">
        {disp.map((p, i) => {
          const group = byCell.get(Math.max(1, p))!, j = group.indexOf(i), n = group.length;
          const [cx, cy] = centre(p);
          const ox = n > 1 ? (j % 2 ? 1.8 : -1.8) : 0, oy = n > 2 ? (j < 2 ? -1.8 : 1.8) : 0;
          const sliding = l && l.seat === i && p === l.to && l.to !== l.land;
          return (
            <g key={i} style={{ transform: `translate(${cx + ox}px, ${cy + oy}px)`, transition: `transform ${sliding ? `${SLIDE_MS}ms cubic-bezier(.45,0,.25,1)` : `${STEP_MS - 20}ms ease-out`}` }}>
              <g key={p} className="anim-hop">
                <circle r="3.6" fill="#1f2328" opacity="0.22" cy="0.45" />
                <circle r="3.3" fill={colorOf(state, i)} stroke="white" strokeWidth="0.85" />
                <circle r="1.1" fill="white" opacity="0.9" />
              </g>
            </g>
          );
        })}
      </MapBoard>
      <div className="flex land-col items-center gap-3">
        <Die value={l?.roll ?? null} rolling={rolling} color={colorOf(state, state.turn)} size="w-[clamp(56px,9cqmin,84px)] h-[clamp(56px,9cqmin,84px)]"
          onRoll={disabled || rolling || animating ? undefined : doRoll} />
        <span className="text-sm text-muted min-w-28">{rolling ? "Rolling…" : !disabled && !animating ? "Tap the die to roll" : ""}</span>
      </div>
    </div>
  );
}
