"use client";
import { useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { play } from "@/lib/sound";

// Nonograms: the numbers by each row and column are the runs of filled squares in it, in order.
// Fill the grid to match. Any grid that matches every clue counts as solved.
type Cell = 0 | 1 | 2; // empty, filled, crossed out

function makePicture(n: number): boolean[] {
  // Random blobs: seed points grown a few steps, so pictures have shapes rather than noise.
  const g = Array(n * n).fill(false);
  const seeds = Math.round(n * 0.9);
  for (let k = 0; k < seeds; k++) {
    let i = Math.floor(Math.random() * n * n);
    for (let step = 0; step < n * 1.6; step++) {
      g[i] = true;
      const r = Math.floor(i / n), c = i % n;
      const opts = [r > 0 ? i - n : -1, r < n - 1 ? i + n : -1, c > 0 ? i - 1 : -1, c < n - 1 ? i + 1 : -1].filter((x) => x >= 0);
      i = opts[Math.floor(Math.random() * opts.length)];
    }
  }
  // Mirror left to right half the time: symmetric pictures read nicer.
  if (Math.random() < 0.5) for (let r = 0; r < n; r++) for (let c = 0; c < n / 2; c++) g[r * n + (n - 1 - c)] = g[r * n + c];
  return g;
}
const runs = (line: boolean[]) => {
  const out: number[] = [];
  let k = 0;
  for (const x of line) { if (x) k++; else if (k) { out.push(k); k = 0; } }
  if (k) out.push(k);
  return out.length ? out : [0];
};
const rowsOf = (g: boolean[], n: number) => [...Array(n).keys()].map((r) => g.slice(r * n, r * n + n));
const colsOf = (g: boolean[], n: number) => [...Array(n).keys()].map((c) => [...Array(n).keys()].map((r) => g[r * n + c]));
const same = (a: number[], b: number[]) => a.length === b.length && a.every((x, i) => x === b[i]);

export default function Nonogram({ onWin }: { onWin: () => void }) {
  const [n, setN] = useState(10);
  const [pic, setPic] = useState(() => makePicture(10));
  const [cells, setCells] = useState<Cell[]>(() => Array(100).fill(0));
  const [tool, setTool] = useState<1 | 2>(1);
  const paint = useRef<Cell | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  const rowClues = rowsOf(pic, n).map(runs), colClues = colsOf(pic, n).map(runs);
  const filled = cells.map((c) => c === 1);
  const rowDone = rowsOf(filled, n).map((l, r) => same(runs(l), rowClues[r]));
  const colDone = colsOf(filled, n).map((l, c) => same(runs(l), colClues[c]));
  const won = rowDone.every(Boolean) && colDone.every(Boolean);

  const reset = (size: number) => { setN(size); setPic(makePicture(size)); setCells(Array(size * size).fill(0)); };
  const set = (i: number, v: Cell) => {
    if (won || cells[i] === v) return;
    const next = cells.slice(); next[i] = v; setCells(next);
    play("click", 0.15);
    const f = next.map((c) => c === 1);
    if (rowsOf(f, n).every((l, r) => same(runs(l), rowClues[r])) && colsOf(f, n).every((l, c) => same(runs(l), colClues[c]))) { onWin(); play("win", 0.5); }
  };
  // Press decides what the drag paints: filling, crossing, or clearing (pressing an already-marked square).
  const down = (i: number, e: React.PointerEvent) => {
    e.preventDefault();
    const t: 1 | 2 = e.button === 2 ? 2 : tool;
    paint.current = cells[i] === t ? 0 : t;
    set(i, paint.current);
  };
  const move = (e: React.PointerEvent) => {
    if (paint.current === null) return;
    const el = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
    const i = el?.dataset.cell;
    if (i !== undefined) set(Number(i), paint.current);
  };

  const clueW = n <= 5 ? 2 : n <= 10 ? 3.2 : 4.2; // clue area, in cells
  return (
    <div className="flex flex-col items-center gap-4 select-none" onPointerUp={() => (paint.current = null)} onPointerLeave={() => (paint.current = null)}>
      <div className="flex flex-wrap justify-center gap-3 items-center text-sm">
        <div className="flex rounded-md border border-line overflow-hidden">
          {[5, 10, 15].map((s) => <button key={s} onClick={() => reset(s)} className={`h-8 px-3 font-mono ${s === n ? "bg-white text-black" : "text-muted hover:bg-white/5"}`}>{s}×{s}</button>)}
        </div>
        <div className="flex rounded-md border border-line overflow-hidden">
          {([[1, "square", "Fill"], [2, "close", "Cross"]] as const).map(([t, icon, label]) => (
            <button key={t} onClick={() => setTool(t)} className={`h-8 px-3 flex items-center gap-1.5 ${tool === t ? "bg-white text-black" : "text-muted hover:bg-white/5"}`}><Icon name={icon} size={16} fill={t === 1} />{label}</button>
          ))}
        </div>
        <button onClick={() => setCells(Array(n * n).fill(0))} className="btn-secondary h-8">Clear</button>
      </div>

      <div className="w-[min(100cqw,calc(100cqh-80px),620px)] grid touch-none"
        style={{ gridTemplateColumns: `${clueW}fr repeat(${n}, 1fr)`, gridTemplateRows: `${clueW}fr repeat(${n}, 1fr)` }}
        onContextMenu={(e) => e.preventDefault()}>
        <div />
        {colClues.map((cl, c) => (
          <div key={c} className={`flex flex-col justify-end items-center pb-1 leading-tight tabular-nums transition-colors ${colDone[c] ? "text-faint" : "text-fg"} ${c % 5 === 0 && c ? "border-l border-line-strong" : ""}`}
            style={{ fontSize: `min(${n <= 10 ? 2.4 : 1.8}cqw, 14px)` }}>{cl.map((x, k) => <span key={k}>{x}</span>)}</div>
        ))}
        {[...Array(n)].map((_, r) => (
          <div key={r} className="contents">
            <div className={`flex justify-end items-center gap-[0.4em] pr-1.5 tabular-nums transition-colors ${rowDone[r] ? "text-faint" : "text-fg"}`}
              style={{ fontSize: `min(${n <= 10 ? 2.4 : 1.8}cqw, 14px)` }}>{rowClues[r].map((x, k) => <span key={k}>{x}</span>)}</div>
            {[...Array(n)].map((_, c) => {
              const i = r * n + c, v = cells[i];
              return (
                <div key={c} ref={i === 0 ? gridRef : undefined} data-cell={i} onPointerDown={(e) => down(i, e)} onPointerMove={move}
                  className={`aspect-square border-line flex items-center justify-center cursor-pointer
                    ${c % 5 === 0 && c ? "border-l-2 border-l-line-strong" : "border-l"} ${r % 5 === 0 && r ? "border-t-2 border-t-line-strong" : "border-t"} ${c === n - 1 ? "border-r" : ""} ${r === n - 1 ? "border-b" : ""}
                    ${v === 1 ? "" : "hover:bg-white/[0.06]"}`}>
                  {v === 1 && <span data-cell={i} className={`w-[86%] h-[86%] rounded-[2px] anim-land ${won ? "bg-emerald-400" : "bg-fg"}`} />}
                  {v === 2 && <Icon name="close" size={14} className="text-faint pointer-events-none" />}
                </div>
              );
            })}
          </div>
        ))}
      </div>
      {won ? (
        <div className="flex items-center gap-3 anim-land"><span className="text-emerald-400 text-sm">Solved!</span><button onClick={() => reset(n)} className="btn-primary h-8">Next picture</button></div>
      ) : <p className="text-faint text-xs">Drag to fill several squares. Right-click or switch to Cross to mark squares you know are empty.</p>}
    </div>
  );
}
