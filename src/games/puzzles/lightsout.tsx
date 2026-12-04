"use client";
import { useState } from "react";
import { Icon } from "@/components/Icon";
import { play } from "@/lib/sound";

// Lights Out: pressing a light toggles it and its four neighbours. Turn every light off.
// Levels are made by pressing random lights on a dark board, so every one can be solved.
const N = 5;
function toggle(b: boolean[], i: number) {
  const r = Math.floor(i / N), c = i % N, t = b.slice();
  for (const j of [i, r > 0 ? i - N : -1, r < N - 1 ? i + N : -1, c > 0 ? i - 1 : -1, c < N - 1 ? i + 1 : -1]) if (j >= 0) t[j] = !t[j];
  return t;
}
function level(lv: number) {
  let b = Array(N * N).fill(false);
  while (!b.some(Boolean)) {
    const presses = new Set<number>();
    while (presses.size < Math.min(3 + lv, 15)) presses.add(Math.floor(Math.random() * N * N));
    for (const i of presses) b = toggle(b, i);
  }
  return b;
}

export default function LightsOut({ onWin }: { onWin: () => void }) {
  const [lv, setLv] = useState(1);
  const [start, setStart] = useState(() => level(1));
  const [b, setB] = useState(start);
  const [moves, setMoves] = useState(0);
  const won = !b.some(Boolean);
  const press = (i: number) => {
    if (won) return;
    const t = toggle(b, i);
    setB(t); setMoves(moves + 1);
    play("click", 0.3);
    if (!t.some(Boolean)) { onWin(); play("win", 0.5); }
  };
  const go = (l: number) => { const s = level(l); setLv(l); setStart(s); setB(s); setMoves(0); };
  return (
    <div className="flex flex-col items-center gap-4 select-none">
      <div className="flex items-center gap-4 text-sm">
        <span className="font-medium">Level {lv}</span>
        <span className="text-muted tabular-nums">{moves} moves · {b.filter(Boolean).length} lit</span>
        <button onClick={() => { setB(start); setMoves(0); }} className="btn-secondary h-8"><Icon name="restart_alt" size={16} />Restart</button>
      </div>
      <div className="grid grid-cols-5 gap-2 w-[min(100cqw,calc(100cqh-90px),440px)]">
        {b.map((on, i) => (
          <button key={i} onClick={() => press(i)} aria-label={`Light ${i + 1}, ${on ? "on" : "off"}`}
            className={`aspect-square rounded-xl border transition-all duration-200 active:scale-95
              ${on ? "bg-amber-300 border-amber-200 shadow-[0_0_24px_rgb(252_211_77/0.45)]" : "bg-white/[0.04] border-line hover:border-line-strong"}`} />
        ))}
      </div>
      {won && <div className="flex items-center gap-3 anim-land"><span className="text-emerald-400 text-sm">All off in {moves} moves</span><button onClick={() => go(lv + 1)} className="btn-primary h-8">Next level</button></div>}
    </div>
  );
}
