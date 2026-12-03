"use client";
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
    if (t.every((v, k) => v === (k + 1) % (n * n))) onWin();
  };
  const reset = (size: number) => { setN(size); setTiles(shuffled(size)); setMoves(0); };
  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex gap-2 items-center text-sm">
        {[3, 4, 5].map((s) => <button key={s} onClick={() => reset(s)} className={`px-3 py-1 rounded-lg ${s === n ? "bg-sky-500" : "bg-white/10"}`}>{s}×{s}</button>)}
        <span className="ml-3">Moves: {moves}</span>
      </div>
      <div className="grid gap-2 w-[min(90vw,420px)] aspect-square" style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}>
        {tiles.map((v, i) => (
          <button key={i} onClick={() => click(i)} className={`rounded-xl text-2xl font-black transition ${v ? "bg-gradient-to-br from-violet-500 to-fuchsia-500 shadow-lg hover:brightness-110" : "bg-transparent"}`}>{v || ""}</button>
        ))}
      </div>
      {done && <p className="text-emerald-400 font-bold">Solved in {moves} moves! 🎉</p>}
    </div>
  );
}
