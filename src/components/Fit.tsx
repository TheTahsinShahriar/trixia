"use client";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

/**
 * Scales its content to fit the parent: shrinks it when it would overflow, so a board, hand or score sheet is never
 * cut off on a short or narrow screen, and grows it (up to 1.4×) when it would sit small in a big space, so play
 * never looks tiny. The parent must have a definite size.
 */
const GROW = 1.4;
export function Fit({ children }: { children: ReactNode }) {
  const outer = useRef<HTMLDivElement>(null), inner = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ scale: 1, w: 0, h: 0, ready: false });
  useLayoutEffect(() => {
    const o = outer.current?.parentElement, i = inner.current;
    if (!o || !i) return;
    const measure = () => {
      const w = Math.max(i.offsetWidth, i.scrollWidth), h = Math.max(i.offsetHeight, i.scrollHeight); // layout size, unaffected by the transform
      const scale = Math.min(GROW, (o.clientWidth - 2) / w, (o.clientHeight - 2) / h);
      setFit((f) => (f.ready && Math.abs(f.scale - scale) < 0.005 && f.w === w && f.h === h ? f : { scale, w, h, ready: true }));
    };
    const ro = new ResizeObserver(measure);
    ro.observe(o); ro.observe(i);
    measure();
    return () => ro.disconnect();
  }, []);
  const shrunk = Math.abs(fit.scale - 1) > 0.01;
  return (
    <div ref={outer} className="shrink-0" style={{ ...(shrunk ? { width: fit.w * fit.scale, height: fit.h * fit.scale } : {}), visibility: fit.ready ? undefined : "hidden" }}>
      <div ref={inner} className="w-max max-w-[100cqw]" style={shrunk ? { transform: `scale(${fit.scale})`, transformOrigin: "top left" } : undefined}>{children}</div>
    </div>
  );
}
