"use client";
import { useState } from "react";

const PALETTE = ["#ef4444", "#3b82f6", "#22c55e", "#eab308", "#a855f7", "#f97316", "#ec4899", "#14b8a6"];
const CAP = 4;

function level(n: number) {
  const colours = Math.min(3 + Math.floor(n / 2), PALETTE.length);
  const balls = [...Array(colours * CAP)].map((_, i) => i % colours).sort(() => Math.random() - 0.5);
  const tubes: number[][] = [...Array(colours)].map((_, i) => balls.slice(i * CAP, i * CAP + CAP));
  tubes.push([], []);
  return tubes;
}
const solved = (t: number[][]) => t.every((x) => x.length === 0 || (x.length === CAP && x.every((b) => b === x[0])));

export default function BallSort({ onWin }: { onWin: () => void }) {
  const [lvl, setLvl] = useState(0);
  const [tubes, setTubes] = useState(() => level(0));
  const [hist, setHist] = useState<number[][][]>([]);
  const [sel, setSel] = useState<number | null>(null);
  const done = solved(tubes);
  const click = (i: number) => {
    if (done) return;
    if (sel === null) { if (tubes[i].length) setSel(i); return; }
    if (sel === i) return setSel(null);
    const from = tubes[sel], to = tubes[i], ball = from[from.length - 1];
    if (to.length < CAP && (to.length === 0 || to[to.length - 1] === ball)) {
      const next = tubes.map((t) => t.slice());
      next[i].push(next[sel].pop()!);
      setHist([...hist, tubes]);
      setTubes(next);
      if (solved(next)) onWin();
    }
    setSel(null);
  };
  const go = (n: number) => { setLvl(n); setTubes(level(n)); setHist([]); setSel(null); };
  return (
    <div className="flex flex-col items-center gap-6">
      <div className="flex gap-3 items-center text-sm">
        <span>Level {lvl + 1}</span>
        <button className="px-3 py-1 rounded-lg bg-white/10 disabled:opacity-40" disabled={!hist.length} onClick={() => { setTubes(hist[hist.length - 1]); setHist(hist.slice(0, -1)); }}>↶ Undo</button>
        <button className="px-3 py-1 rounded-lg bg-white/10" onClick={() => go(lvl)}>Restart</button>
      </div>
      <div className="flex flex-wrap justify-center gap-4 max-w-[560px]">
        {tubes.map((t, i) => (
          <button key={i} onClick={() => click(i)} className={`w-14 h-52 rounded-b-full border-4 border-t-0 flex flex-col-reverse items-center gap-1 p-1 transition ${sel === i ? "border-sky-400 -translate-y-3" : "border-white/30"}`}>
            {t.map((b, j) => <span key={j} className="w-10 h-10 rounded-full shadow-inner" style={{ background: PALETTE[b] }} />)}
          </button>
        ))}
      </div>
      {done && <button onClick={() => go(lvl + 1)} className="px-6 py-3 rounded-xl bg-emerald-500 font-bold">Next level →</button>}
    </div>
  );
}
