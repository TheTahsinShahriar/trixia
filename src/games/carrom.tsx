"use client";
import { useEffect, useRef, useState } from "react";
import type { BoardProps, Outcome, TurnGame } from "@/lib/types";

// Board units: 0..1000. Coins: kind 0 = white, 1 = black, 2 = queen. Seat 0 plays white, seat 1 black.
type Coin = { x: number; y: number; kind: number; in: boolean };
type Shot = { x: number; angle: number; power: number };
type S = { coins: Coin[]; turn: number; score: [number, number]; queenPending: number | null; before: Coin[] | null; lastShot: Shot | null; shooter: number; msg: string };
type M = { shot: Shot; result?: S }; // result: authoritative outcome computed by the shooter

const SIZE = 1000, COIN_R = 22, STRIKER_R = 30, POCKET_R = 46, FRICTION = 0.985, BASE = 840, BASE_MIN = 200, BASE_MAX = 800;
const POCKETS = [[40, 40], [960, 40], [40, 960], [960, 960]];
const baselineY = (seat: number) => (seat === 0 ? BASE : SIZE - BASE);

function rack(): Coin[] {
  const c: Coin[] = [{ x: 500, y: 500, kind: 2, in: false }];
  const d = COIN_R * 2 + 1;
  for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; c.push({ x: 500 + Math.cos(a) * d, y: 500 + Math.sin(a) * d, kind: i % 2, in: false }); }
  for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6 + Math.PI / 12; c.push({ x: 500 + Math.cos(a) * d * 1.95, y: 500 + Math.sin(a) * d * 1.95, kind: i % 2 === 0 ? 1 : 0, in: false }); }
  return c;
}

type Body = { x: number; y: number; vx: number; vy: number; r: number; m: number; in: boolean; kind: number };

/** Runs the shot to rest. Calls onFrame (optional) every few steps for animation. */
export function simulate(coins: Coin[], seat: number, shot: Shot, onFrame?: (b: Body[]) => void) {
  const bodies: Body[] = coins.map((c) => ({ ...c, vx: 0, vy: 0, r: COIN_R, m: 1 }));
  const striker: Body = { x: shot.x, y: baselineY(seat), vx: Math.cos(shot.angle) * shot.power, vy: Math.sin(shot.angle) * shot.power, r: STRIKER_R, m: 1.6, in: false, kind: 3 };
  bodies.push(striker);
  const frames: Body[][] = [];
  for (let step = 0; step < 4000; step++) {
    for (const b of bodies) {
      if (b.in) continue;
      b.x += b.vx; b.y += b.vy; b.vx *= FRICTION; b.vy *= FRICTION;
      if (Math.hypot(b.vx, b.vy) < 0.05) { b.vx = 0; b.vy = 0; }
      if (b.x < b.r) { b.x = b.r; b.vx = -b.vx * 0.8; }
      if (b.x > SIZE - b.r) { b.x = SIZE - b.r; b.vx = -b.vx * 0.8; }
      if (b.y < b.r) { b.y = b.r; b.vy = -b.vy * 0.8; }
      if (b.y > SIZE - b.r) { b.y = SIZE - b.r; b.vy = -b.vy * 0.8; }
      for (const [px, py] of POCKETS) if (Math.hypot(b.x - px, b.y - py) < POCKET_R - b.r * 0.3) { b.in = true; b.vx = b.vy = 0; }
    }
    for (let i = 0; i < bodies.length; i++)
      for (let j = i + 1; j < bodies.length; j++) {
        const a = bodies[i], c = bodies[j];
        if (a.in || c.in) continue;
        const dx = c.x - a.x, dy = c.y - a.y, dist = Math.hypot(dx, dy), min = a.r + c.r;
        if (dist >= min || dist === 0) continue;
        const nx = dx / dist, ny = dy / dist, overlap = (min - dist) / 2;
        a.x -= nx * overlap; a.y -= ny * overlap; c.x += nx * overlap; c.y += ny * overlap;
        const rel = (a.vx - c.vx) * nx + (a.vy - c.vy) * ny;
        if (rel <= 0) continue;
        const imp = (2 * rel) / (a.m + c.m) * 0.95;
        a.vx -= imp * c.m * nx; a.vy -= imp * c.m * ny; c.vx += imp * a.m * nx; c.vy += imp * a.m * ny;
      }
    if (onFrame && step % 2 === 0) frames.push(bodies.map((b) => ({ ...b })));
    if (bodies.every((b) => b.in || (b.vx === 0 && b.vy === 0))) break;
  }
  if (onFrame) frames.forEach((f) => onFrame(f));
  return { coins: bodies.slice(0, -1).map(({ x, y, kind, in: i }) => ({ x, y, kind, in: i })), strikerIn: striker.in, frames };
}

function freeCentre(coins: Coin[]) {
  for (let r = 0; r < 300; r += 10)
    for (let a = 0; a < 6.28; a += 0.5) {
      const x = 500 + Math.cos(a) * r, y = 500 + Math.sin(a) * r;
      if (coins.every((c) => c.in || Math.hypot(c.x - x, c.y - y) > COIN_R * 2)) return { x, y };
    }
  return { x: 500, y: 500 };
}

function apply(s: S, m: M): S {
  if (m.result) return m.result;
  const seat = s.turn, mine = seat, theirs = 1 - seat;
  const { coins, strikerIn } = simulate(s.coins, seat, m.shot);
  const newly = coins.filter((c, i) => c.in && !s.coins[i].in);
  const score: [number, number] = [...s.score];
  let queenPending = s.queenPending;
  let keep = false;
  let msg = "";
  const ownIn = newly.filter((c) => c.kind === mine).length;
  score[mine] += ownIn;
  score[theirs] += newly.filter((c) => c.kind === theirs).length;
  if (ownIn) keep = true;
  if (newly.some((c) => c.kind === 2)) { queenPending = seat; keep = true; msg = "Queen pocketed! Cover it with your next coin."; }
  if (s.queenPending === seat && !newly.some((c) => c.kind === 2)) {
    if (ownIn) { score[mine] += 3; queenPending = null; msg = "Queen covered! +3"; }
    else { const q = coins.find((c) => c.kind === 2)!; Object.assign(q, freeCentre(coins), { in: false }); queenPending = null; msg = "Queen not covered, back to centre."; }
  }
  if (strikerIn) {
    msg = "Foul! Striker pocketed.";
    keep = false;
    const back = coins.find((c) => c.in && c.kind === mine);
    if (back) { Object.assign(back, freeCentre(coins), { in: false }); score[mine]--; }
  }
  return { coins, turn: keep ? seat : 1 - seat, score, queenPending, before: s.coins, lastShot: m.shot, shooter: seat, msg };
}

export const game: TurnGame<S, M> = {
  id: "carrom",
  minPlayers: 2,
  maxPlayers: 2,
  init: () => ({ coins: rack(), turn: 0, score: [0, 0], queenPending: null, before: null, lastShot: null, shooter: 0, msg: "" }),
  current: (s) => s.turn,
  apply,
  outcome(s): Outcome {
    for (const k of [0, 1]) if (s.coins.filter((c) => c.kind === k).every((c) => c.in) && s.queenPending === null) return { winner: k };
    return null;
  },
  ai(s) {
    let best: Shot = { x: 500, angle: s.turn === 0 ? -Math.PI / 2 : Math.PI / 2, power: 30 }, bv = -Infinity;
    for (let i = 0; i < 160; i++) {
      const x = BASE_MIN + Math.random() * (BASE_MAX - BASE_MIN);
      const targets = s.coins.filter((c) => !c.in && c.kind !== 1 - s.turn);
      const t = targets[Math.floor(Math.random() * targets.length)];
      if (!t) break;
      const angle = Math.atan2(t.y - baselineY(s.turn), t.x - x) + (Math.random() - 0.5) * 0.15;
      const shot = { x, angle, power: 18 + Math.random() * 22 };
      const r = apply(s, { shot });
      const v = (r.score[s.turn] - s.score[s.turn]) * 10 - (r.score[1 - s.turn] - s.score[1 - s.turn]) * 8 + (r.msg.startsWith("Foul") ? -15 : 0) + (r.queenPending === s.turn ? 6 : 0);
      if (v > bv) [best, bv] = [shot, v];
    }
    return { shot: best };
  },
};

const COIN_FILL = ["#f5f5f4", "#1c1917", "#dc2626", "#2563eb"];

export function Board({ state, onMove, disabled, mySeats }: BoardProps<S, M>) {
  const [frame, setFrame] = useState<{ x: number; y: number; kind: number; in: boolean; r: number }[] | null>(null);
  const [sx, setSx] = useState(500);
  const [aim, setAimState] = useState<{ x: number; y: number } | null>(null);
  // Mirror aim in a ref so a quick flick (down/move/up before a re-render) still shoots.
  const aimRef = useRef<{ x: number; y: number } | null>(null);
  const setAim = (a: { x: number; y: number } | null) => { aimRef.current = a; setAimState(a); };
  const svg = useRef<SVGSVGElement>(null);
  const prevKey = useRef<string>("");
  const flip = mySeats.length === 1 && mySeats[0] === 1;
  const seat = state.turn;
  const by = baselineY(seat);

  // Animate the most recent shot whenever a new state arrives.
  useEffect(() => {
    const key = JSON.stringify(state.lastShot) + JSON.stringify(state.score) + state.turn;
    if (!state.before || !state.lastShot || key === prevKey.current) { prevKey.current = key; return; }
    prevKey.current = key;
    const { frames } = simulate(state.before, state.shooter, state.lastShot);
    let i = 0, raf = 0;
    const tick = () => {
      if (i >= frames.length) { setFrame(null); return; }
      setFrame(frames[i]); i += 1; raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [state]);

  const toBoard = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    let x = ((e.clientX - r.left) / r.width) * SIZE, y = ((e.clientY - r.top) / r.height) * SIZE;
    if (flip) { x = SIZE - x; y = SIZE - y; }
    return { x, y };
  };
  const busy = disabled || frame !== null;
  const shoot = () => {
    const a = aimRef.current;
    if (!a) return;
    const dx = sx - a.x, dy = by - a.y, d = Math.hypot(dx, dy);
    setAim(null);
    if (d < 15) return;
    const shot = { x: sx, angle: Math.atan2(dy, dx), power: Math.min(45, d / 6) };
    onMove({ shot, result: apply(state, { shot }) });
  };

  const bodies = frame ?? [...state.coins.map((c) => ({ ...c, r: COIN_R }))];
  return (
    <div className="flex flex-col items-center gap-3">
      <svg ref={svg} viewBox="0 0 1000 1000" className="w-[min(100cqw,calc(100cqh-180px),620px)] touch-none rounded-xl" style={{ transform: flip ? "rotate(180deg)" : undefined }}
        onPointerDown={(e) => { if (busy) return; const p = toBoard(e); if (Math.abs(p.y - by) < 50 && Math.abs(p.x - sx) < 50) setAim(p); }}
        onPointerMove={(e) => { if (aimRef.current) setAim(toBoard(e)); }}
        onPointerUp={shoot}>
        <rect width="1000" height="1000" fill="#7c2d12" />
        <rect x="20" y="20" width="960" height="960" fill="#fde68a" />
        {POCKETS.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={POCKET_R} fill="#1c1917" />)}
        <circle cx="500" cy="500" r="120" fill="none" stroke="#b45309" strokeWidth="3" />
        <circle cx="500" cy="500" r="30" fill="none" stroke="#b91c1c" strokeWidth="3" />
        {[BASE, SIZE - BASE].map((y) => <g key={y}><line x1={BASE_MIN} x2={BASE_MAX} y1={y - 35} y2={y - 35} stroke="#b45309" strokeWidth="3" /><line x1={BASE_MIN} x2={BASE_MAX} y1={y + 35} y2={y + 35} stroke="#b45309" strokeWidth="3" /></g>)}
        {bodies.filter((b) => !b.in).map((b, i) => (
          <circle key={i} cx={b.x} cy={b.y} r={b.r} fill={COIN_FILL[b.kind]} stroke={b.kind === 1 ? "#57534e" : "#a8a29e"} strokeWidth="3" />
        ))}
        {!frame && (
          <g>
            {aim && (() => {
              const dx = sx - aim.x, dy = by - aim.y, a = Math.atan2(dy, dx), len = Math.min(45, Math.hypot(dx, dy) / 6) * 14;
              return <line x1={sx} y1={by} x2={sx + Math.cos(a) * len} y2={by + Math.sin(a) * len} stroke="#0369a1" strokeWidth="5" strokeDasharray="14 10" />;
            })()}
            <circle cx={sx} cy={by} r={STRIKER_R} fill={COIN_FILL[3]} stroke="white" strokeWidth="4" opacity={busy ? 0.5 : 1} />
          </g>
        )}
      </svg>
      <input type="range" min={BASE_MIN} max={BASE_MAX} value={sx} disabled={busy} onChange={(e) => setSx(+e.target.value)} className="w-[min(100cqw,420px)] accent-blue-500" style={{ direction: flip ? "rtl" : "ltr" }} />
      <p className="text-xs text-muted text-center">Slide to place the striker, then drag back from it and release to shoot.</p>
      <div className="flex gap-6 text-sm">
        <span className="flex items-center gap-1.5 text-muted"><span className="w-3 h-3 rounded-full bg-stone-100" />White <b className="font-mono text-fg">{state.score[0]}</b></span>
        <span className="flex items-center gap-1.5 text-muted"><span className="w-3 h-3 rounded-full bg-stone-900 border border-stone-500" />Black <b className="font-mono text-fg">{state.score[1]}</b></span>
      </div>
      {state.msg && <p className="text-amber-400 text-sm">{state.msg}</p>}
    </div>
  );
}
