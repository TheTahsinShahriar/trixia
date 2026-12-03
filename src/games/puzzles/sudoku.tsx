"use client";
import { play } from "@/lib/sound";
import { useEffect, useState } from "react";
import { Icon } from "@/components/Icon";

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
    play(n && n !== sol[sel] ? "error" : "click", 0.4);
    if (g.every((v, i) => v === sol[i])) { setWon(true); onWin(); play("win", 0.5); }
  };
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (/^[0-9]$/.test(e.key)) put(+e.key); if (e.key === "Backspace") put(0); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  });
  const sv = sel !== null ? grid[sel] : 0;
  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex rounded-md border border-line overflow-hidden">
        {(Object.keys(LEVELS) as Level[]).map((l) => (
          <button key={l} onClick={() => onLevel(l)} className={`h-8 px-3 text-sm ${l === level ? "bg-white text-black" : "text-muted hover:bg-white/5"}`}>{l}</button>
        ))}
      </div>
      <div className="grid grid-cols-9 grid-rows-9 w-[min(100cqw,calc(100cqh-120px),480px)] aspect-square rounded-lg overflow-hidden border border-white/30">
        {grid.map((v, i) => {
          const r = Math.floor(i / 9), c = i % 9;
          const wrong = v && v !== sol[i];
          const peer = sel !== null && (Math.floor(sel / 9) === r || sel % 9 === c);
          return (
            <button key={i} onClick={() => setSel(i)}
              className={`flex items-center justify-center text-[min(5cqw,3.4cqh,22px)] font-mono
                ${c % 3 === 2 && c < 8 ? "border-r border-r-white/30" : "border-r border-r-white/[0.07]"}
                ${r % 3 === 2 && r < 8 ? "border-b border-b-white/30" : "border-b border-b-white/[0.07]"}
                ${sel === i ? "bg-blue-500/35" : v && v === sv ? "bg-blue-500/15" : peer ? "bg-white/[0.04]" : "bg-bg"}
                ${puzzle[i] ? "text-fg" : wrong ? "text-red-400" : "text-blue-400"}`}>
              {v || ""}
            </button>
          );
        })}
      </div>
      <div className="grid grid-cols-10 gap-1 w-[min(100cqw,calc(100cqh-120px),480px)]">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((n) => (
          <button key={n} onClick={() => put(n)} className="h-10 rounded-md border border-line hover:bg-white/5 font-mono">{n || <Icon name="backspace" size={18} />}</button>
        ))}
      </div>
      {won && <p className="text-emerald-400 text-sm">Solved. <button className="underline" onClick={onNew}>New puzzle</button></p>}
    </div>
  );
}
