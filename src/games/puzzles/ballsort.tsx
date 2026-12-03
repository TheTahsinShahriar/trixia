"use client";
import { play } from "@/lib/sound";
import { useState } from "react";
import { Icon } from "@/components/Icon";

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
    if (sel === null) { if (tubes[i].length) { setSel(i); play("select", 0.35); } return; }
    if (sel === i) return setSel(null);
    const from = tubes[sel], to = tubes[i], ball = from[from.length - 1];
    if (to.length < CAP && (to.length === 0 || to[to.length - 1] === ball)) {
      const next = tubes.map((t) => t.slice());
      next[i].push(next[sel].pop()!);
      setHist([...hist, tubes]);
      setTubes(next);
      play("place", 0.5);
      if (solved(next)) { onWin(); play("win", 0.5); }
    }
    setSel(null);
  };
  const go = (n: number) => { setLvl(n); setTubes(level(n)); setHist([]); setSel(null); };
  return (
    <div className="flex flex-col items-center gap-6">
      <div className="flex gap-3 items-center text-sm">
        <span className="font-mono text-muted">Level {lvl + 1}</span>
        <button className="btn-secondary h-8" disabled={!hist.length} onClick={() => { setTubes(hist[hist.length - 1]); setHist(hist.slice(0, -1)); }}><Icon name="undo" size={18} />Undo</button>
        <button className="btn-secondary h-8" onClick={() => go(lvl)}><Icon name="restart_alt" size={18} />Restart</button>
      </div>
      <div className="flex flex-wrap justify-center gap-[clamp(8px,2.5cqw,18px)] max-w-[min(100cqw,620px)]">
        {tubes.map((t, i) => (
          <button key={i} onClick={() => click(i)} className={`w-[clamp(40px,9cqw,56px)] h-[clamp(150px,calc(9cqw*3.8),210px)] rounded-b-full border-2 border-t-0 flex flex-col-reverse items-center gap-1 p-1 transition ${sel === i ? "border-blue-500 " : "border-white/25 hover:border-white/40"}`}>
            {t.map((b, j) => <span key={j} className={`transition-transform duration-200 ${sel === i && j === t.length - 1 ? "-translate-y-[180%]" : ""}`} style={{ width: "78%" }}><span className="block w-full aspect-square rounded-full shadow-[inset_0_-4px_0_rgb(0_0_0/0.2)]" style={{ background: PALETTE[b] }} /></span>)}
          </button>
        ))}
      </div>
      {done && <button onClick={() => go(lvl + 1)} className="btn-primary">Next level<Icon name="arrow_forward" size={18} /></button>}
    </div>
  );
}
