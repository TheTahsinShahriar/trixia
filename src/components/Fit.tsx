"use client";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

/**
 * Shrinks its content to fit the parent when it would overflow (never enlarges), so a board, hand or score
 * sheet is never cut off on a short or narrow screen. The parent must have a definite size.
 */
export function Fit({ children }: { children: ReactNode }) {
  const outer = useRef<HTMLDivElement>(null), inner = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ scale: 1, w: 0, h: 0 });
  useLayoutEffect(() => {
    const o = outer.current?.parentElement, i = inner.current;
    if (!o || !i) return;
    const measure = () => {
      const w = i.offsetWidth, h = i.offsetHeight; // layout size, unaffected by the transform
      const scale = Math.min(1, o.clientWidth / w, o.clientHeight / h);
      setFit((f) => (Math.abs(f.scale - scale) < 0.005 && f.w === w && f.h === h ? f : { scale, w, h }));
    };
    const ro = new ResizeObserver(measure);
    ro.observe(o); ro.observe(i);
    measure();
    return () => ro.disconnect();
  }, []);
  const shrunk = fit.scale < 1;
  return (
    <div ref={outer} className="shrink-0" style={shrunk ? { width: fit.w * fit.scale, height: fit.h * fit.scale } : undefined}>
      <div ref={inner} className="w-max max-w-[100cqw]" style={shrunk ? { transform: `scale(${fit.scale})`, transformOrigin: "top left" } : undefined}>{children}</div>
    </div>
  );
}
