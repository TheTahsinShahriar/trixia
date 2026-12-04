"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { BoardProps, Outcome, TurnGame } from "@/lib/types";
import { SEAT_COLORS } from "@/lib/palette";
import { Icon } from "@/components/Icon";
import { useSmooth } from "./aim";

// Bowling: ten frames, ten pins, standard scoring (strikes and spares carry the next balls; three balls in the
// tenth for a strike or spare). 1 to 4 bowlers take whole frames in turn. Lane units: 1000 long, 160 wide, ball
// rolling towards +x. The reducer runs the physics itself, so every client knocks down the same pins.

const L = 1000, LW = 160, BALL = 11, PIN = 7, START = 70, SUB = 4, FRAMES = 10;
export const PINS: [number, number][] = [];
for (let row = 0; row < 4; row++) for (let j = 0; j <= row; j++) PINS.push([820 + row * 28, LW / 2 + (j - row / 2) * 32]);

type Shot = { y: number; angle: number; power: number; spin: number };
type Last = { who: number; standing: boolean[]; shot: Shot; knocked: number; frame: number };
type S = { players: number; frame: number; turn: number; ball: number; cur: number[]; standing: boolean[]; rolls: number[][]; last: Last | null };
type M = { shot: Shot };

type Body = { x: number; y: number; vx: number; vy: number; m: number; r: number; down: boolean; x0: number; y0: number };
export type Frame = { ball: [number, number] | null; pins: { x: number; y: number; down: boolean }[] };

/** Rolls the ball and settles the pins. Returns which pins went down and, with `record`, one frame per 1/60 s. */
export function bowl(standing: boolean[], shot: Shot, record = false) {
  const y0 = Math.max(BALL + 6, Math.min(LW - BALL - 6, shot.y));
  const a = Math.max(-0.12, Math.min(0.12, shot.angle)), v = (7 + Math.max(0.2, Math.min(1, shot.power)) * 9) / SUB;
  const ball: Body = { x: START, y: y0, vx: Math.cos(a) * v, vy: Math.sin(a) * v, m: 6, r: BALL, down: false, x0: 0, y0: 0 };
  const pins: (Body | null)[] = PINS.map(([x, y], i) => (standing[i] ? { x, y, vx: 0, vy: 0, m: 1, r: PIN, down: false, x0: x, y0: y } : null));
  const live = pins.filter((p): p is Body => !!p);
  let gutter = false, ballGone = false;
  const frames: Frame[] = [];
  const snap = () => frames.push({ ball: ballGone ? null : [ball.x, ball.y], pins: pins.map((p, i) => (p ? { x: p.x, y: p.y, down: p.down } : { x: PINS[i][0], y: PINS[i][1], down: true })) });
  for (let step = 0; step < 5000; step++) {
    if (!ballGone) {
      ball.x += ball.vx; ball.y += ball.vy;
      if (!gutter && ball.x > 380) ball.vy += shot.spin * 0.0016; // the hook bites in the back half of the lane
      if (!gutter && (ball.y < BALL - 2 || ball.y > LW - BALL + 2)) { gutter = true; ball.vy = 0; ball.y = ball.y < LW / 2 ? -BALL : LW + BALL; }
      if (ball.x > L + 30) ballGone = true;
    }
    let moving = !ballGone;
    for (const p of live) {
      const sp = Math.hypot(p.vx, p.vy);
      if (sp > 0) {
        moving = true;
        p.x += p.vx; p.y += p.vy;
        const ns = Math.max(0, sp * 0.992 - 0.004);
        p.vx *= ns / sp; p.vy *= ns / sp;
      }
      if (!p.down && (sp > 0.3 || Math.hypot(p.x - p.x0, p.y - p.y0) > 5 || p.y < 0 || p.y > LW)) p.down = true;
    }
    const bodies = gutter || ballGone ? live : [ball, ...live];
    for (let i = 0; i < bodies.length; i++)
      for (let j = i + 1; j < bodies.length; j++) {
        const p = bodies[i], q = bodies[j];
        const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy), min = p.r + q.r;
        if (d >= min || d === 0) continue;
        const nx = dx / d, ny = dy / d, over = min - d, tm = p.m + q.m;
        p.x -= nx * over * (q.m / tm); p.y -= ny * over * (q.m / tm); q.x += nx * over * (p.m / tm); q.y += ny * over * (p.m / tm);
        const rel = (p.vx - q.vx) * nx + (p.vy - q.vy) * ny;
        if (rel <= 0) continue;
        const jmp = (1.85 * rel) / (1 / p.m + 1 / q.m);
        p.vx -= (jmp / p.m) * nx; p.vy -= (jmp / p.m) * ny; q.vx += (jmp / q.m) * nx; q.vy += (jmp / q.m) * ny;
      }
    if (record && step % SUB === 0) snap();
    if (!moving) break;
  }
  if (record) snap();
  const after = standing.map((up, i) => up && !pins[i]!.down);
  return { after, knocked: standing.filter(Boolean).length - after.filter(Boolean).length, frames, gutter };
}

/** Running totals per frame for one bowler's rolls (null while a frame is still waiting on bonus balls). */
export function frameScores(rolls: number[]): (number | null)[] {
  const out: (number | null)[] = [];
  let i = 0, total = 0;
  for (let f = 0; f < FRAMES && i < rolls.length; f++) {
    const a = rolls[i], b = rolls[i + 1], c = rolls[i + 2];
    if (a === 10) { if (b === undefined || c === undefined) { out.push(null); break; } total += 10 + b + c; i += 1; }
    else if (b === undefined) { out.push(null); break; }
    else if (a + b === 10) { if (c === undefined) { out.push(null); break; } total += 10 + c; i += 2; }
    else { total += a + b; i += 2; }
    out.push(total);
  }
  return out;
}
const totalOf = (rolls: number[]) => frameScores(rolls).filter((x): x is number => x !== null).slice(-1)[0] ?? 0;
/** Marks as they'd be written on a score sheet, frame by frame: X, /, - or a number. */
function marks(rolls: number[]): string[][] {
  const out: string[][] = [];
  let i = 0;
  for (let f = 0; f < FRAMES && i < rolls.length; f++) {
    if (f < 9) {
      if (rolls[i] === 10) { out.push(["", "X"]); i++; continue; }
      const a = rolls[i], b = rolls[i + 1];
      out.push([a ? `${a}` : "-", b === undefined ? "" : a + b === 10 ? "/" : b ? `${b}` : "-"]); i += 2;
    } else {
      const r = rolls.slice(i), m: string[] = [];
      r.forEach((v, k) => {
        const prev = r[k - 1];
        m.push(v === 10 && (k === 0 || prev === 10 || (k === 2 && r[0] + r[1] === 10)) ? "X" : k > 0 && prev !== 10 && !(k === 2 && r[0] + r[1] === 10) && prev + v === 10 ? "/" : v ? `${v}` : "-");
      });
      out.push(m); i = rolls.length;
    }
  }
  return out;
}

const ALL = () => PINS.map(() => true);

function apply(s: S, m: M): S {
  if (s.frame >= FRAMES || !m.shot || ![m.shot.y, m.shot.angle, m.shot.power, m.shot.spin].every(Number.isFinite)) return s;
  const { after, knocked } = bowl(s.standing, m.shot);
  const rolls = s.rolls.map((r) => [...r]);
  rolls[s.turn].push(knocked);
  const cur = [...s.cur, knocked], clear = after.every((x) => !x);
  const last: Last = { who: s.turn, standing: s.standing, shot: m.shot, knocked, frame: s.frame };
  let done = false, standing = after;
  if (s.frame < FRAMES - 1) done = clear || cur.length === 2;
  else if (cur.length === 1) { if (clear) standing = ALL(); }
  else if (cur.length === 2) { if (cur[0] === 10 || cur[0] + cur[1] === 10) { if (clear) standing = ALL(); } else done = true; }
  else done = true;
  if (!done) return { ...s, rolls, cur, standing, ball: cur.length, last };
  const turn = (s.turn + 1) % s.players;
  return { ...s, rolls, cur: [], standing: ALL(), ball: 0, turn, frame: turn === 0 ? s.frame + 1 : s.frame, last };
}

export const game: TurnGame<S, M> = {
  id: "bowling",
  minPlayers: 2,
  maxPlayers: 4,
  version: 1,
  init: (players) => ({ players, frame: 0, turn: 0, ball: 0, cur: [], standing: ALL(), rolls: [...Array(players)].map(() => []), last: null }),
  current: (s) => s.turn,
  apply,
  outcome(s): Outcome {
    if (s.frame < FRAMES) return null;
    const t = s.rolls.map(totalOf), best = Math.max(...t);
    return t.filter((v) => v === best).length > 1 ? { winner: null, draw: true } : { winner: t.indexOf(best) };
  },
  ai(s) {
    let best: Shot = { y: LW / 2, angle: 0, power: 0.9, spin: 0 }, most = -1;
    for (let y = 35; y <= 125; y += 15)
      for (let a = -0.05; a <= 0.0501; a += 0.025)
        for (const spin of [-1, 0, 1]) {
          const shot = { y, angle: a, power: 0.9, spin };
          const k = bowl(s.standing, shot).knocked;
          if (k > most) { most = k; best = shot; }
        }
    // A club bowler's hand: usually near the line, not always on it.
    return { shot: { ...best, angle: best.angle + (Math.random() - 0.5) * 0.03, y: best.y + (Math.random() - 0.5) * 18, power: 0.8 + Math.random() * 0.2 } };
  },
  aiDelay: (s) => (s.last ? Math.min(4000, bowl(s.last.standing, s.last.shot, true).frames.length * (1000 / 60)) + 800 : 800),
};

function Pin({ x, y, down }: { x: number; y: number; down?: boolean }) {
  return (
    <g transform={`translate(${x} ${y})`} opacity={down ? 0.35 : 1}>
      <circle cy="1.5" r={PIN} fill="black" opacity="0.25" />
      <circle r={PIN} fill="#f7f7f5" stroke="#c9c9c4" strokeWidth="1" />
      <circle r={PIN * 0.55} fill="none" stroke="#e5484d" strokeWidth="1.6" />
    </g>
  );
}

export function Board({ state, onMove, disabled, names, colors, onAim, peerAim }: BoardProps<S, M>) {
  const svg = useRef<SVGSVGElement>(null);
  const [anim, setAnim] = useState<Frame | null>(null);
  const [y, setY] = useState(LW / 2);
  const [spin, setSpin] = useState(0);
  const [drag, setDrag] = useState<{ x0: number; y0: number; x: number; y: number } | null>(null);
  const [note, setNote] = useState("");
  const [vertical, setVertical] = useState(false);
  const lastKey = JSON.stringify(state.last);
  const seen = useRef(lastKey);
  const colorOf = (p: number) => colors?.[p] ?? SEAT_COLORS[p % 4];
  const nameOf = (p: number) => names?.[p] ?? `Player ${p + 1}`;
  const over = state.frame >= FRAMES;
  const busy = disabled || !!anim || over;

  // Upright lane on a tall screen, sideways on a wide one.
  useEffect(() => {
    const mq = window.matchMedia("(orientation: portrait)");
    const set = () => setVertical(mq.matches);
    set(); mq.addEventListener("change", set);
    return () => mq.removeEventListener("change", set);
  }, []);

  useEffect(() => {
    const l = JSON.parse(lastKey) as Last | null;
    if (!l || lastKey === seen.current) return;
    seen.current = lastKey;
    const { frames, gutter } = bowl(l.standing, l.shot, true);
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const i = Math.floor((t - t0) / (1000 / 60));
      if (i >= frames.length) {
        setAnim(null);
        const left = l.standing.filter(Boolean).length;
        setNote(l.knocked === 10 && left === 10 ? "Strike!" : l.knocked === left && left < 10 ? "Spare!" : gutter && !l.knocked ? "Gutter ball" : `${l.knocked} pin${l.knocked === 1 ? "" : "s"}`);
        if (l.knocked === 10) navigator.vibrate?.([30, 40, 30]);
        return;
      }
      setAnim(frames[i]);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [lastKey]);

  // Client pixels to lane units, whichever way the lane is drawn.
  const toLane = (cx: number, cy: number) => {
    const r = svg.current!.getBoundingClientRect();
    return vertical
      ? { x: L - ((cy - r.top) / r.height) * L, y: ((cx - r.left) / r.width) * LW, px: r.height / L }
      : { x: ((cx - r.left) / r.width) * L, y: ((cy - r.top) / r.height) * LW, px: r.width / L };
  };
  const myAim = useMemo(() => {
    if (!drag) return null;
    const dx = drag.x0 - drag.x, dy = drag.y0 - drag.y;
    if (dx <= 0) return { angle: 0, power: 0, ok: false };
    return { angle: Math.max(-0.12, Math.min(0.12, Math.atan2(dy, dx))), power: Math.min(1, Math.hypot(dx, dy) / 260), ok: Math.hypot(dx, dy) > 14 };
  }, [drag]);
  // Live view (online rooms): report where you stand, your hook and your pull; watchers see the other bowler's.
  useEffect(() => {
    onAim?.({ y, s: spin, ...(myAim?.ok ? { dx: Math.cos(myAim.angle), dy: Math.sin(myAim.angle), p: myAim.power } : { dx: 1, dy: 0, p: 0 }) });
  }, [myAim, y, spin, onAim]);
  const peer = useSmooth(disabled && peerAim ? (peerAim as { y: number; s: number; dx: number; dy: number; p: number }) : null);
  const aim = peer ? { angle: Math.atan2(peer.dy, peer.dx), power: peer.p, ok: peer.p > 0.02 } : myAim;
  const aimY = peer ? peer.y : y;

  const down = (e: React.PointerEvent) => {
    if (busy || e.button > 0) return;
    const p = toLane(e.clientX, e.clientY);
    if (Math.hypot(p.x - START, p.y - y) > Math.max(34, 30 / p.px)) return; // drag starts on the ball
    e.currentTarget.setPointerCapture(e.pointerId);
    setNote("");
    setDrag({ x0: p.x, y0: p.y, x: p.x, y: p.y });
  };
  const move = (e: React.PointerEvent) => { if (drag) { const p = toLane(e.clientX, e.clientY); setDrag({ ...drag, x: p.x, y: p.y }); } };
  const up = () => {
    const a = myAim;
    setDrag(null);
    if (!a?.ok) return;
    navigator.vibrate?.(12);
    onMove({ shot: { y, angle: a.angle, power: a.power, spin } });
  };

  const pins = anim?.pins ?? PINS.map(([x, py], i) => ({ x, y: py, down: !state.standing[i] })).filter((p) => !p.down);
  const ballAt = anim ? anim.ball : peer ? ([START, peer.y] as [number, number]) : busy ? null : ([START, y] as [number, number]);

  return (
    <div className={`flex ${vertical ? "flex-row items-stretch" : "flex-col"} items-center gap-4 ${vertical ? "h-[min(100cqh,900px)]" : "w-[min(100cqw,1000px)] [@container(min-aspect-ratio:4/3)_and_(max-height:620px)]:w-[min(calc(100cqw-190px),1000px)]"}`}>
      <svg ref={svg} viewBox={vertical ? `0 0 ${LW + 40} ${L}` : `0 0 ${L} ${LW + 40}`}
        className={`touch-none select-none rounded-xl ${vertical ? "h-full w-auto max-w-[45cqw]" : "w-full"}`}
        style={{ cursor: busy ? "default" : drag ? "grabbing" : "default" }}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => setDrag(null)}>
        <g transform={vertical ? `matrix(0 -1 1 0 20 ${L})` : "translate(0 20)"}>
          <rect x="0" y="-20" width={L} height={LW + 40} fill="#2a2d31" />
          <rect x="0" y="-14" width={L} height="10" rx="5" fill="#1b1d20" />
          <rect x="0" y={LW + 4} width={L} height="10" rx="5" fill="#1b1d20" />
          <rect width={L} height={LW} fill="#c99a5b" />
          {[...Array(16)].map((_, i) => <path key={i} d={`M0 ${(i + 1) * 10}H${L}`} stroke="#b4874c" strokeWidth="0.8" opacity="0.6" />)}
          <path d={`M${START + 40} 0V${LW}`} stroke="#7a4b20" strokeWidth="2" opacity="0.7" />
          {[0, 1, 2, 3, 4, 5, 6].map((i) => <path key={i} d={`M${330 + Math.abs(i - 3) * 22} ${20 + i * 20}l12 -4l-12 -4z`} fill="#7a4b20" opacity="0.7" />)}
          <rect x="800" y="0" width={L - 800} height={LW} fill="#d8b07a" opacity="0.5" />
          {pins.map((p, i) => <Pin key={i} x={p.x} y={p.y} down={p.down} />)}
          {(peer || !busy) && aim?.ok && (
            <g pointerEvents="none">
              <path d={`M${START} ${aimY}L${START + Math.cos(aim.angle) * (120 + aim.power * 420)} ${aimY + Math.sin(aim.angle) * (120 + aim.power * 420)}`} stroke="white" strokeWidth="2.5" strokeDasharray="2 9" strokeLinecap="round" opacity="0.85" />
              <path d={`M${START} ${aimY}L${START - Math.cos(aim.angle) * (14 + aim.power * 40)} ${aimY - Math.sin(aim.angle) * (14 + aim.power * 40)}`} stroke={colorOf(state.turn)} strokeWidth="9" strokeLinecap="round" opacity="0.5" />
            </g>
          )}
          {ballAt && (
            <g transform={`translate(${ballAt[0]} ${ballAt[1]})`}>
              <circle cy="2" r={BALL} fill="black" opacity="0.3" />
              <circle r={BALL} fill={colorOf(anim ? (state.last?.who ?? state.turn) : state.turn)} />
              <circle cx="-3" cy="-3" r="1.6" fill="black" opacity="0.5" /><circle cx="2" cy="-4" r="1.6" fill="black" opacity="0.5" /><circle cx="-1" cy="2" r="1.8" fill="black" opacity="0.5" />
            </g>
          )}
          {!busy && !drag && ballAt && <circle cx={START} cy={y} r={BALL + 6} fill="none" stroke="white" strokeWidth="1.5" opacity="0.7"><animate attributeName="r" values={`${BALL + 4};${BALL + 10};${BALL + 4}`} dur="1.4s" repeatCount="indefinite" /></circle>}
        </g>
      </svg>

      <div className={`flex flex-col gap-3 text-sm ${vertical ? "w-[min(52cqw,260px)] justify-center" : "w-full"}`}>
        <div className="flex items-center justify-between gap-3">
          <span className="font-medium">Frame {Math.min(state.frame + 1, FRAMES)} <span className="text-faint">of {FRAMES}</span></span>
          <span key={note} className={`${note ? "anim-land text-fg font-medium" : "text-muted"}`}>{note || (over ? "" : `Ball ${state.ball + 1}`)}</span>
        </div>
        <div className={`flex ${vertical ? "flex-col" : "flex-row flex-wrap"} gap-3 items-stretch`}>
          <label className="flex items-center gap-2 flex-1 min-w-40">
            <Icon name="swap_horiz" size={18} className="text-faint" />
            <input type="range" min={BALL + 8} max={LW - BALL - 8} value={y} disabled={busy} aria-label="Where to start"
              onChange={(e) => setY(Number(e.target.value))}
              className="flex-1 h-10 accent-[#3e63dd] disabled:opacity-40 touch-pan-y" />
          </label>
          <div className="flex rounded-lg border border-line overflow-hidden h-10 shrink-0" role="radiogroup" aria-label="Hook">
            {[[-1, "Hook left"], [0, "Straight"], [1, "Hook right"]].map(([v, label]) => {
              const val = v as number; // lane y grows to the bowler's right whichever way the lane is drawn
              return (
                <button key={label} role="radio" aria-checked={spin === val} disabled={busy} onClick={() => setSpin(val)}
                  className={`px-3 text-xs transition-colors ${spin === val ? "bg-white text-black" : "text-muted hover:bg-white/5"}`}>{label}</button>
              );
            })}
          </div>
        </div>
        <div className="flex flex-col">
          {[...Array(state.players)].map((_, p) => {
            const mk = marks(state.rolls[p]), sc = frameScores(state.rolls[p]);
            return (
              <div key={p} className={`border-t border-line py-1.5 ${p === state.turn && !over ? "text-fg" : "text-muted"}`}>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: colorOf(p) }} />
                  <span className="truncate flex-1">{nameOf(p)}</span>
                  <span className="font-semibold tabular-nums">{totalOf(state.rolls[p])}</span>
                </div>
                <div className="grid grid-cols-10 gap-px mt-1 text-[10px] tabular-nums text-center">
                  {[...Array(FRAMES)].map((_, f) => (
                    <div key={f} className={`rounded-sm bg-white/[0.04] py-0.5 ${f === state.frame && p === state.turn ? "ring-1 ring-white/30" : ""}`}>
                      <div className="text-faint h-3 leading-3">{(mk[f] ?? []).join(" ")}</div>
                      <div className="h-3 leading-3">{sc[f] ?? ""}</div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
        <p className="text-muted text-xs">{over ? "" : "Set where you start with the slider and pick a hook, then drag back from the ball and let go to bowl."}</p>
      </div>
    </div>
  );
}
