"use client";
import { useEffect, useRef, useState } from "react";
import { play } from "@/lib/sound";
import { Icon } from "@/components/Icon";

const LEVELS = [
  { name: "Easy", n: 9, mines: 10 },
  { name: "Medium", n: 12, mines: 24 },
  { name: "Hard", n: 16, mines: 40 },
];
// Number colours chosen to read on the dark cells.
const NUM = ["", "#6b9cf2", "#4fb985", "#e5695f", "#a68ce8", "#e9a93c", "#4cc3c9", "#d9dee4", "#a1a1a1"];

type Cell = { mine: boolean; open: boolean; flag: boolean; n: number };
const around = (i: number, n: number) => {
  const r = Math.floor(i / n), c = i % n, out: number[] = [];
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    if (!dr && !dc) continue;
    const rr = r + dr, cc = c + dc;
    if (rr >= 0 && cc >= 0 && rr < n && cc < n) out.push(rr * n + cc);
  }
  return out;
};
const blank = (n: number): Cell[] => Array.from({ length: n * n }, () => ({ mine: false, open: false, flag: false, n: 0 }));

/** Lay mines after the first click, keeping the clicked cell and its neighbours clear. */
function lay(cells: Cell[], n: number, mines: number, safe: number): Cell[] {
  const keep = new Set([safe, ...around(safe, n)]);
  const spots = [...cells.keys()].filter((i) => !keep.has(i)).sort(() => Math.random() - 0.5).slice(0, mines);
  const out = cells.map((c, i) => ({ ...c, mine: spots.includes(i) }));
  return out.map((c, i) => ({ ...c, n: around(i, n).filter((j) => out[j].mine).length }));
}

function flood(cells: Cell[], n: number, start: number[]): Cell[] {
  const out = cells.map((c) => ({ ...c }));
  const stack = [...start];
  while (stack.length) {
    const i = stack.pop()!;
    if (out[i].open || out[i].flag) continue;
    out[i].open = true;
    if (out[i].n === 0 && !out[i].mine) stack.push(...around(i, n));
  }
  return out;
}

export default function Minesweeper({ onWin }: { onWin: () => void }) {
  const [level, setLevel] = useState(0);
  const { n, mines } = LEVELS[level];
  const [cells, setCells] = useState(() => blank(9));
  const [started, setStarted] = useState(false);
  const [state, setState] = useState<"play" | "won" | "lost">("play");
  const [boom, setBoom] = useState<number | null>(null);
  const [flagMode, setFlagMode] = useState(false);
  const [time, setTime] = useState(0);
  const press = useRef<{ i: number; t: ReturnType<typeof setTimeout>; long: boolean } | null>(null);

  useEffect(() => {
    if (!started || state !== "play") return;
    const t = setInterval(() => setTime((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, [started, state]);

  const reset = (l = level) => { setLevel(l); setCells(blank(LEVELS[l].n)); setStarted(false); setState("play"); setBoom(null); setTime(0); };

  const finish = (next: Cell[]) => {
    if (next.some((c) => c.open && c.mine)) {
      setState("lost"); setBoom(next.findIndex((c) => c.open && c.mine));
      setCells(next.map((c) => (c.mine ? { ...c, open: true } : c)));
      play("lose", 0.5);
      return;
    }
    setCells(next);
    if (next.every((c) => c.mine || c.open)) { setState("won"); setCells(next.map((c) => (c.mine ? { ...c, flag: true } : c))); onWin(); play("win", 0.5); }
  };

  const open = (i: number) => {
    if (state !== "play") return;
    let cur = cells;
    if (!started) { cur = lay(cells, n, mines, i); setStarted(true); }
    const c = cur[i];
    if (c.flag) return;
    if (c.open) {
      // Chord: a number whose flags are all placed opens its other neighbours.
      const nb = around(i, n);
      if (c.n && nb.filter((j) => cur[j].flag).length === c.n) { play("click", 0.4); finish(flood(cur, n, nb.filter((j) => !cur[j].flag && !cur[j].open))); }
      return;
    }
    play("click", 0.4);
    finish(flood(cur, n, [i]));
  };
  const flag = (i: number) => {
    if (state !== "play" || cells[i].open) return;
    play("select", 0.35);
    setCells(cells.map((c, j) => (j === i ? { ...c, flag: !c.flag } : c)));
  };

  const flags = cells.filter((c) => c.flag).length;
  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex flex-wrap gap-3 items-center justify-center text-sm">
        <div className="flex rounded-md border border-line overflow-hidden">
          {LEVELS.map((l, k) => <button key={l.name} onClick={() => reset(k)} className={`h-8 px-3 ${k === level ? "bg-white text-black" : "text-muted hover:bg-white/5"}`}>{l.name}</button>)}
        </div>
        <span className="font-mono text-muted flex items-center gap-1"><Icon name="flag" size={16} />{mines - flags}</span>
        <span className="font-mono text-muted flex items-center gap-1"><Icon name="timer" size={16} />{time}s</span>
        <button onClick={() => setFlagMode((f) => !f)} className={`h-8 px-3 rounded-md border text-sm flex items-center gap-1.5 transition-colors ${flagMode ? "border-amber-400/50 text-amber-300 bg-amber-400/10" : "border-line text-muted hover:text-fg"}`}>
          <Icon name="flag" size={16} fill={flagMode} />Flag mode
        </button>
      </div>
      <div className="grid gap-[2px] p-[2px] rounded-lg bg-line-strong select-none touch-manipulation w-[min(100cqw,calc(100cqh-110px),560px)]"
        style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${n}, minmax(0, 1fr))` }}
        onContextMenu={(e) => e.preventDefault()}>
        {cells.map((c, i) => (
          <button key={`${level}-${i}`} aria-label={c.open ? (c.mine ? "Mine" : `${c.n}`) : c.flag ? "Flagged" : "Hidden"}
            onPointerDown={(e) => {
              if (e.button === 2) { flag(i); return; }
              const t = setTimeout(() => { if (press.current) press.current.long = true; flag(i); navigator.vibrate?.(30); }, 420);
              press.current = { i, t, long: false };
            }}
            onPointerUp={() => {
              const p = press.current; press.current = null;
              if (!p || p.i !== i) return;
              clearTimeout(p.t);
              if (!p.long) { if (flagMode && !cells[i].open) flag(i); else open(i); }
            }}
            onPointerLeave={() => { if (press.current) { clearTimeout(press.current.t); press.current = null; } }}
            className={`aspect-square flex items-center justify-center font-semibold rounded-[3px] transition-colors duration-150
              ${c.open ? (c.mine ? (i === boom ? "bg-red-500/70" : "bg-[#2b1d1d]") : "bg-[#16191d]") : "bg-[#2b3036] hover:bg-[#353b42]"}`}
            style={{ fontSize: `min(${60 / n}cqw, 22px)`, color: c.open && !c.mine ? NUM[c.n] : undefined }}>
            {c.open && c.mine ? <Icon name="emergency_heat" size={16} className={i === boom ? "text-white" : "text-red-400"} fill />
              : c.open ? (c.n || "")
              : c.flag ? <Icon name="flag" size={16} className="text-amber-400 anim-land" fill /> : ""}
          </button>
        ))}
      </div>
      <div className="h-8 flex items-center gap-3 text-sm">
        {state === "won" && <span className="text-emerald-400">Cleared in {time}s</span>}
        {state === "lost" && <span className="text-red-300">Boom. Try again?</span>}
        {state !== "play" && <button onClick={() => reset()} className="btn-secondary h-8"><Icon name="replay" size={16} />New board</button>}
      </div>
    </div>
  );
}
