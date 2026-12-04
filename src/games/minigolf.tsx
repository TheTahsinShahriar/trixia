"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { BoardProps, Outcome, TurnGame } from "@/lib/types";
import { SEAT_COLORS } from "@/lib/palette";
import { rand } from "@/lib/rng";
import { useSmooth } from "./aim";

// Minigolf: six holes on a shared course, 2 to 4 players. Players take turns putting; whoever is still out keeps
// taking turns until everyone has holed out (or picked up after MAX strokes). Fewest strokes over the round wins.
// The reducer runs the physics itself, so every client replays the same shot from the same move.

type Rect = [number, number, number, number]; // x, y, w, h
type Hole = { par: number; tee: [number, number]; cup: [number, number]; walls: Rect[]; sand?: Rect[]; water?: Rect[]; bumpers?: [number, number, number][] };
const W = 1000, H = 560, BALL = 11, CUP = 17, MAX = 8;

export const HOLES: Hole[] = [
  { par: 2, tee: [120, 280], cup: [880, 280], walls: [[480, 130, 40, 300]] },
  { par: 3, tee: [130, 460], cup: [860, 120], walls: [[0, 0, 600, 300]], sand: [[700, 330, 160, 110]] },
  { par: 2, tee: [100, 280], cup: [900, 280], walls: [], bumpers: [[390, 170, 42], [390, 390, 42], [600, 280, 48], [760, 150, 36], [760, 410, 36]] },
  { par: 3, tee: [120, 280], cup: [880, 280], walls: [], water: [[380, 0, 240, 205], [380, 355, 240, 205]], sand: [[760, 400, 200, 120]] },
  { par: 4, tee: [110, 480], cup: [900, 80], walls: [[250, 0, 40, 410], [500, 150, 40, 410], [750, 0, 40, 410]] },
  { par: 3, tee: [120, 280], cup: [830, 280], walls: [[320, 60, 34, 180], [320, 320, 34, 180]], water: [[580, 0, 420, 165], [580, 395, 420, 165], [940, 165, 60, 230]], sand: [[620, 215, 60, 130]] },
];

type Shot = { angle: number; power: number }; // power 0..1
type Last = { who: number; hole: number; from: [number, number]; shot: Shot; holed: boolean; water: boolean };
type S = { players: number; seed: number; holes: Hole[] | null; hole: number; pos: [number, number][]; strokes: number[][]; done: boolean[]; turn: number; last: Last | null };
type M = { shot: Shot } | { course: number };

const inRect = (x: number, y: number, [rx, ry, rw, rh]: Rect) => x >= rx && x <= rx + rw && y >= ry && y <= ry + rh;
const SUB = 4, TOP = 30; // substeps per frame; top speed per frame

/** Rolls a ball to rest. With `record`, also returns its position once per frame for playback. */
export function roll(hole: Hole, from: [number, number], shot: Shot, record = false) {
  let x = from[0], y = from[1];
  const v = (Math.max(0.05, Math.min(1, shot.power)) * TOP) / SUB;
  let vx = Math.cos(shot.angle) * v, vy = Math.sin(shot.angle) * v;
  const frames: [number, number][] = [];
  const walls: Rect[] = [[-100, -100, W + 200, 100], [-100, H, W + 200, 100], [-100, 0, 100, H], [W, 0, 100, H], ...hole.walls];
  for (let step = 0; step < 6000; step++) {
    x += vx; y += vy;
    for (const r of walls) {
      const nx = Math.max(r[0], Math.min(x, r[0] + r[2])), ny = Math.max(r[1], Math.min(y, r[1] + r[3]));
      const dx = x - nx, dy = y - ny, d = Math.hypot(dx, dy);
      if (d < BALL && d > 0) {
        const ux = dx / d, uy = dy / d, dot = vx * ux + vy * uy;
        x = nx + ux * BALL; y = ny + uy * BALL;
        if (dot < 0) { vx -= 1.75 * dot * ux; vy -= 1.75 * dot * uy; }
      }
    }
    for (const [bx, by, br] of hole.bumpers ?? []) {
      const dx = x - bx, dy = y - by, d = Math.hypot(dx, dy);
      if (d < br + BALL && d > 0) {
        const ux = dx / d, uy = dy / d, dot = vx * ux + vy * uy;
        x = bx + ux * (br + BALL); y = by + uy * (br + BALL);
        if (dot < 0) { vx -= 2.1 * dot * ux; vy -= 2.1 * dot * uy; } // springy: a little livelier than a wall
      }
    }
    if (hole.water?.some((r) => inRect(x, y, r))) {
      if (record) frames.push([x, y]);
      return { end: from, holed: false, water: true, frames };
    }
    const sp = Math.hypot(vx, vy);
    const [cx, cy] = hole.cup, dc = Math.hypot(x - cx, y - cy);
    if (dc < CUP) {
      if (sp * SUB < 9) { if (record) frames.push([cx, cy]); return { end: [cx, cy] as [number, number], holed: true, water: false, frames }; }
      vx += ((cx - x) / CUP) * 0.12; vy += ((cy - y) / CUP) * 0.12; // a fast ball lips round the cup
    }
    const sand = hole.sand?.some((r) => inRect(x, y, r));
    const ns = Math.max(0, sp * (sand ? 0.985 : 0.9975) - 0.0045);
    if (sp > 0) { vx *= ns / sp; vy *= ns / sp; }
    if (record && step % SUB === 0) frames.push([x, y]);
    if (ns < 0.01) break;
  }
  return { end: [x, y] as [number, number], holed: false, water: false, frames };
}

const total = (s: S, p: number) => s.strokes[p].reduce((a, b) => a + b, 0);
const nextOut = (s: S, from: number) => {
  for (let k = 1; k <= s.players; k++) { const p = (from + k) % s.players; if (!s.done[p]) return p; }
  return -1;
};

/** Steps from each 20-unit cell to the cup, around walls and water (for the computer's aim and course checks). */
const fields = new WeakMap<Hole, Int32Array>();
function field(hole: Hole) {
  const got = fields.get(hole);
  if (got) return got;
  const G = 20, cw = W / G, ch = H / G, f = new Int32Array(cw * ch).fill(1e6);
  const blocked = (i: number) => {
    const x = (i % cw) * G + G / 2, y = Math.floor(i / cw) * G + G / 2;
    return hole.walls.some((r) => inRect(x, y, [r[0] - BALL, r[1] - BALL, r[2] + 2 * BALL, r[3] + 2 * BALL])) || !!hole.water?.some((r) => inRect(x, y, r))
      || !!hole.bumpers?.some(([bx, by, br]) => Math.hypot(x - bx, y - by) < br + BALL);
  };
  const start = Math.floor(hole.cup[1] / G) * cw + Math.floor(hole.cup[0] / G);
  f[start] = 0;
  const q = [start];
  for (let k = 0; k < q.length; k++) {
    const i = q[k], cx = i % cw, cy = Math.floor(i / cw);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, ny = cy + dy, j = ny * cw + nx;
      if (nx < 0 || ny < 0 || nx >= cw || ny >= ch || f[j] <= f[i] + 1 || blocked(j)) continue;
      f[j] = f[i] + 1; q.push(j);
    }
  }
  fields.set(hole, f);
  return f;
}
const cellOf = ([x, y]: [number, number]) => Math.min(H / 20 - 1, Math.max(0, Math.floor(y / 20))) * (W / 20) + Math.min(W / 20 - 1, Math.max(0, Math.floor(x / 20)));
const distOf = (hole: Hole, at: [number, number]) => field(hole)[cellOf(at)] * 20 + Math.hypot(at[0] - hole.cup[0], at[1] - hole.cup[1]) * 0.3;

// Course generator. Each hole is built from a seed by a few rules: the tee sits at one end and the cup at the other,
// and the middle gets one to three features (a gate in a wall, a zigzag, a pond, a bridge over water, a block, a
// bumper field, sand) placed in their own stretch of the fairway, sometimes with a guard round the cup. A hole is
// only kept if the cup can be reached from the tee and nothing crowds either; par comes from the shortest route.
export const COURSES = [
  { name: "Classic", blurb: "Six hand-made holes", holes: 6 },
  { name: "Quick nine", blurb: "Nine new holes, built for this round", holes: 9 },
  { name: "Full eighteen", blurb: "Eighteen new holes, a proper round", holes: 18 },
] as const;

export function generate(seed: number, count: number): Hole[] {
  let st = seed;
  const r = () => { const [v, n] = rand(st); st = n; return v; };
  const between = (a: number, b: number) => a + r() * (b - a);
  const holes: Hole[] = [];
  for (let n = 0; n < count; n++) {
    let made: Hole | null = null;
    for (let tries = 0; tries < 30 && !made; tries++) {
      const walls: Rect[] = [], water: Rect[] = [], sand: Rect[] = [], bumpers: [number, number, number][] = [];
      const tee: [number, number] = [between(90, 140), between(110, 450)], cup: [number, number] = [between(840, 900), between(100, 460)];
      const kinds = ["gate", "zigzag", "pond", "bridge", "block", "bumpers", "sand", "gate", "pond"];
      const k = 1 + Math.floor(r() * 3), slot = 520 / k;
      let hazards = 0;
      for (let i = 0; i < k; i++) {
        const x0 = 250 + i * slot, kind = kinds[Math.floor(r() * kinds.length)];
        if (kind === "gate") { const gap = between(130, 190), gy = between(30, H - 30 - gap), x = x0 + between(10, slot - 50); walls.push([x, 0, 34, gy], [x, gy + gap, 34, H - gy - gap]); }
        else if (kind === "zigzag") { const x = x0 + between(0, slot / 3); walls.push([x, 0, 30, H - 170], [x + Math.max(60, slot / 2), 170, 30, H - 170]); }
        else if (kind === "pond") { const w = between(110, Math.min(220, slot)), h = between(140, 280); water.push([x0 + between(0, slot - w), between(0, H - h), w, h]); hazards++; }
        else if (kind === "bridge") { const lane = between(120, 170), ly = between(40, H - 40 - lane), w = between(100, Math.min(200, slot)), x = x0 + between(0, slot - w); water.push([x, 0, w, ly], [x, ly + lane, w, H - ly - lane]); hazards++; }
        else if (kind === "block") { const w = between(60, 150), h = between(120, 260); walls.push([x0 + between(0, slot - w), between(40, H - 40 - h), w, h]); }
        else if (kind === "bumpers") { const c = 2 + Math.floor(r() * 3); for (let b = 0; b < c; b++) bumpers.push([x0 + between(40, slot - 40), between(70, H - 70), between(24, 40)]); }
        else { const w = between(80, 160), h = between(70, 150); sand.push([x0 + between(0, slot - w), between(20, H - 20 - h), w, h]); }
      }
      if (r() < 0.3) { // a guard round the cup, open on one side
        const [cx, cy] = cup, side = Math.floor(r() * 3);
        if (side !== 0) walls.push([cx - 70, cy - 70, 24, 140]);
        if (side !== 1) walls.push([cx - 70, cy - 70, 120, 22]);
        if (side !== 2) walls.push([cx - 70, cy + 48, 120, 22]);
      }
      if (r() < 0.35) sand.push([cup[0] - between(140, 200), cup[1] + (r() < 0.5 ? 30 : -130), between(70, 110), 100]);
      // Mirror some holes so play goes right to left, or flip top to bottom.
      const fx = r() < 0.5, fy = r() < 0.5;
      const mx = (x: number, w = 0) => (fx ? W - x - w : x), my = (y: number, h = 0) => (fy ? H - y - h : y);
      const mr = (q: Rect): Rect => [mx(q[0], q[2]), my(q[1], q[3]), q[2], q[3]];
      const hole: Hole = {
        par: 2, tee: [mx(tee[0]), my(tee[1])], cup: [mx(cup[0]), my(cup[1])],
        walls: walls.map(mr), water: water.map(mr), sand: sand.map(mr), bumpers: bumpers.map(([x, y, b]) => [mx(x), my(y), b]),
      };
      const clear = (p: [number, number]) => !hole.walls.some((q) => inRect(p[0], p[1], [q[0] - 40, q[1] - 40, q[2] + 80, q[3] + 80]))
        && !hole.water!.some((q) => inRect(p[0], p[1], [q[0] - 30, q[1] - 30, q[2] + 60, q[3] + 60]))
        && !hole.bumpers!.some(([x, y, b]) => Math.hypot(p[0] - x, p[1] - y) < b + 40);
      if (!clear(hole.tee) || !clear(hole.cup)) continue;
      const steps = field(hole)[cellOf(hole.tee)];
      if (steps >= 1e6) continue; // no way through
      hole.par = Math.max(2, Math.min(5, 1 + Math.ceil((steps * 20) / 560) + (hazards > 1 ? 1 : 0)));
      made = hole;
    }
    holes.push(made ?? { par: 2, tee: [120, 280], cup: [880, 280], walls: [[480, 130, 40, 300]] });
  }
  return holes;
}
const holesOf = (s: S) => s.holes ?? HOLES;

function apply(s: S, m: M): S {
  if ("course" in m) {
    if (s.holes) return s;
    const c = Math.max(0, Math.min(COURSES.length - 1, Math.floor(m.course)));
    const holes = c === 0 ? HOLES : generate(s.seed, COURSES[c].holes);
    return { ...s, holes, pos: s.pos.map(() => [...holes[0].tee] as [number, number]), strokes: s.strokes.map(() => holes.map(() => 0)) };
  }
  if (!s.holes) return s;
  const HOLES_ = holesOf(s);
  if (s.hole >= HOLES_.length || !m.shot || !Number.isFinite(m.shot.angle) || !Number.isFinite(m.shot.power)) return s;
  const hole = HOLES_[s.hole], who = s.turn, from = s.pos[who];
  const r = roll(hole, from, m.shot);
  const strokes = s.strokes.map((row) => [...row]);
  strokes[who][s.hole] += r.water ? 2 : 1;
  const done = [...s.done], pos = s.pos.map((p) => [...p] as [number, number]);
  pos[who] = r.end;
  if (r.holed) done[who] = true;
  if (!r.holed && strokes[who][s.hole] >= MAX) { strokes[who][s.hole] = MAX; done[who] = true; } // pick up
  const last: Last = { who, hole: s.hole, from, shot: m.shot, holed: r.holed, water: r.water };
  const next = nextOut({ ...s, done }, who);
  if (next >= 0) return { ...s, strokes, done, pos, turn: next, last };
  const h = s.hole + 1;
  const tee = HOLES_[h]?.tee ?? hole.tee;
  return { ...s, hole: h, strokes, done: done.map(() => false), pos: pos.map(() => [...tee] as [number, number]), turn: h % s.players, last };
}

export const game: TurnGame<S, M> = {
  id: "mini-golf",
  minPlayers: 2,
  maxPlayers: 4,
  version: 2,
  init: (players, seed) => ({
    players, seed, holes: null, hole: 0, turn: 0, last: null,
    pos: [...Array(players)].map(() => [...HOLES[0].tee] as [number, number]),
    strokes: [...Array(players)].map(() => HOLES.map(() => 0)),
    done: [...Array(players)].map(() => false),
  }),
  current: (s) => s.turn,
  apply,
  outcome(s): Outcome {
    if (!s.holes || s.hole < s.holes.length) return null;
    const t = [...Array(s.players)].map((_, p) => total(s, p)), best = Math.min(...t);
    const top = t.filter((v) => v === best).length;
    return top > 1 ? { winner: null, draw: true } : { winner: t.indexOf(best) };
  },
  ai(s) {
    if (!s.holes) return { course: 1 };
    const hole = s.holes[s.hole], from = s.pos[s.turn];
    let best: Shot = { angle: Math.atan2(hole.cup[1] - from[1], hole.cup[0] - from[0]), power: 0.5 }, score = Infinity;
    for (let a = 0; a < 96; a++)
      for (const power of [0.18, 0.28, 0.38, 0.5, 0.62, 0.75, 0.9]) {
        const shot = { angle: (a / 96) * Math.PI * 2, power };
        const r = roll(hole, from, shot);
        const v = r.holed ? -1000 : r.water ? 1e7 : distOf(hole, r.end);
        if (v < score) { score = v; best = shot; }
      }
    // A human hand: a little wobble in aim and strength.
    return { shot: { angle: best.angle + (Math.random() - 0.5) * 0.09, power: best.power * (0.9 + Math.random() * 0.2) } };
  },
  aiDelay: (s) => (s.last ? Math.min(4500, roll(holesOf(s)[s.last.hole], s.last.from, s.last.shot, true).frames.length * (1000 / 60)) + 600 : 700),
};

const rect = (r: Rect, k: number, fill: string, extra = {}) => <rect key={k} x={r[0]} y={r[1]} width={r[2]} height={r[3]} rx="10" fill={fill} {...extra} />;

function Course({ hole }: { hole: Hole }) {
  return (
    <>
      <rect width={W} height={H} rx="22" fill="#2f8a57" />
      <rect width={W} height={H} rx="22" fill="url(#mg-stripes)" opacity="0.5" />
      {hole.water?.map((r, k) => rect(r, k, "#2f6fa8", { stroke: "#5fa3d9", strokeWidth: 3 }))}
      {hole.sand?.map((r, k) => rect(r, k, "#d9c28a", { stroke: "#b99d5e", strokeWidth: 2 }))}
      {hole.walls.map((r, k) => rect(r, k, "#6b4a2f", { stroke: "#8c6a48", strokeWidth: 3 }))}
      {hole.bumpers?.map(([x, y, r], k) => (
        <g key={k}><circle cx={x} cy={y} r={r} fill="#e5484d" stroke="#ffb3b5" strokeWidth="4" /><circle cx={x - r * 0.3} cy={y - r * 0.3} r={r * 0.25} fill="white" opacity="0.35" /></g>
      ))}
      <circle cx={hole.tee[0]} cy={hole.tee[1]} r="22" fill="none" stroke="white" strokeOpacity="0.35" strokeWidth="3" strokeDasharray="6 6" />
      <circle cx={hole.cup[0]} cy={hole.cup[1]} r={CUP} fill="#0d1a12" stroke="#1b3626" strokeWidth="3" />
      <g transform={`translate(${hole.cup[0]} ${hole.cup[1]})`} pointerEvents="none">
        <path d="M0 0V-70" stroke="#f4f5f7" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M2-70L36-60L2-50Z" fill="#ffb224" className="anim-flag" />
      </g>
    </>
  );
}

function Ball({ at, color, ghost }: { at: [number, number]; color: string; ghost?: boolean }) {
  return (
    <g transform={`translate(${at[0]} ${at[1]})`} opacity={ghost ? 0.55 : 1}>
      <ellipse cy="5" rx={BALL} ry={BALL * 0.55} fill="black" opacity="0.3" />
      <circle r={BALL} fill="#f8f9fa" stroke={color} strokeWidth="4.5" />
    </g>
  );
}

export function Board({ state, onMove, disabled, names, colors, onAim, peerAim }: BoardProps<S, M>) {
  const svg = useRef<SVGSVGElement>(null);
  const [anim, setAnim] = useState<{ hole: number; who: number; at: [number, number] } | null>(null);
  const [drag, setDrag] = useState<{ x0: number; y0: number; x: number; y: number } | null>(null);
  const [note, setNote] = useState("");
  // Replays key on the shot itself (as text), so a fresh but identical state from a room poll never restarts one.
  const lastKey = JSON.stringify(state.last);
  const seen = useRef(lastKey);
  const colorOf = (p: number) => colors?.[p] ?? SEAT_COLORS[p % 4];
  const nameOf = (p: number) => names?.[p] ?? `Player ${p + 1}`;
  const HOLES_ = holesOf(state);
  // A taste of what a generated course looks like (the real one is built from the match seed when picked).
  const preview = useMemo(() => [generate(state.seed + 7, 1)[0], generate(state.seed + 13, 1)[0]], [state.seed]);
  const over = !!state.holes && state.hole >= HOLES_.length;

  // Play back each new shot.
  useEffect(() => {
    const l = JSON.parse(lastKey) as Last | null;
    if (!l || lastKey === seen.current) return;
    seen.current = lastKey;
    const { frames } = roll(HOLES_[l.hole], l.from, l.shot, true);
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const i = Math.floor((t - t0) / (1000 / 60));
      if (i >= frames.length) {
        setAnim(null);
        setNote(l.holed ? `${nameOf(l.who)}: in the hole!` : l.water ? `${nameOf(l.who)}: splash, +1 stroke` : "");
        if (l.holed) navigator.vibrate?.([20, 40, 20]);
        return;
      }
      setAnim({ hole: l.hole, who: l.who, at: frames[i] });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastKey]);

  const holeIdx = anim ? anim.hole : Math.min(state.hole, HOLES_.length - 1);
  const hole = HOLES_[holeIdx];
  const busy = disabled || !!anim || over;
  const me = state.pos[state.turn];

  const toBoard = (cx: number, cy: number) => {
    const r = svg.current!.getBoundingClientRect();
    return { x: ((cx - r.left) / r.width) * W, y: ((cy - r.top) / r.height) * H, scale: W / r.width };
  };
  const myAim = useMemo(() => {
    if (!drag) return null;
    const dx = drag.x0 - drag.x, dy = drag.y0 - drag.y, d = Math.hypot(dx, dy);
    return { angle: Math.atan2(dy, dx), power: Math.min(1, d / 380), d };
  }, [drag]);
  // Live view (online rooms): report your aim as you pull back; watchers see the other player's, smoothed.
  useEffect(() => {
    onAim?.(myAim && myAim.d >= 18 ? { dx: Math.cos(myAim.angle), dy: Math.sin(myAim.angle), p: myAim.power } : { dx: 1, dy: 0, p: 0 });
  }, [myAim, onAim]);
  const peer = useSmooth(disabled && peerAim ? (peerAim as { dx: number; dy: number; p: number }) : null);
  const aim = peer ? (peer.p > 0.02 ? { angle: Math.atan2(peer.dy, peer.dx), power: peer.p, d: 99 } : null) : myAim;

  const down = (e: React.PointerEvent) => {
    if (busy || e.button > 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = toBoard(e.clientX, e.clientY);
    setNote("");
    setDrag({ x0: p.x, y0: p.y, x: p.x, y: p.y });
  };
  const move = (e: React.PointerEvent) => { if (drag) { const p = toBoard(e.clientX, e.clientY); setDrag({ ...drag, x: p.x, y: p.y }); } };
  const up = () => {
    const a = myAim;
    setDrag(null);
    if (!a || a.d < 18) return; // a tap, or let go where you started: cancel
    navigator.vibrate?.(10);
    onMove({ shot: { angle: a.angle, power: a.power } });
  };

  if (!state.holes) {
    const canPick = !disabled;
    return (
      <div className="flex flex-col items-center gap-5 w-[min(100cqw,860px)]">
        <div className="text-center"><div className="text-lg font-semibold tracking-tight">Pick a course</div>
          <div className="text-sm text-muted">{canPick ? "New courses are built fresh every round" : `Waiting for ${nameOf(state.turn)} to pick`}</div></div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 w-full">
          {COURSES.map((c, i) => (
            <button key={c.name} disabled={!canPick} onClick={() => onMove({ course: i })}
              className="group text-left rounded-xl border border-line p-3 flex sm:flex-col gap-3 items-center sm:items-stretch transition enabled:hover:border-line-strong enabled:hover:bg-white/[0.03] enabled:active:scale-[.98] disabled:opacity-50">
              <svg viewBox={`0 0 ${W} ${H}`} className="w-28 sm:w-full shrink-0 rounded-lg transition-transform group-enabled:group-hover:-translate-y-0.5">
                <Course hole={i === 0 ? HOLES[0] : preview[i - 1]} />
              </svg>
              <div><div className="font-medium">{c.name}</div><div className="text-sm text-muted">{c.blurb}</div></div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  const balls = [...Array(state.players)].map((_, p) => p).filter((p) => (anim ? p !== anim.who && anim.hole === state.hole : !state.done[p] || false));

  return (
    <div className="flex flex-col wide-row items-center gap-3 [@container(min-aspect-ratio:8/5)]:gap-5">
      <div className="field-col flex flex-col gap-3 [--ar:1.79]">
      <div className="w-full flex items-center justify-between text-sm">
        <span className="font-medium">Hole {holeIdx + 1} <span className="text-faint">of {HOLES_.length} · par {hole.par}</span></span>
        <span className="text-muted h-5">{note || (over ? "" : busy ? "" : "Drag back from anywhere, let go to putt")}</span>
      </div>
      <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="w-full touch-none select-none rounded-2xl shadow-[0_10px_40px_rgb(0_0_0/0.4)]"
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => setDrag(null)} style={{ cursor: busy ? "default" : drag ? "grabbing" : "crosshair" }}>
        <defs>
          <pattern id="mg-stripes" width="80" height="80" patternUnits="userSpaceOnUse" patternTransform="rotate(30)">
            <rect width="40" height="80" fill="#38995f" />
          </pattern>
        </defs>
        <Course hole={hole} />
        {balls.map((p) => <Ball key={p} at={state.pos[p]} color={colorOf(p)} ghost={p !== state.turn} />)}
        {anim && <Ball at={anim.at} color={colorOf(anim.who)} />}
        {(peer || !busy) && aim && aim.d >= 18 && (
          <g pointerEvents="none">
            <line x1={me[0]} y1={me[1]} x2={me[0] + Math.cos(aim.angle) * (60 + aim.power * 260)} y2={me[1] + Math.sin(aim.angle) * (60 + aim.power * 260)}
              stroke="white" strokeWidth="5" strokeDasharray="2 14" strokeLinecap="round" opacity="0.9" />
            <circle cx={me[0]} cy={me[1]} r={BALL + 8 + aim.power * 16} fill="none" stroke={aim.power > 0.8 ? "#e5484d" : aim.power > 0.5 ? "#ffb224" : "white"} strokeWidth="3" opacity="0.8" />
          </g>
        )}
        {!busy && !aim && <circle cx={me[0]} cy={me[1]} r={BALL + 8} fill="none" stroke="white" strokeWidth="2.5" opacity="0.7"><animate attributeName="r" values={`${BALL + 6};${BALL + 14};${BALL + 6}`} dur="1.4s" repeatCount="indefinite" /></circle>}
      </svg>
      </div>
      <div className="field-side overflow-x-auto">
        <table className="w-full text-sm tabular-nums">
          <thead>
            <tr className="text-faint text-xs">
              <th className="text-left font-normal py-1">Hole</th>
              {HOLES_.map((h, i) => <th key={i} className={`font-normal w-6 ${i === state.hole ? "text-fg" : ""}`}>{i + 1}</th>)}
              <th className="font-normal w-12 text-right">Total</th>
            </tr>
          </thead>
          <tbody>
            {[...Array(state.players)].map((_, p) => (
              <tr key={p} className={`border-t border-line ${p === state.turn && !over ? "text-fg" : "text-muted"}`}>
                <td className="py-1.5 pr-2"><span className="inline-flex items-center gap-2 max-w-28 truncate"><span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: colorOf(p) }} />{nameOf(p)}</span></td>
                {HOLES_.map((h, i) => {
                  const v = state.strokes[p][i], played = i < state.hole || (i === state.hole && state.done[p]);
                  return <td key={i} className={`text-center ${played && v < h.par ? "text-emerald-400" : played && v > h.par ? "text-amber-300/80" : ""}`}>{i < state.hole || v ? v : "·"}</td>;
                })}
                <td className="text-right font-medium">{total(state, p)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
