"use client";
import { useEffect, useRef, useState } from "react";

// Hold-and-release aiming for throwing games (Darts, Archery). Press and hold: a reticle appears where you point
// (lifted above your finger on touch screens, so you can see it) and sways like a real hand; the longer you hold,
// the more it wobbles. Let go to throw at wherever the reticle is at that moment. The landing point is the move,
// so every client scores the same throw.

export type Aim = { x: number; y: number; wobble: number } | null;

/** `toUnits` maps client pixels to the game's own units; `sway` is the hand's wobble in those units. */
export function useHoldAim({ enabled, toUnits, sway, onThrow, steady = 1 }: {
  enabled: boolean;
  toUnits: (cx: number, cy: number) => { x: number; y: number; perPx: number };
  sway: number;
  onThrow: (x: number, y: number) => void;
  steady?: number; // seconds before the hand starts to tire
}) {
  const [aim, setAim] = useState<Aim>(null);
  const held = useRef<{ t0: number; cx: number; cy: number; lift: number; id: number } | null>(null);
  const last = useRef<Aim>(null);
  const raf = useRef(0);

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const frame = (now: number) => {
    const h = held.current;
    if (!h) return;
    const t = Math.max(0, now - h.t0) / 1000;
    const tire = 1 + Math.max(0, t - steady) * 1.4;
    const p = toUnits(h.cx, h.cy - h.lift);
    const a = sway * tire;
    const next = { x: p.x + a * (Math.sin(t * 1.9) + 0.5 * Math.sin(t * 4.3 + 1)), y: p.y + a * (Math.sin(t * 2.6 + 2) + 0.5 * Math.cos(t * 3.7)), wobble: a };
    last.current = next;
    setAim(next);
    raf.current = requestAnimationFrame(frame);
  };

  const handlers = {
    onPointerDown: (e: React.PointerEvent) => {
      if (!enabled || e.button > 0) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      held.current = { t0: e.timeStamp, cx: e.clientX, cy: e.clientY, lift: e.pointerType === "touch" ? 70 : 0, id: e.pointerId };
      cancelAnimationFrame(raf.current);
      frame(e.timeStamp); // aim right away, so even a quick tap throws
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (held.current) { held.current.cx = e.clientX; held.current.cy = e.clientY; }
    },
    onPointerUp: () => {
      const a = last.current;
      held.current = null; last.current = null;
      cancelAnimationFrame(raf.current);
      setAim(null);
      if (a && enabled) { navigator.vibrate?.(12); onThrow(a.x, a.y); }
    },
    onPointerCancel: () => { held.current = null; last.current = null; cancelAnimationFrame(raf.current); setAim(null); },
  };
  return { aim, handlers };
}

/** Normal-ish random offset for the computer's hand (Box–Muller). */
export const gauss = (sd: number) => Math.sqrt(-2 * Math.log(Math.random() || 1e-9)) * Math.cos(2 * Math.PI * Math.random()) * sd;

/**
 * Smooths another player's live aim, which arrives a few times a second, into motion every frame: each number
 * eases towards its latest value. Returns null when there's no live aim. Send directions as x/y parts, not angles,
 * so easing never spins the long way round.
 */
export function useSmooth<T extends Record<string, number>>(target: T | null | undefined): T | null {
  const [shown, setShown] = useState<T | null>(null);
  const cur = useRef<T | null>(null);
  const goal = useRef<T | null>(null);
  const key = target ? JSON.stringify(target) : "";
  useEffect(() => {
    goal.current = key ? (JSON.parse(key) as T) : null;
    let raf = 0;
    const step = () => {
      const c = cur.current, g = goal.current;
      if (!g) { cur.current = null; setShown(null); return; }
      if (!c) { cur.current = g; setShown(g); return; } // first sight: appear where they are
      let moving = false;
      const next = { ...c } as Record<string, number>;
      for (const k of Object.keys(g)) {
        const d = g[k] - (c[k] ?? g[k]);
        next[k] = Math.abs(d) < 1e-3 ? g[k] : (c[k] ?? g[k]) + d * 0.22;
        if (next[k] !== g[k]) moving = true;
      }
      cur.current = next as T;
      setShown(next as T);
      if (moving) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [key]);
  return shown;
}
