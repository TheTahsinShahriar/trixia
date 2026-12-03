"use client";
import { useEffect, useState } from "react";

function solve(g: number[]): boolean {
  const i = g.indexOf(0);
  if (i < 0) return true;
  const r = Math.floor(i / 9), c = i % 9;
  const nums = [1, 2, 3, 4, 5, 6, 7, 8, 9].sort(() => Math.random() - 0.5);
  for (const n of nums) {
    if (ok(g, r, c, n)) { g[i] = n; if (solve(g)) return true; g[i] = 0; }
  }
  return false;
}
function ok(g: number[], r: number, c: number, n: number) {
  for (let k = 0; k < 9; k++) {
    if (g[r * 9 + k] === n || g[k * 9 + c] === n) return false;
    const br = 3 * Math.floor(r / 3) + Math.floor(k / 3), bc = 3 * Math.floor(c / 3) + (k % 3);
    if (g[br * 9 + bc] === n) return false;
  }
  return true;
}
function generate(holes: number) {
  const sol = Array(81).fill(0);
  solve(sol);
  const puzzle = sol.slice();
  [...Array(81).keys()].sort(() => Math.random() - 0.5).slice(0, holes).forEach((i) => (puzzle[i] = 0));
  return { sol, puzzle };
}

const LEVELS = { Easy: 36, Medium: 46, Hard: 54 } as const;

type Level = keyof typeof LEVELS;

export default function Sudoku({ onWin }: { onWin: () => void }) {
  const [level, setLevel] = useState<Level>("Easy");
  const [seed, setSeed] = useState(0);
  return <Game key={`${level}${seed}`} level={level} onWin={onWin} onLevel={(l) => { setLevel(l); setSeed((s) => s + 1); }} onNew={() => setSeed((s) => s + 1)} />;
}

function Game({ level, onWin, onLevel, onNew }: { level: Level; onWin: () => void; onLevel: (l: Level) => void; onNew: () => void }) {
  const [{ sol, puzzle }] = useState(() => generate(LEVELS[level]));
  const [grid, setGrid] = useState<number[]>(puzzle);
  const [sel, setSel] = useState<number | null>(null);
  const [won, setWon] = useState(false);
  const put = (n: number) => {
    if (sel === null || puzzle[sel] || won) return;
    const g = grid.slice(); g[sel] = n; setGrid(g);
    if (g.every((v, i) => v === sol[i])) { setWon(true); onWin(); }
  };
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (/^[0-9]$/.test(e.key)) put(+e.key); if (e.key === "Backspace") put(0); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  });
  const sv = sel !== null ? grid[sel] : 0;
  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex gap-2">
        {(Object.keys(LEVELS) as Level[]).map((l) => (
          <button key={l} onClick={() => onLevel(l)} className={`px-3 py-1 rounded-lg text-sm ${l === level ? "bg-sky-500" : "bg-white/10"}`}>{l}</button>
        ))}
      </div>
      <div className="grid grid-cols-9 w-[min(92vw,450px)] aspect-square bg-slate-200 rounded-lg overflow-hidden border-2 border-slate-300">
        {grid.map((v, i) => {
          const r = Math.floor(i / 9), c = i % 9;
          const wrong = v && v !== sol[i];
          const peer = sel !== null && (Math.floor(sel / 9) === r || sel % 9 === c);
          return (
            <button key={i} onClick={() => setSel(i)}
              className={`flex items-center justify-center text-[min(5vw,24px)] font-semibold
                ${c % 3 === 2 && c < 8 ? "border-r-2 border-r-slate-400" : "border-r border-r-slate-300"}
                ${r % 3 === 2 && r < 8 ? "border-b-2 border-b-slate-400" : "border-b border-b-slate-300"}
                ${sel === i ? "bg-sky-300" : v && v === sv ? "bg-sky-100" : peer ? "bg-slate-100" : "bg-white"}
                ${puzzle[i] ? "text-slate-900" : wrong ? "text-rose-600" : "text-sky-700"}`}>
              {v || ""}
            </button>
          );
        })}
      </div>
      <div className="grid grid-cols-10 gap-1 w-[min(92vw,450px)]">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((n) => (
          <button key={n} onClick={() => put(n)} className="py-3 rounded-lg bg-white/10 hover:bg-white/20 font-bold">{n || "⌫"}</button>
        ))}
      </div>
      {won && <p className="text-emerald-400 font-bold">Solved! 🎉 <button className="underline" onClick={onNew}>New puzzle</button></p>}
    </div>
  );
}
