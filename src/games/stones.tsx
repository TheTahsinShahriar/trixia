"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { BoardProps, Outcome, TurnGame } from "@/lib/types";
import { SEAT_COLORS } from "@/lib/palette";
import { useSmooth } from "./aim";

// Stones: slide stones down the ice at the target, like curling. Each end both players slide four stones, taking
// turns. Then whoever has the stone nearest the centre scores one point for every stone of theirs nearer than the
// other player's best. Four ends; most points wins. Stones knock each other about, so you can clear the way too.
// The reducer runs the physics, so every client replays the same slide from the same move.

const W = 1000, H = 340, R = 17, LAUNCH: [number, number] = [70, H / 2], HOUSE: [number, number] = [800, H / 2];
const RINGS = [110, 74, 38, 12], HOG = 480, BACK = 940, PER = 4, ENDS = 4;
const SUB = 4, VMAX = 5.6, DECEL = 0.0115;

type Stone = { x: number; y: number; p: number };
type Shot = { angle: number; power: number };
type Last = { who: number; before: Stone[]; shot: Shot; end: number; points: [number, number] | null };
type S = { stones: Stone[]; thrown: number; turn: number; hammer: number; end: number; ends: number[][]; last: Last | null };
type M = { shot: Shot };

const dist = (s: { x: number; y: number }) => Math.hypot(s.x - HOUSE[0], s.y - HOUSE[1]);

/** Slides a stone from the hack and runs everything to rest. With `record`, returns one frame per 1/60 s. */
export function slide(stones: Stone[], who: number, shot: Shot, record = false) {
  const b = stones.map((s) => ({ ...s, vx: 0, vy: 0, out: false }));
  const v = Math.max(0.05, Math.min(1, shot.power)) * VMAX;
  const a = Math.max(-0.4, Math.min(0.4, shot.angle));
  b.push({ x: LAUNCH[0], y: LAUNCH[1], p: who, vx: Math.cos(a) * v, vy: Math.sin(a) * v, out: false });
  const frames: Stone[][] = [];
  for (let step = 0; step < 9000; step++) {
    let moving = false;
    for (const s of b) {
      if (s.out) continue;
      const sp = Math.hypot(s.vx, s.vy);
      if (sp === 0) continue;
      moving = true;
      s.x += s.vx; s.y += s.vy;
      const ns = Math.max(0, sp - DECEL);
      s.vx *= ns / sp; s.vy *= ns / sp;
      if (s.x > BACK + R || s.y < R * 0.5 || s.y > H - R * 0.5) { s.out = true; s.vx = s.vy = 0; }
    }
    for (let i = 0; i < b.length; i++)
      for (let j = i + 1; j < b.length; j++) {
        const p = b[i], q = b[j];
        if (p.out || q.out) continue;
        const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy);
        if (d >= 2 * R || d === 0) continue;
        const nx = dx / d, ny = dy / d, push = (2 * R - d) / 2;
        p.x -= nx * push; p.y -= ny * push; q.x += nx * push; q.y += ny * push;
        const rel = (p.vx - q.vx) * nx + (p.vy - q.vy) * ny;
        if (rel <= 0) continue;
        const k = rel * 0.95; // equal mass, a little energy lost
        p.vx -= k * nx; p.vy -= k * ny; q.vx += k * nx; q.vy += k * ny;
      }
    if (record && step % SUB === 0) frames.push(b.filter((s) => !s.out).map(({ x, y, p }) => ({ x, y, p })));
    if (!moving && step > 0) break;
  }
  // Stones short of the hog line don't count; neither do ones that left the ice.
  const rest = b.filter((s) => !s.out && s.x >= HOG).map(({ x, y, p }) => ({ x, y, p }));
  if (record) frames.push(rest);
  return { rest, frames };
}

/** Points for the end as it stands: [player, points], or null when nobody is in the house. */
export function score(stones: Stone[]): [number, number] | null {
  const inHouse = stones.filter((s) => dist(s) <= RINGS[0] + R).sort((a, b) => dist(a) - dist(b));
  if (!inHouse.length) return null;
  const p = inHouse[0].p, theirs = inHouse.find((s) => s.p !== p);
  return [p, inHouse.filter((s) => s.p === p && (!theirs || dist(s) < dist(theirs))).length];
}

function apply(s: S, m: M): S {
  if (s.end >= ENDS || !m.shot || !Number.isFinite(m.shot.angle) || !Number.isFinite(m.shot.power)) return s;
  const { rest } = slide(s.stones, s.turn, m.shot);
  const thrown = s.thrown + 1;
  if (thrown < PER * 2) return { ...s, stones: rest, thrown, turn: 1 - s.turn, last: { who: s.turn, before: s.stones, shot: m.shot, end: s.end, points: null } };
  // End over: count it. The player who scored throws first next end; the other keeps the last stone (the hammer).
  const pts = score(rest), ends = s.ends.map((r) => [...r]);
  ends[0].push(pts?.[0] === 0 ? pts[1] : 0); ends[1].push(pts?.[0] === 1 ? pts[1] : 0);
  const hammer = pts ? 1 - pts[0] : s.hammer;
  return { stones: [], thrown: 0, end: s.end + 1, ends, hammer, turn: 1 - hammer, last: { who: s.turn, before: s.stones, shot: m.shot, end: s.end, points: pts ?? [s.turn, 0] } };
}

const totalOf = (s: S, p: number) => s.ends[p].reduce((a, b) => a + b, 0);

export const game: TurnGame<S, M> = {
  id: "stones",
  minPlayers: 2,
  maxPlayers: 2,
  version: 1,
  init: () => ({ stones: [], thrown: 0, turn: 0, hammer: 1, end: 0, ends: [[], []], last: null }),
  current: (s) => s.turn,
  apply,
  outcome(s): Outcome {
    if (s.end < ENDS) return null;
    const a = totalOf(s, 0), b = totalOf(s, 1);
    return a === b ? { winner: null, draw: true } : { winner: a > b ? 0 : 1 };
  },
  ai(s) {
    const me = s.turn;
    let best: Shot = { angle: 0, power: 0.75 }, bestV = -Infinity;
    for (let i = -12; i <= 12; i++)
      for (let k = 0; k < 14; k++) {
        const shot = { angle: (i / 12) * 0.12, power: 0.6 + k * 0.022 };
        const { rest } = slide(s.stones, me, shot);
        const pts = score(rest);
        const mine = rest.filter((x) => x.p === me).map(dist).sort((a, b) => a - b)[0] ?? 999;
        const v = (pts ? (pts[0] === me ? pts[1] : -pts[1]) : 0) * 100 - mine * 0.2;
        if (v > bestV) { bestV = v; best = shot; }
      }
    return { shot: { angle: best.angle + (Math.random() - 0.5) * 0.012, power: best.power * (0.98 + Math.random() * 0.04) } };
  },
  aiDelay: (s) => (s.last ? Math.min(5000, slide(s.last.before, s.last.who, s.last.shot, true).frames.length * (1000 / 60)) + 700 : 800),
};

function Stone({ s, color, ghost }: { s: { x: number; y: number }; color: string; ghost?: boolean }) {
  return (
    <g transform={`translate(${s.x} ${s.y})`} opacity={ghost ? 0.5 : 1}>
      <circle cy="3" r={R} fill="black" opacity="0.25" />
      <circle r={R} fill="#9aa3ad" stroke="#5c6670" strokeWidth="2" />
      <circle r={R * 0.66} fill={color} />
      <rect x={-R * 0.45} y={-3} width={R * 0.9} height="6" rx="3" fill="white" opacity="0.85" />
    </g>
  );
}

export function Board({ state, onMove, disabled, names, colors, onAim, peerAim }: BoardProps<S, M>) {
  const svg = useRef<SVGSVGElement>(null);
  const [frame, setFrame] = useState<Stone[] | null>(null);
  const [drag, setDrag] = useState<{ x0: number; y0: number; x: number; y: number } | null>(null);
  const [note, setNote] = useState("");
  const lastKey = JSON.stringify(state.last);
  const seen = useRef(lastKey);
  const colorOf = (p: number) => colors?.[p] ?? SEAT_COLORS[p === 0 ? 0 : 3];
  const nameOf = (p: number) => names?.[p] ?? `Player ${p + 1}`;
  const over = state.end >= ENDS;

  useEffect(() => {
    const l = JSON.parse(lastKey) as Last | null;
    if (!l || lastKey === seen.current) return;
    seen.current = lastKey;
    const { frames } = slide(l.before, l.who, l.shot, true);
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const i = Math.floor((t - t0) / (1000 / 60));
      if (i >= frames.length) {
        setFrame(null);
        if (l.points) setNote(l.points[1] ? `End ${l.end + 1}: ${nameOf(l.points[0])} scores ${l.points[1]}` : `End ${l.end + 1}: nobody scores`);
        return;
      }
      setFrame(frames[i]);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastKey]);

  const busy = disabled || !!frame || over;
  const myAim = useMemo(() => {
    if (!drag) return null;
    const dx = drag.x0 - drag.x, dy = drag.y0 - drag.y, d = Math.hypot(dx, dy);
    return { angle: Math.max(-0.4, Math.min(0.4, Math.atan2(dy, Math.max(1, dx)))), power: Math.min(1, d / 420), d: dx > 0 ? d : 0 };
  }, [drag]);
  // Live view (online rooms): report your aim as you pull back; watchers see the other player's, smoothed.
  useEffect(() => {
    onAim?.(myAim && myAim.d >= 18 ? { dx: Math.cos(myAim.angle), dy: Math.sin(myAim.angle), p: myAim.power } : { dx: 1, dy: 0, p: 0 });
  }, [myAim, onAim]);
  const peer = useSmooth(disabled && peerAim ? (peerAim as { dx: number; dy: number; p: number }) : null);
  const aim = peer ? (peer.p > 0.02 ? { angle: Math.atan2(peer.dy, peer.dx), power: peer.p, d: 99 } : null) : myAim;
  const toBoard = (cx: number, cy: number) => {
    const r = svg.current!.getBoundingClientRect();
    return { x: ((cx - r.left) / r.width) * W, y: ((cy - r.top) / r.height) * H };
  };
  const up = () => {
    const a = myAim;
    setDrag(null);
    if (!a || a.d < 18) return;
    navigator.vibrate?.(10);
    setNote("");
    onMove({ shot: { angle: a.angle, power: a.power } });
  };

  const shown = frame ?? state.stones;
  const left = (p: number) => PER - Math.floor((state.thrown + (p === state.turn ? 0 : 1)) / 2);
  // Where the stone would stop on open ice, as a guide.
  const reach = aim ? Math.min(BACK + 40, LAUNCH[0] + ((aim.power * VMAX) ** 2) / (2 * DECEL)) : 0;

  return (
    <div className="flex flex-col wide-row items-center gap-3 [@container(min-aspect-ratio:8/5)]:gap-5">
      <div className="field-col flex flex-col gap-3 [--ar:2.94]">
      <div className="w-full flex items-center justify-between text-sm gap-3">
        <span className="font-medium whitespace-nowrap">End {Math.min(state.end, ENDS - 1) + 1} <span className="text-faint">of {ENDS}</span></span>
        <span className="text-muted truncate">{note || (busy ? "" : "Drag back from anywhere, let go to slide")}</span>
      </div>
      <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="w-full touch-none select-none rounded-2xl shadow-[0_10px_40px_rgb(0_0_0/0.4)]"
        style={{ cursor: busy ? "default" : drag ? "grabbing" : "crosshair" }}
        onPointerDown={(e) => { if (busy || e.button > 0) return; e.currentTarget.setPointerCapture(e.pointerId); const p = toBoard(e.clientX, e.clientY); setDrag({ x0: p.x, y0: p.y, x: p.x, y: p.y }); }}
        onPointerMove={(e) => { if (drag) { const p = toBoard(e.clientX, e.clientY); setDrag({ ...drag, x: p.x, y: p.y }); } }}
        onPointerUp={up} onPointerCancel={() => setDrag(null)}>
        <defs>
          <linearGradient id="ice" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#e9f1f7" /><stop offset="1" stopColor="#d5e2ec" /></linearGradient>
        </defs>
        <rect width={W} height={H} rx="22" fill="url(#ice)" />
        {RINGS.map((r, i) => <circle key={r} cx={HOUSE[0]} cy={HOUSE[1]} r={r} fill={["#4b6fd6", "#f4f7fa", "#dc5350", "#f4f7fa"][i]} opacity={i % 2 ? 1 : 0.85} />)}
        <path d={`M${HOUSE[0]} 0V${H}M0 ${H / 2}H${W}`} stroke="#9fb3c4" strokeWidth="1.5" opacity="0.6" />
        <path d={`M${HOG} 0V${H}`} stroke="#dc5350" strokeWidth="4" opacity="0.6" />
        <path d={`M${BACK} 0V${H}`} stroke="#4b6fd6" strokeWidth="2" opacity="0.4" />
        <rect x={LAUNCH[0] - 26} y={LAUNCH[1] - 10} width="16" height="20" rx="4" fill="#5c6670" />
        {(peer || !busy) && aim && aim.d >= 18 && (
          <g pointerEvents="none">
            <line x1={LAUNCH[0]} y1={LAUNCH[1]} x2={LAUNCH[0] + Math.cos(aim.angle) * (reach - LAUNCH[0])} y2={LAUNCH[1] + Math.sin(aim.angle) * (reach - LAUNCH[0])}
              stroke="#1f2328" strokeWidth="3" strokeDasharray="2 12" strokeLinecap="round" opacity="0.55" />
            <circle cx={LAUNCH[0] + Math.cos(aim.angle) * (reach - LAUNCH[0])} cy={LAUNCH[1] + Math.sin(aim.angle) * (reach - LAUNCH[0])} r={R} fill="none" stroke={colorOf(state.turn)} strokeWidth="3" strokeDasharray="5 5" />
          </g>
        )}
        {shown.map((s, i) => <Stone key={i} s={s} color={colorOf(s.p)} />)}
        {!busy && !frame && <Stone s={{ x: LAUNCH[0], y: LAUNCH[1] }} color={colorOf(state.turn)} />}
      </svg>
      </div>
      <div className="field-side grid grid-cols-[1fr_auto] gap-x-4 text-sm tabular-nums">
        {[0, 1].map((p) => (
          <div key={p} className={`contents ${p === state.turn && !over ? "text-fg" : "text-muted"}`}>
            <div className="flex items-center gap-2 py-1 min-w-0">
              <span className="w-3 h-3 rounded-full shrink-0" style={{ background: colorOf(p) }} />
              <span className="truncate">{nameOf(p)}</span>
              {!over && <span className="text-faint text-xs whitespace-nowrap">· {left(p)} to throw{state.hammer === p ? " · last stone" : ""}</span>}
            </div>
            <div className="flex items-center gap-3">
              {[...Array(ENDS)].map((_, e) => <span key={e} className="w-5 text-center">{state.ends[p][e] ?? "·"}</span>)}
              <span className="w-8 text-right font-medium">{totalOf(state, p)}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
