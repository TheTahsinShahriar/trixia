"use client";
import { useEffect, useRef, useState } from "react";
import type { BoardProps, Outcome, TurnGame } from "@/lib/types";
import { Icon } from "@/components/Icon";
import { useSmooth } from "./aim";

// Board units: 0..1000. Coins: kind 0 = white, 1 = black, 2 = queen. Sides: 0 bottom, 1 right, 2 top, 3 left.
// Two players sit bottom and top; three or four take a side each. Classic: white against black, first side to pocket
// all of theirs wins; with four it's partners, opposite seats sharing a colour. Freestyle: any coin scores for
// whoever pockets it (white 20, black 10, covered queen 50); most points once the board is clear wins.
type Mode = "classic" | "freestyle";
type Coin = { x: number; y: number; kind: number; in: boolean; by?: number };
type Shot = { x: number; angle: number; power: number };
type S = {
  mode?: Mode | null; // undefined: a game saved before modes existed (classic)
  players?: number; // undefined: 2
  coins: Coin[]; turn: number; score: number[]; queenPending: number | null; // score: per colour in classic, per seat in freestyle
  before: Coin[] | null; lastShot: Shot | null; shooter: number; msg: string;
};
type M = { setup: Mode } | { shot: Shot; result?: S }; // result: authoritative outcome computed by the shooter

const SIZE = 1000, COIN_R = 22, STRIKER_R = 30, POCKET_R = 46, BASE = 840, BASE_MIN = 200, BASE_MAX = 800;
const POCKETS = [[40, 40], [960, 40], [40, 960], [960, 960]];
const VALUE = [20, 10, 50]; // freestyle points: white, black, queen
const modeOf = (s: S): Mode => s.mode ?? "classic";
const countOf = (s: S) => s.players ?? 2;
/** Which side of the board a seat shoots from. */
const sideOf = (s: S, seat: number) => (countOf(s) === 2 ? seat * 2 : seat);
/** Classic: the colour a seat plays (partners across the board share one). */
const teamOf = (seat: number) => seat % 2;
/** The striker on a side's baseline, `a` along it (x for bottom and top, y for the sides). */
export const strikerAt = (side: number, a: number) =>
  side === 0 ? { x: a, y: BASE } : side === 2 ? { x: a, y: SIZE - BASE } : side === 1 ? { x: BASE, y: a } : { x: SIZE - BASE, y: a };

function rack(): Coin[] {
  const c: Coin[] = [{ x: 500, y: 500, kind: 2, in: false }];
  const d = COIN_R * 2 + 1;
  for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; c.push({ x: 500 + Math.cos(a) * d, y: 500 + Math.sin(a) * d, kind: i % 2, in: false }); }
  for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6 + Math.PI / 12; c.push({ x: 500 + Math.cos(a) * d * 1.95, y: 500 + Math.sin(a) * d * 1.95, kind: i % 2 === 0 ? 1 : 0, in: false }); }
  return c;
}

type Body = { x: number; y: number; vx: number; vy: number; r: number; m: number; in: boolean; kind: number; sink: number };
export type Frame = { x: number; y: number; r: number; kind: number; sink: number }[];

const SUB = 4;                 // physics substeps per animation frame (stops fast coins tunnelling)
const DRAG = 0.9982;           // per-substep velocity retention (board felt)
const DECEL = 0.008;           // constant sliding deceleration per substep
const WALL = 0.72, HIT = 0.93; // restitution: cushions, coin to coin

/** Runs a shot to rest. With `record`, also returns one frame per 1/60 s for playback. */
export function simulate(coins: Coin[], side: number, shot: Shot, record = false) {
  const bodies: Body[] = coins.map((c) => ({ ...c, vx: 0, vy: 0, r: COIN_R, m: 1, sink: c.in ? 1 : 0 }));
  const v = shot.power / SUB;
  const at = strikerAt(side, shot.x);
  const striker: Body = { x: at.x, y: at.y, vx: Math.cos(shot.angle) * v, vy: Math.sin(shot.angle) * v, r: STRIKER_R, m: 1.5, in: false, kind: 3, sink: 0 };
  bodies.push(striker);
  const frames: Frame[] = [];
  for (let step = 0; step < 8000; step++) {
    for (const b of bodies) {
      if (b.in) { if (b.sink < 1) b.sink = Math.min(1, b.sink + 0.05); continue; }
      b.x += b.vx; b.y += b.vy;
      const sp = Math.hypot(b.vx, b.vy);
      if (sp > 0) {
        const ns = Math.max(0, sp * DRAG - DECEL / SUB);
        b.vx *= ns / sp; b.vy *= ns / sp;
      }
      if (b.x < b.r) { b.x = b.r; b.vx = -b.vx * WALL; }
      if (b.x > SIZE - b.r) { b.x = SIZE - b.r; b.vx = -b.vx * WALL; }
      if (b.y < b.r) { b.y = b.r; b.vy = -b.vy * WALL; }
      if (b.y > SIZE - b.r) { b.y = SIZE - b.r; b.vy = -b.vy * WALL; }
      for (const [px, py] of POCKETS)
        if (Math.hypot(b.x - px, b.y - py) < POCKET_R - b.r * 0.25) { b.in = true; b.vx = b.vy = 0; b.x = (b.x + px) / 2; b.y = (b.y + py) / 2; }
    }
    for (let i = 0; i < bodies.length; i++)
      for (let j = i + 1; j < bodies.length; j++) {
        const a = bodies[i], c = bodies[j];
        if (a.in || c.in) continue;
        const dx = c.x - a.x, dy = c.y - a.y, dist = Math.hypot(dx, dy), min = a.r + c.r;
        if (dist >= min || dist === 0) continue;
        const nx = dx / dist, ny = dy / dist, overlap = (min - dist) / (a.m + c.m);
        a.x -= nx * overlap * c.m; a.y -= ny * overlap * c.m; c.x += nx * overlap * a.m; c.y += ny * overlap * a.m;
        const rel = (a.vx - c.vx) * nx + (a.vy - c.vy) * ny;
        if (rel <= 0) continue;
        const imp = ((1 + HIT) * rel) / (a.m + c.m);
        a.vx -= imp * c.m * nx; a.vy -= imp * c.m * ny; c.vx += imp * a.m * nx; c.vy += imp * a.m * ny;
      }
    const resting = bodies.every((b) => (b.in ? b.sink >= 1 : b.vx === 0 && b.vy === 0));
    if (record && (step % SUB === 0 || resting)) frames.push(bodies.map(({ x, y, r, kind, in: i, sink }) => ({ x, y, r, kind, sink: i ? sink : 0 })));
    if (resting) break;
  }
  return { coins: bodies.slice(0, -1).map(({ x, y, kind, in: i }) => ({ x, y, kind, in: i })), strikerIn: striker.in, frames };
}

/** How long the last shot takes to play back, so the computer waits for it before moving. */
export const shotDuration = (s: S) => (s.before && s.lastShot ? simulate(s.before, sideOf(s, s.shooter), s.lastShot, true).frames.length * (1000 / 60) : 0);

function freeCentre(coins: Coin[]) {
  for (let r = 0; r < 300; r += 10)
    for (let a = 0; a < 6.28; a += 0.5) {
      const x = 500 + Math.cos(a) * r, y = 500 + Math.sin(a) * r;
      if (coins.every((c) => c.in || Math.hypot(c.x - x, c.y - y) > COIN_R * 2)) return { x, y };
    }
  return { x: 500, y: 500 };
}

/** A striker spot is legal when it doesn't sit on top of a coin. */
export const strikerFree = (coins: Coin[], a: number, side: number) => {
  const p = strikerAt(side, a);
  return coins.every((c) => c.in || Math.hypot(c.x - p.x, c.y - p.y) >= STRIKER_R + COIN_R);
};

function apply(s: S, m: M): S {
  if ("setup" in m) return s.mode === null ? { ...s, mode: m.setup } : s;
  if (s.mode === null) return s;
  if (m.result) return m.result;
  const seat = s.turn, mode = modeOf(s), team = teamOf(seat);
  const sim = simulate(s.coins, sideOf(s, seat), m.shot);
  // Remember who pocketed each coin (freestyle scoring and fouls need it).
  const coins: Coin[] = sim.coins.map((c, i) => ({ ...c, by: s.coins[i].in ? s.coins[i].by : c.in ? seat : undefined }));
  const newly = coins.filter((c, i) => c.in && !s.coins[i].in);
  const score = [...s.score];
  let queenPending = s.queenPending;
  let keep = false, msg = "";
  const queenIn = newly.some((c) => c.kind === 2);
  // A coin that can cover the queen: your colour in classic, any coin in freestyle.
  const covers = newly.filter((c) => c.kind !== 2 && (mode === "freestyle" || c.kind === team));

  if (mode === "classic") {
    score[team] += newly.filter((c) => c.kind === team).length;
    score[1 - team] += newly.filter((c) => c.kind === 1 - team).length;
  } else {
    for (const c of newly) if (c.kind !== 2) score[seat] += VALUE[c.kind];
  }
  if (covers.length) keep = true;
  if (queenIn) { queenPending = seat; keep = true; msg = "Queen pocketed! Cover it with your next coin."; }
  if (s.queenPending === seat && !queenIn) {
    if (covers.length) { score[mode === "classic" ? team : seat] += mode === "classic" ? 3 : VALUE[2]; queenPending = null; msg = `Queen covered! +${mode === "classic" ? 3 : VALUE[2]}`; }
    else { const q = coins.find((c) => c.kind === 2)!; Object.assign(q, freeCentre(coins), { in: false, by: undefined }); queenPending = null; msg = "Queen not covered, back to the centre."; }
  }
  // Freestyle: the queen went in last with nothing left to cover it, so it counts straight away.
  if (mode === "freestyle" && queenPending === seat && coins.every((c) => c.in || c.kind === 2)) {
    score[seat] += VALUE[2]; queenPending = null; msg = `Queen pocketed last! +${VALUE[2]}`;
  }
  if (sim.strikerIn) {
    msg = "Foul! Striker pocketed.";
    keep = false;
    // Penalty: one coin you've pocketed comes back to the centre.
    const back = mode === "classic"
      ? coins.find((c) => c.in && c.kind === team)
      : [...coins].reverse().find((c) => c.in && c.by === seat && c.kind !== 2);
    if (back) {
      Object.assign(back, freeCentre(coins), { in: false, by: undefined });
      score[mode === "classic" ? team : seat] -= mode === "classic" ? 1 : VALUE[back.kind];
    }
  }
  return { ...s, coins, turn: keep ? seat : (seat + 1) % countOf(s), score, queenPending, before: s.coins, lastShot: m.shot, shooter: seat, msg };
}

export const game: TurnGame<S, M> = {
  id: "carrom",
  minPlayers: 2,
  maxPlayers: 4,
  init: (players) => ({ mode: null, ...(players > 2 ? { players } : {}), coins: rack(), turn: 0, score: Array(players > 2 ? players : 2).fill(0), queenPending: null, before: null, lastShot: null, shooter: 0, msg: "" }),
  current: (s) => s.turn,
  apply,
  aiDelay: (s) => (s.mode === null ? 600 : shotDuration(s) + 700),
  outcome(s): Outcome {
    if (s.mode === null) return null;
    if (modeOf(s) === "classic") {
      // With partners, the colour's first seat stands for the pair.
      for (const k of [0, 1]) if (s.coins.filter((c) => c.kind === k).every((c) => c.in) && s.queenPending === null) return { winner: k };
      return null;
    }
    if (!s.coins.every((c) => c.in) || s.queenPending !== null) return null;
    const best = Math.max(...s.score), top = s.score.flatMap((v, i) => (v === best ? [i] : []));
    return top.length > 1 ? { winner: null, draw: true } : { winner: top[0] };
  },
  ai(s) {
    if (s.mode === null) return { setup: countOf(s) !== 3 && Math.random() < 0.5 ? "classic" : "freestyle" };
    const mode = modeOf(s), me = s.turn, side = sideOf(s, me);
    // Score that counts as mine, and everyone else's, in this mode.
    const mine = (x: S) => (mode === "classic" ? x.score[teamOf(me)] : x.score[me]);
    const theirs = (x: S) => (mode === "classic" ? x.score[1 - teamOf(me)] : x.score.reduce((a, v, i) => a + (i === me ? 0 : v), 0));
    const home = strikerAt(side, 500);
    let best: Shot = { x: 500, angle: Math.atan2(500 - home.y, 500 - home.x), power: 30 }, bv = -Infinity;
    const targets = s.coins.filter((c) => !c.in && (mode === "freestyle" || c.kind !== 1 - teamOf(me)));
    const unit = mode === "classic" ? 10 : 1;
    for (let i = 0; i < 160; i++) {
      const x = BASE_MIN + Math.random() * (BASE_MAX - BASE_MIN);
      if (!strikerFree(s.coins, x, side)) continue;
      const t = targets[Math.floor(Math.random() * targets.length)];
      if (!t) break;
      const p = strikerAt(side, x);
      const angle = Math.atan2(t.y - p.y, t.x - p.x) + (Math.random() - 0.5) * 0.15;
      const shot = { x, angle, power: 20 + Math.random() * 26 };
      const r = apply(s, { shot });
      const v = (mine(r) - mine(s)) * unit - (theirs(r) - theirs(s)) * unit * 0.8
        + (r.msg.startsWith("Foul") ? -15 * (mode === "classic" ? 1 : 2) : 0) + (r.queenPending === me ? 6 : 0) + (r.turn === me ? 4 : 0);
      if (v > bv) [best, bv] = [shot, v];
    }
    // The physics are exact, so the best of 160 tries would be a perfect shot every time.
    // A human-sized wobble in aim and strength keeps it beatable.
    return { shot: { x: best.x, angle: best.angle + (Math.random() - 0.5) * 0.07, power: best.power * (0.88 + Math.random() * 0.24) } };
  },
};

// Flat, warm palette that still reads as a carrom board on the dark site.
const C = { frame: "#3a2a1f", surface: "#ecd3a3", line: "#9a6a3a", pocket: "#151515", white: "#f6f3ea", black: "#2a2a2a", queen: "#e5484d", striker: "#3e63dd" };
const MAX_POWER = 48;

function Piece({ x, y, r, kind, sink, bad }: { x: number; y: number; r: number; kind: number; sink: number; bad?: boolean }) {
  if (sink >= 1) return null;
  const k = 1 - sink * 0.85; // shrink into the pocket
  const fill = bad ? "#9aa4b1" : [C.white, C.black, C.queen, C.striker][kind];
  const ring = kind === 1 ? "rgb(255 255 255 / 0.22)" : "rgb(0 0 0 / 0.18)";
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`} opacity={1 - sink * 0.6}>
      <circle r={r} fill={fill} />
      <circle r={r * 0.62} fill="none" stroke={kind === 3 ? "rgb(255 255 255 / 0.7)" : ring} strokeWidth={r * 0.12} />
      {kind === 3 && <circle r={r * 0.18} fill="white" />}
    </g>
  );
}

/** Where the striker first touches something along a straight line: a coin (and which way it'll go) or a cushion. */
function firstHit(coins: Coin[], x0: number, y0: number, angle: number) {
  const dx = Math.cos(angle), dy = Math.sin(angle), R = STRIKER_R + COIN_R;
  let t = Infinity, coin: Coin | null = null;
  for (const c of coins) {
    if (c.in) continue;
    const fx = x0 - c.x, fy = y0 - c.y, b = fx * dx + fy * dy, q = fx * fx + fy * fy - R * R, disc = b * b - q;
    if (disc < 0) continue;
    const tt = -b - Math.sqrt(disc);
    if (tt > 0.5 && tt < t) { t = tt; coin = c; }
  }
  const lo = STRIKER_R + 26, hi = SIZE - STRIKER_R - 26; // playing surface inside the frame
  const tw = Math.min(dx > 0 ? (hi - x0) / dx : dx < 0 ? (lo - x0) / dx : Infinity, dy > 0 ? (hi - y0) / dy : dy < 0 ? (lo - y0) / dy : Infinity);
  if (tw < t) {
    const x = x0 + dx * tw, y = y0 + dy * tw;
    const hitsSide = Math.abs(x - lo) < 1 || Math.abs(x - hi) < 1;
    return { x, y, coin: null, out: hitsSide ? Math.atan2(dy, -dx) : Math.atan2(-dy, dx) };
  }
  const x = x0 + dx * t, y = y0 + dy * t;
  return { x, y, coin, out: Math.atan2(coin!.y - y, coin!.x - x) };
}

function Setup({ canPick, onPick, players }: { canPick: boolean; onPick: (m: Mode) => void; players: number }) {
  const modes: [Mode, string, string][] = [
    ["classic", "Classic", players === 4 ? "Partners: opposite seats play white against black. Pocket all of yours first; the queen is worth 3 once covered."
      : players === 3 ? "Needs two or four players: white against black, or partners." : "White against black. Pocket all of your coins first; the queen is worth 3 once covered."],
    ["freestyle", "Freestyle", "Any coin is yours if you pocket it: white 20, black 10, queen 50. Most points wins."],
  ];
  return (
    <div className="flex flex-col items-center gap-4 w-[min(100cqw,560px)]">
      <p className="text-muted text-sm">{canPick ? "Pick a mode" : "Waiting for the first player to pick a mode…"}</p>
      <div className="grid sm:grid-cols-2 gap-3 w-full">
        {modes.map(([id, name, blurb], i) => (
          <button key={id} disabled={!canPick || (id === "classic" && players === 3)} onClick={() => onPick(id)}
            className="text-left rounded-xl border border-line p-4 flex flex-col gap-3 hover:border-line-strong hover:bg-white/[0.03] transition-colors disabled:opacity-60 fade-up" style={{ animationDelay: `${i * 60}ms` }}>
            <svg viewBox="0 0 120 44" className="w-28 h-auto">
              {(id === "classic" ? [[22, 0], [46, 1], [70, 2], [94, 0]] : [[22, 0], [46, 1], [70, 2], [94, 1]]).map(([x, k], j) => (
                <g key={j}>
                  <circle cx={x} cy="22" r="11" fill={[C.white, C.black, C.queen][k]} stroke="rgb(255 255 255 / 0.25)" strokeWidth={k === 1 ? 1 : 0} />
                  {id === "freestyle" && <text x={x} y="42" textAnchor="middle" fontSize="8" fill="#8b949e">{[20, 10, 50][k]}</text>}
                </g>
              ))}
            </svg>
            <div><div className="font-medium">{name}</div><div className="text-sm text-muted mt-0.5">{blurb}</div></div>
          </button>
        ))}
      </div>
    </div>
  );
}

type Drag =
  | { mode: "pending"; px: number; py: number; x0: number; y0: number } // pressed the striker; direction decides
  | { mode: "place"; px: number; offset: number }
  | { mode: "aim"; x0: number; y0: number; x: number; y: number; scale: number; startPx: [number, number]; nowPx: [number, number] };

export function Board({ state, onMove, disabled, mySeats, names, onAim, peerAim }: BoardProps<S, M>) {
  const [frame, setFrame] = useState<Frame | null>(null);
  const [sx, setSx] = useState(500);
  const [drag, setDragState] = useState<Drag | null>(null);
  const dragRef = useRef(drag);
  const setDrag = (d: Drag | null) => { dragRef.current = d; setDragState(d); };
  const svg = useRef<SVGSVGElement>(null);
  const prevKey = useRef<string>("");
  const n = countOf(state);
  // Your side is always at the bottom: the board turns a quarter for each side round from it.
  const view = mySeats.length === 1 ? sideOf(state, mySeats[0]) : 0;
  const flip = view === 1 || view === 2; // the slider runs the other way along your baseline
  const seat = state.turn, side = sideOf(state, seat);
  const mode = modeOf(state);

  // Play back the most recent shot whenever a new state arrives (yours, the computer's or a friend's).
  // Everything the replay needs, as text: a fresh but identical state from a room poll never restarts it.
  const shotKey = JSON.stringify({ mode: state.mode, before: state.before, shot: state.lastShot, shooter: state.shooter, score: state.score, turn: state.turn });
  useEffect(() => {
    const state = JSON.parse(shotKey) as { mode: S["mode"]; before: S["before"]; shot: S["lastShot"]; shooter: number; score: S["score"]; turn: number };
    if (state.mode === null) return;
    const key = JSON.stringify(state.shot) + JSON.stringify(state.score) + state.turn;
    if (!state.before || !state.shot || key === prevKey.current) { prevKey.current = key; return; }
    prevKey.current = key;
    const { frames } = simulate(state.before, state.shooter, state.shot, true);
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const i = Math.floor((t - t0) / (1000 / 60)); // time-based, so it plays at the same speed on any display
      if (i >= frames.length) { setFrame(null); return; }
      setFrame(frames[i]);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); setFrame(null); };
  }, [shotKey]);

  const busy = disabled || frame !== null;
  const clampX = (x: number) => Math.max(BASE_MIN, Math.min(BASE_MAX, x));
  // Live view: whoever is watching sees the shooter's striker slide and their aim, close to live (online rooms).
  const peer = useSmooth(disabled && peerAim ? (peerAim as { x: number; dx: number; dy: number; p: number }) : null);
  useEffect(() => { if (!busy) onAim?.({ x: sx, dx: 0, dy: -1, p: 0 }); }, [sx, busy, onAim]);
  const viewX = peer ? peer.x : sx;
  const free = strikerFree(state.coins, viewX, side);
  const P = strikerAt(side, viewX); // the striker on the board

  // Arrow keys nudge the striker (Shift for fine steps).
  useEffect(() => {
    if (busy || state.mode === null) return;
    const key = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
      e.preventDefault();
      const step = (e.shiftKey ? 3 : 15) * (e.key === "ArrowRight" ? 1 : -1) * (flip ? -1 : 1);
      setSx((x) => clampX(x + step));
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [busy, flip, state.mode]);

  if (state.mode === null) return <Setup players={n} canPick={!disabled && mySeats.includes(state.turn)} onPick={(m) => onMove({ setup: m })} />;

  const rect = () => svg.current!.getBoundingClientRect();
  const toBoard = (cx: number, cy: number) => {
    const r = rect();
    let x = ((cx - r.left) / r.width) * SIZE, y = ((cy - r.top) / r.height) * SIZE;
    for (let i = 0; i < view; i++) [x, y] = [y, SIZE - x]; // undo the quarter turns
    return { x, y };
  };
  // Power comes from how far you pull on screen, so it feels the same on a phone and a big monitor.
  const fullPull = () => Math.max(110, Math.min(200, rect().width * 0.32));
  const aimOf = (d: Extract<Drag, { mode: "aim" }>) => {
    const px = Math.hypot(d.nowPx[0] - d.startPx[0], d.nowPx[1] - d.startPx[1]);
    return { angle: Math.atan2(d.y0 - d.y, d.x0 - d.x), power: MAX_POWER * Math.min(1, px / d.scale), px };
  };
  const startAim = (x0: number, y0: number, at: [number, number], now: [number, number], p: { x: number; y: number }) =>
    setDrag({ mode: "aim", x0, y0, x: p.x, y: p.y, scale: fullPull(), startPx: at, nowPx: now });

  const down = (e: React.PointerEvent) => {
    if (busy || e.button > 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = toBoard(e.clientX, e.clientY);
    // Generous grab area: at least ~28 screen pixels around the striker, so it's easy to catch with a finger.
    const grab = Math.max(STRIKER_R * 1.5, (28 / rect().width) * SIZE);
    // Only the striker starts a shot: press on it and pull back. Placing it is the slider's job.
    if (Math.hypot(p.x - P.x, p.y - P.y) < grab) startAim(P.x, P.y, [e.clientX, e.clientY], [e.clientX, e.clientY], p);
  };
  const move = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    const p = toBoard(e.clientX, e.clientY);
    if (d.mode !== "aim") return;
    const next = { ...d, x: p.x, y: p.y, nowPx: [e.clientX, e.clientY] as [number, number] };
    setDrag(next);
    const a = aimOf(next);
    onAim?.(a.px >= 14 ? { x: sx, dx: Math.cos(a.angle), dy: Math.sin(a.angle), p: a.power / MAX_POWER } : { x: sx, dx: 0, dy: -1, p: 0 });
  };
  const up = () => {
    const d = dragRef.current;
    setDrag(null);
    if (!d || d.mode !== "aim") return;
    const { angle, power, px } = aimOf(d);
    if (px < 14 || !free) return; // let go near where you started to cancel
    navigator.vibrate?.(12);
    const shot = { x: sx, angle, power };
    onMove({ shot, result: apply(state, { shot }) });
  };

  const pieces = frame ?? state.coins.map((c) => ({ ...c, r: COIN_R, sink: c.in ? 1 : 0 }));
  const aim = peer ? (peer.p > 0.02 ? { angle: Math.atan2(peer.dy, peer.dx), power: peer.p * MAX_POWER, px: 99 } : null)
    : drag?.mode === "aim" ? aimOf(drag) : null;
  const aiming = aim && aim.px >= 14;
  const hit = aiming ? firstHit(state.coins, P.x, P.y, aim.angle) : null;
  const nameOf = (p: number) => names?.[p] ?? (mode === "classic" && n === 2 ? ["White", "Black"][p] : `Player ${p + 1}`);
  // Scoreboard rows: the two colours in classic (both partners named), every player in freestyle.
  const rows = mode === "classic" ? [0, 1] : [...Array(n).keys()];
  const rowName = (p: number) => (mode === "classic" && n === 4 ? `${nameOf(p)} & ${nameOf(p + 2)}` : nameOf(p));
  const rowOn = (p: number) => !frame && (mode === "classic" ? teamOf(state.turn) === p : state.turn === p);
  const rowQueen = (p: number) => state.queenPending !== null && (mode === "classic" ? teamOf(state.queenPending) === p : state.queenPending === p);
  const left = (k: number) => state.coins.filter((c) => c.kind === k && !c.in).length;
  const hint = busy ? "" : !free ? "The striker is sitting on a coin. Slide it somewhere clear."
    : aiming ? "Release to shoot. Drag back to where you started to cancel."
    : "Move the striker with the slider below, then drag back from the striker and let go to shoot.";

  return (
    <div className="flex flex-col items-center gap-3 w-[min(100cqw,calc(100cqh-235px),660px)]">
      {/* Scoreboard: both players, whose turn it is, and what each is playing for. */}
      <div className={`w-full grid gap-2 ${rows.length === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
        {rows.map((p) => {
          const on = rowOn(p);
          return (
            <div key={p} className={`flex items-center gap-3 rounded-xl px-3 py-2 transition-colors ${on ? "bg-white/[0.06]" : ""} ${p === 1 && rows.length === 2 ? "flex-row-reverse text-right" : ""}`}>
              {mode === "classic"
                ? <span className={`w-5 h-5 rounded-full shrink-0 ${p === 1 ? "border border-white/30" : ""}`} style={{ background: p === 0 ? C.white : C.black }} />
                : <span className={`w-2 h-2 rounded-full shrink-0 ${on ? "bg-blue-500 animate-pulse" : "bg-white/15"}`} />}
              <div className="min-w-0 flex-1">
                <div className={`text-sm truncate ${on ? "text-fg" : "text-muted"}`}>{rowName(p)}{rowQueen(p) && <span className="text-[#e5484d]"> · queen to cover</span>}</div>
                {mode === "classic" && <div className="text-xs text-faint">{left(p)} left</div>}
              </div>
              <span key={state.score[p]} className="text-2xl font-semibold tabular-nums anim-land">{state.score[p]}</span>
            </div>
          );
        })}
      </div>

      <svg ref={svg} viewBox="0 0 1000 1000" className="w-full touch-none select-none rounded-xl"
        style={{ transform: view ? `rotate(${view * 90}deg)` : undefined, cursor: busy ? "default" : drag ? "grabbing" : "default" }}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => setDrag(null)} onLostPointerCapture={() => dragRef.current && setDrag(null)}>
        <rect width="1000" height="1000" rx="28" fill={C.frame} />
        <rect x="26" y="26" width="948" height="948" rx="6" fill={C.surface} />
        {POCKETS.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={POCKET_R} fill={C.pocket} />)}
        <g fill="none" stroke={C.line} strokeWidth="3" opacity="0.8">
          <circle cx="500" cy="500" r="125" />
          <circle cx="500" cy="500" r="32" />
          {[0, 90, 180, 270].map((deg) => (
            <g key={deg} transform={`rotate(${deg} 500 500)`}>
              <rect x={BASE_MIN - 35} y={BASE - 35} width={BASE_MAX - BASE_MIN + 70} height="70" rx="35" />
              <circle cx={BASE_MIN} cy={BASE} r="22" fill={C.queen} fillOpacity="0.5" stroke="none" />
              <circle cx={BASE_MAX} cy={BASE} r="22" fill={C.queen} fillOpacity="0.5" stroke="none" />
            </g>
          ))}
          {[[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([dx, dy], i) => (
            <line key={i} x1={500 + dx * 190} y1={500 + dy * 190} x2={500 + dx * 330} y2={500 + dy * 330} />
          ))}
        </g>
        {/* The active baseline glows so it's clear where the striker lives. */}
        {!frame && !busy && <rect transform={`rotate(${[0, 270, 180, 90][side]} 500 500)`} x={BASE_MIN - 35} y={BASE - 35} width={BASE_MAX - BASE_MIN + 70} height="70" rx="35" fill="#3e63dd" opacity={0.08} />}
        {pieces.map((b, i) => <Piece key={i} {...b} />)}
        {!frame && (
          <g opacity={busy && !peer ? 0.45 : 1}>
            {aiming && hit && (
              <g pointerEvents="none">
                {/* Path to the first contact, a ghost striker there, and where the struck coin (or the striker) goes next. */}
                <line x1={P.x} y1={P.y} x2={hit.x} y2={hit.y} stroke="white" strokeWidth="4" strokeLinecap="round" strokeDasharray="2 14" opacity="0.9" />
                <circle cx={hit.x} cy={hit.y} r={STRIKER_R} fill="none" stroke="white" strokeWidth="3" opacity="0.7" />
                <line x1={hit.coin ? hit.coin.x : hit.x} y1={hit.coin ? hit.coin.y : hit.y}
                  x2={(hit.coin ? hit.coin.x : hit.x) + Math.cos(hit.out) * (60 + aim.power * 3)} y2={(hit.coin ? hit.coin.y : hit.y) + Math.sin(hit.out) * (60 + aim.power * 3)}
                  stroke={hit.coin ? "#ffd166" : "white"} strokeWidth="4" strokeLinecap="round" opacity={hit.coin ? 0.95 : 0.4} strokeDasharray={hit.coin ? undefined : "2 12"} />
                {/* Pull-back band behind the striker, longer with more power. */}
                <line x1={P.x} y1={P.y} x2={P.x - Math.cos(aim.angle) * (20 + aim.power * 3.2)} y2={P.y - Math.sin(aim.angle) * (20 + aim.power * 3.2)}
                  stroke={C.striker} strokeWidth="10" strokeLinecap="round" opacity="0.45" />
              </g>
            )}
            {!busy && !drag && free && <circle cx={P.x} cy={P.y} r={STRIKER_R + 10} fill="none" stroke="white" strokeWidth="3" opacity="0.6" style={{ cursor: "grab" }}><animate attributeName="r" values={`${STRIKER_R + 6};${STRIKER_R + 16};${STRIKER_R + 6}`} dur="1.4s" repeatCount="indefinite" /></circle>}
            <Piece x={P.x} y={P.y} r={STRIKER_R} kind={3} sink={0} bad={!free} />
          </g>
        )}
      </svg>

      {/* Placement slider: precise on touch screens, and it mirrors the striker for whoever sits at the top. */}
      <div className="w-full flex items-center gap-3">
        <Icon name="swap_horiz" size={18} className="text-faint" />
        <input type="range" min={BASE_MIN} max={BASE_MAX} step={1} disabled={busy} aria-label="Striker position"
          value={flip ? SIZE - sx : sx} onChange={(e) => setSx(clampX(flip ? SIZE - Number(e.target.value) : Number(e.target.value)))}
          className="flex-1 h-10 accent-[#3e63dd] disabled:opacity-40 cursor-pointer touch-pan-y" />
        <div className="w-24 h-1.5 rounded-full bg-white/[0.07] overflow-hidden" aria-label="Shot power">
          <div className={`h-full rounded-full transition-[width] duration-75 ${aim && aim.power > MAX_POWER * 0.85 ? "bg-[#e5484d]" : "bg-blue-500"}`} style={{ width: `${aiming ? (aim.power / MAX_POWER) * 100 : 0}%` }} />
        </div>
      </div>
      <p className={`text-sm text-center min-h-5 ${state.msg && !aiming ? "text-amber-400" : "text-muted"}`}>{aiming || !state.msg ? hint : state.msg}</p>
    </div>
  );
}
