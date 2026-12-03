"use client";
import { useEffect, useRef, useState } from "react";
import type { BoardProps, Outcome, TurnGame } from "@/lib/types";

// Board units: 0..1000. Coins: kind 0 = white, 1 = black, 2 = queen. Seat 0 plays white, seat 1 black.
type Coin = { x: number; y: number; kind: number; in: boolean };
type Shot = { x: number; angle: number; power: number };
type S = { coins: Coin[]; turn: number; score: [number, number]; queenPending: number | null; before: Coin[] | null; lastShot: Shot | null; shooter: number; msg: string };
type M = { shot: Shot; result?: S }; // result: authoritative outcome computed by the shooter

const SIZE = 1000, COIN_R = 22, STRIKER_R = 30, POCKET_R = 46, BASE = 840, BASE_MIN = 200, BASE_MAX = 800;
const POCKETS = [[40, 40], [960, 40], [40, 960], [960, 960]];
const baselineY = (seat: number) => (seat === 0 ? BASE : SIZE - BASE);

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
export function simulate(coins: Coin[], seat: number, shot: Shot, record = false) {
  const bodies: Body[] = coins.map((c) => ({ ...c, vx: 0, vy: 0, r: COIN_R, m: 1, sink: c.in ? 1 : 0 }));
  const v = shot.power / SUB;
  const striker: Body = { x: shot.x, y: baselineY(seat), vx: Math.cos(shot.angle) * v, vy: Math.sin(shot.angle) * v, r: STRIKER_R, m: 1.5, in: false, kind: 3, sink: 0 };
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
export const shotDuration = (s: S) => (s.before && s.lastShot ? simulate(s.before, s.shooter, s.lastShot, true).frames.length * (1000 / 60) : 0);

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
  aiDelay: (s) => shotDuration(s) + 700,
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
      const shot = { x, angle, power: 20 + Math.random() * 26 };
      const r = apply(s, { shot });
      const v = (r.score[s.turn] - s.score[s.turn]) * 10 - (r.score[1 - s.turn] - s.score[1 - s.turn]) * 8 + (r.msg.startsWith("Foul") ? -15 : 0) + (r.queenPending === s.turn ? 6 : 0);
      if (v > bv) [best, bv] = [shot, v];
    }
    return { shot: best };
  },
};

// Flat, warm palette that still reads as a carrom board on the dark site.
const C = { frame: "#3a2a1f", surface: "#ecd3a3", line: "#9a6a3a", pocket: "#151515", white: "#f6f3ea", black: "#2a2a2a", queen: "#e5484d", striker: "#3e63dd" };
const MAX_POWER = 48;

function Piece({ x, y, r, kind, sink }: { x: number; y: number; r: number; kind: number; sink: number }) {
  if (sink >= 1) return null;
  const k = 1 - sink * 0.85; // shrink into the pocket
  const fill = [C.white, C.black, C.queen, C.striker][kind];
  const ring = kind === 1 ? "rgb(255 255 255 / 0.22)" : "rgb(0 0 0 / 0.18)";
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`} opacity={1 - sink * 0.6}>
      <circle r={r} fill={fill} />
      <circle r={r * 0.62} fill="none" stroke={kind === 3 ? "rgb(255 255 255 / 0.7)" : ring} strokeWidth={r * 0.12} />
      {kind === 3 && <circle r={r * 0.18} fill="white" />}
    </g>
  );
}

export function Board({ state, onMove, disabled, mySeats }: BoardProps<S, M>) {
  const [frame, setFrame] = useState<Frame | null>(null);
  const [sx, setSx] = useState(500);
  // Pointer interaction: "place" slides the striker along the baseline, "aim" is a slingshot pull.
  const [drag, setDragState] = useState<null | { mode: "place" | "aim"; x0: number; y0: number; x: number; y: number }>(null);
  const dragRef = useRef(drag);
  const setDrag = (d: typeof drag) => { dragRef.current = d; setDragState(d); };
  const svg = useRef<SVGSVGElement>(null);
  const prevKey = useRef<string>("");
  const flip = mySeats.length === 1 && mySeats[0] === 1;
  const seat = state.turn;
  const by = baselineY(seat);

  // Play back the most recent shot whenever a new state arrives (yours, the computer's or a friend's).
  useEffect(() => {
    const key = JSON.stringify(state.lastShot) + JSON.stringify(state.score) + state.turn;
    if (!state.before || !state.lastShot || key === prevKey.current) { prevKey.current = key; return; }
    prevKey.current = key;
    const { frames } = simulate(state.before, state.shooter, state.lastShot, true);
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
  }, [state]);

  const toBoard = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    let x = ((e.clientX - r.left) / r.width) * SIZE, y = ((e.clientY - r.top) / r.height) * SIZE;
    if (flip) { x = SIZE - x; y = SIZE - y; }
    return { x, y };
  };
  const busy = disabled || frame !== null;
  const clampX = (x: number) => Math.max(BASE_MIN, Math.min(BASE_MAX, x));
  // Slingshot: pull away from where you pressed; the shot goes the opposite way.
  const aimOf = (d: NonNullable<typeof drag>) => {
    const dx = d.x0 - d.x, dy = d.y0 - d.y, dist = Math.hypot(dx, dy);
    return { angle: Math.atan2(dy, dx), power: Math.min(MAX_POWER, dist / 5), dist };
  };

  const down = (e: React.PointerEvent) => {
    if (busy) return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    const p = toBoard(e);
    const nearStriker = Math.abs(p.y - by) < 55 && Math.abs(p.x - sx) < 70;
    setDrag({ mode: nearStriker ? "place" : "aim", x0: p.x, y0: p.y, x: p.x, y: p.y });
  };
  const move = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    const p = toBoard(e);
    if (d.mode === "place") {
      // Pulling well off the baseline turns a placement into an aim.
      if (Math.abs(p.y - by) > 90) setDrag({ mode: "aim", x0: sx, y0: by, x: p.x, y: p.y });
      else { setSx(clampX(p.x)); setDrag({ ...d, x: p.x, y: p.y }); }
    } else setDrag({ ...d, x: p.x, y: p.y });
  };
  const up = () => {
    const d = dragRef.current;
    setDrag(null);
    if (!d || d.mode !== "aim") return;
    const { angle, power, dist } = aimOf(d);
    if (dist < 20) return;
    const shot = { x: sx, angle, power };
    onMove({ shot, result: apply(state, { shot }) });
  };

  const pieces = frame ?? state.coins.map((c) => ({ ...c, r: COIN_R, sink: c.in ? 1 : 0 }));
  const aim = drag?.mode === "aim" ? aimOf(drag) : null;
  return (
    <div className="flex flex-col items-center gap-3">
      <svg ref={svg} viewBox="0 0 1000 1000" className="w-[min(100cqw,calc(100cqh-150px),640px)] touch-none select-none rounded-xl"
        style={{ transform: flip ? "rotate(180deg)" : undefined, cursor: busy ? "default" : drag?.mode === "place" ? "ew-resize" : "crosshair" }}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => setDrag(null)}>
        <rect width="1000" height="1000" rx="28" fill={C.frame} />
        <rect x="26" y="26" width="948" height="948" rx="6" fill={C.surface} />
        {POCKETS.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={POCKET_R} fill={C.pocket} />)}
        <g fill="none" stroke={C.line} strokeWidth="3" opacity="0.8">
          <circle cx="500" cy="500" r="125" />
          <circle cx="500" cy="500" r="32" />
          {[BASE, SIZE - BASE].map((y) => (
            <g key={y}>
              <rect x={BASE_MIN - 35} y={y - 35} width={BASE_MAX - BASE_MIN + 70} height="70" rx="35" />
              <circle cx={BASE_MIN} cy={y} r="22" fill={C.queen} fillOpacity="0.5" stroke="none" />
              <circle cx={BASE_MAX} cy={y} r="22" fill={C.queen} fillOpacity="0.5" stroke="none" />
            </g>
          ))}
          {[[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([dx, dy], i) => (
            <line key={i} x1={500 + dx * 190} y1={500 + dy * 190} x2={500 + dx * 330} y2={500 + dy * 330} />
          ))}
        </g>
        {pieces.map((b, i) => <Piece key={i} {...b} />)}
        {!frame && (
          <g opacity={busy ? 0.45 : 1}>
            {aim && aim.dist >= 20 && (
              <>
                <line x1={sx} y1={by} x2={sx + Math.cos(aim.angle) * (120 + aim.power * 9)} y2={by + Math.sin(aim.angle) * (120 + aim.power * 9)}
                  stroke="white" strokeWidth="5" strokeLinecap="round" strokeDasharray="2 16" />
                <line x1={sx} y1={by} x2={sx - Math.cos(aim.angle) * aim.power * 3} y2={by - Math.sin(aim.angle) * aim.power * 3}
                  stroke={C.striker} strokeWidth="8" strokeLinecap="round" opacity="0.6" />
              </>
            )}
            <Piece x={sx} y={by} r={STRIKER_R} kind={3} sink={0} />
          </g>
        )}
      </svg>
      <div className="h-1.5 w-[min(100cqw,320px)] rounded-full bg-white/[0.07] overflow-hidden" aria-label="Shot power">
        <div className="h-full rounded-full bg-blue-500 transition-[width] duration-75" style={{ width: `${aim ? (aim.power / MAX_POWER) * 100 : 0}%` }} />
      </div>
      <p className="text-xs text-muted text-center">Drag the striker along the line to place it. Press anywhere else, pull back and release to shoot.</p>
      <div className="flex gap-6 text-sm">
        <span className="flex items-center gap-1.5 text-muted"><span className="w-3 h-3 rounded-full" style={{ background: C.white }} />White <b className="font-mono text-fg">{state.score[0]}</b></span>
        <span className="flex items-center gap-1.5 text-muted"><span className="w-3 h-3 rounded-full border border-white/30" style={{ background: C.black }} />Black <b className="font-mono text-fg">{state.score[1]}</b></span>
      </div>
      {state.msg && <p className="text-amber-400 text-sm">{state.msg}</p>}
    </div>
  );
}
