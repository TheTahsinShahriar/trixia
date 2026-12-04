import Link from "next/link";
import { Icon } from "./Icon";

const PIPS: Record<number, [number, number][]> = {
  4: [[30, 30], [70, 30], [30, 70], [70, 70]],
  5: [[30, 30], [70, 30], [50, 50], [30, 70], [70, 70]],
  0: [],
};

/** A die for the error pages: `face` 0 is a blank die (the "0" in 404). */
function Die({ face, delay, tilt }: { face: number; delay: number; tilt: number }) {
  return (
    <svg viewBox="0 0 100 100" className="w-[clamp(64px,18vw,112px)] h-auto anim-oops-die drop-shadow-[0_10px_24px_rgb(0_0_0/0.5)]"
      style={{ animationDelay: `${delay}ms`, rotate: `${tilt}deg` }} aria-hidden>
      <rect x="4" y="4" width="92" height="92" rx="22" fill="#eef1f4" />
      <rect x="4" y="4" width="92" height="92" rx="22" fill="none" stroke="rgb(0 0 0 / 0.12)" strokeWidth="3" />
      {PIPS[face].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="8.5" fill="#1f2328" />)}
      {face === 0 && <circle cx="50" cy="50" r="18" fill="none" stroke="#b9c1c9" strokeWidth="7" strokeDasharray="4 9" strokeLinecap="round" />}
    </svg>
  );
}

/** Shared layout for the 404 and error pages: rolled dice, a short message and ways back into the café. */
export function Oops({ faces, title, body, children }: { faces: number[]; title: string; body: string; children?: React.ReactNode }) {
  return (
    <div className="min-h-[calc(100dvh-9rem)] lg:min-h-dvh flex flex-col items-center justify-center text-center px-6 py-16 gap-8">
      <div className="flex gap-[clamp(10px,3vw,20px)]">
        {faces.map((f, i) => <Die key={i} face={f} delay={i * 120} tilt={[-8, 4, -3, 7][i % 4]} />)}
      </div>
      <div className="flex flex-col gap-3 max-w-md fade-up">
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-[-0.04em]">{title}</h1>
        <p className="text-muted">{body}</p>
      </div>
      <div className="flex flex-wrap justify-center gap-2 fade-up">
        {children}
        <Link href="/" className="btn-secondary"><Icon name="home" size={18} />Home</Link>
        <Link href="/games" className="btn-secondary"><Icon name="grid_view" size={18} />All games</Link>
      </div>
    </div>
  );
}
