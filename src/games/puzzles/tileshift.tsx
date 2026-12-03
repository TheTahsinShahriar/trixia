"use client";
import { play } from "@/lib/sound";
import { useState } from "react";

function shuffled(n: number) {
  let t = [...Array(n * n).keys()].map((i) => (i + 1) % (n * n)); // 0 = blank, solved order
  // Random walk from solved guarantees solvability.
  for (let k = 0; k < 400; k++) {
    const b = t.indexOf(0), opts = neighbours(b, n);
    const o = opts[Math.floor(Math.random() * opts.length)];
    t = t.slice(); [t[b], t[o]] = [t[o], t[b]];
  }
  return t;
}
function neighbours(i: number, n: number) {
  const r = Math.floor(i / n), c = i % n, out: number[] = [];
  if (r > 0) out.push(i - n); if (r < n - 1) out.push(i + n); if (c > 0) out.push(i - 1); if (c < n - 1) out.push(i + 1);
  return out;
}

export default function TileShift({ onWin }: { onWin: () => void }) {
  const [n, setN] = useState(4);
  const [tiles, setTiles] = useState(() => shuffled(4));
  const [moves, setMoves] = useState(0);
  const done = tiles.every((v, i) => v === (i + 1) % (n * n));
  const click = (i: number) => {
    if (done) return;
    const b = tiles.indexOf(0);
    if (!neighbours(b, n).includes(i)) return;
    const t = tiles.slice(); [t[b], t[i]] = [t[i], t[b]];
    setTiles(t); setMoves(moves + 1);
    play("slide", 0.4);
    if (t.every((v, k) => v === (k + 1) % (n * n))) { onWin(); play("win", 0.5); }
  };
  const reset = (size: number) => { setN(size); setTiles(shuffled(size)); setMoves(0); };
  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex gap-3 items-center text-sm"><div className="flex rounded-md border border-line overflow-hidden">
        {[3, 4, 5].map((s) => <button key={s} onClick={() => reset(s)} className={`h-8 px-3 font-mono ${s === n ? "bg-white text-black" : "text-muted hover:bg-white/5"}`}>{s}×{s}</button>)}</div>
        <span className="font-mono text-muted">{moves} moves</span>
      </div>
      {/* Tiles are absolutely positioned and keyed by value, so a move slides the tile. */}
      <div className="relative w-[min(100cqw,calc(100cqh-64px),460px)] aspect-square">
        {tiles.map((v, i) => v ? (
          <button key={v} onClick={() => click(i)}
            style={{ width: `calc(${100 / n}% - 6px)`, height: `calc(${100 / n}% - 6px)`, left: `calc(${((i % n) * 100) / n}% + 3px)`, top: `calc(${(Math.floor(i / n) * 100) / n}% + 3px)` }}
            className={`absolute rounded-lg text-xl sm:text-2xl font-mono transition-[left,top,background-color,border-color] duration-150 ease-out border ${v === (i + 1) ? "bg-white/[0.08] border-white/25" : "bg-raised border-line-strong"} hover:border-white/40`}>
            {v}
          </button>
        ) : null)}
      </div>
      {done && <p className="text-emerald-400 text-sm">Solved in {moves} moves</p>}
    </div>
  );
}
