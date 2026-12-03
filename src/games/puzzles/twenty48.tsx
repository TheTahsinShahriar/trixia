"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { play } from "@/lib/sound";
import { Icon } from "@/components/Icon";

// 2048: slide tiles; equal tiles merge. Tiles keep their ids so they glide to new spots;
// a merged-away tile slides into its partner and then disappears.
type Tile = { id: number; v: number; r: number; c: number; gone?: boolean; born?: boolean; merged?: boolean };
const N = 4;
let nextId = 1;

function spawn(tiles: Tile[]): Tile[] {
  const used = new Set(tiles.filter((t) => !t.gone).map((t) => t.r * N + t.c));
  const free = [...Array(N * N).keys()].filter((i) => !used.has(i));
  if (!free.length) return tiles;
  const i = free[Math.floor(Math.random() * free.length)];
  return [...tiles, { id: nextId++, v: Math.random() < 0.9 ? 2 : 4, r: Math.floor(i / N), c: i % N, born: true }];
}
const fresh = () => spawn(spawn([]));

function slide(tiles: Tile[], dir: "left" | "right" | "up" | "down"): { tiles: Tile[]; gained: number; moved: boolean } {
  const live = tiles.filter((t) => !t.gone).map((t) => ({ ...t, born: false, merged: false }));
  const out: Tile[] = [];
  let gained = 0, moved = false;
  for (let line = 0; line < N; line++) {
    // Tiles in this row/column, ordered from the edge they slide toward.
    const inLine = live.filter((t) => (dir === "left" || dir === "right" ? t.r === line : t.c === line))
      .sort((a, b) => (dir === "left" ? a.c - b.c : dir === "right" ? b.c - a.c : dir === "up" ? a.r - b.r : b.r - a.r));
    let slot = 0, prev: Tile | null = null;
    for (const t of inLine) {
      const place = (k: number) => {
        const pos = dir === "left" ? { r: line, c: k } : dir === "right" ? { r: line, c: N - 1 - k } : dir === "up" ? { r: k, c: line } : { r: N - 1 - k, c: line };
        return pos;
      };
      if (prev && prev.v === t.v && !prev.merged) {
        const pos = place(slot - 1);
        prev.v *= 2; prev.merged = true; gained += prev.v;
        out.push({ ...t, ...pos, gone: true });
        moved = true;
        prev = null;
        continue;
      }
      const pos = place(slot++);
      if (pos.r !== t.r || pos.c !== t.c) moved = true;
      const nt = { ...t, ...pos };
      out.push(nt);
      prev = nt;
    }
  }
  return { tiles: out, gained, moved };
}

const canMove = (tiles: Tile[]) => (["left", "right", "up", "down"] as const).some((d) => slide(tiles, d).moved);

// Dark-friendly ramp: cool greys for small tiles warming to amber and red for big ones.
const COLOR: Record<number, [string, string]> = {
  2: ["#2b3036", "#d9dee4"], 4: ["#343b44", "#e6e8eb"], 8: ["#3a58b0", "#fff"], 16: ["#4b6fd6", "#fff"], 32: ["#2c7d57", "#fff"],
  64: ["#3a9f6f", "#fff"], 128: ["#c18526", "#fff"], 256: ["#e9a93c", "#1f2328"], 512: ["#b5413f", "#fff"], 1024: ["#dc5350", "#fff"], 2048: ["#f4c25a", "#1f2328"],
};

export default function Twenty48({ onWin }: { onWin: () => void }) {
  const [tiles, setTiles] = useState<Tile[]>(fresh);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [won, setWon] = useState(false);
  const over = !canMove(tiles);
  const start = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => { queueMicrotask(() => setBest(Number(localStorage.getItem("trixia.2048.best") ?? 0))); }, []);

  const move = useCallback((dir: "left" | "right" | "up" | "down") => {
    const r = slide(tiles, dir);
    if (!r.moved) return;
    play(r.gained ? "place" : "slide", 0.35);
    const next = spawn(r.tiles), ns = score + r.gained;
    setTiles(next);
    setScore(ns);
    if (ns > best) { setBest(ns); localStorage.setItem("trixia.2048.best", String(ns)); }
    if (!won && next.some((t) => !t.gone && t.v >= 2048)) { setWon(true); onWin(); play("win", 0.5); }
  }, [tiles, score, best, won, onWin]);

  useEffect(() => {
    const keys: Record<string, "left" | "right" | "up" | "down"> = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down", a: "left", d: "right", w: "up", s: "down" };
    const onKey = (e: KeyboardEvent) => { const d = keys[e.key]; if (d) { e.preventDefault(); move(d); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [move]);

  const restart = () => { setTiles(fresh()); setScore(0); setWon(false); };
  const cell = 100 / N;

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex items-center gap-3 text-sm">
        <span className="h-8 px-3 rounded-md border border-line flex items-center gap-2"><span className="text-muted">Score</span><span key={score} className="font-mono anim-land">{score}</span></span>
        <span className="h-8 px-3 rounded-md border border-line flex items-center gap-2"><span className="text-muted">Best</span><span className="font-mono">{best}</span></span>
        <button onClick={restart} className="btn-secondary h-8"><Icon name="replay" size={16} />New game</button>
      </div>
      <div className="relative w-[min(100cqw,calc(100cqh-110px),460px)] aspect-square rounded-xl bg-[#16191d] border border-line-strong touch-none select-none"
        onPointerDown={(e) => { start.current = { x: e.clientX, y: e.clientY }; }}
        onPointerUp={(e) => {
          const s = start.current; start.current = null;
          if (!s) return;
          const dx = e.clientX - s.x, dy = e.clientY - s.y;
          if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
          move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up");
        }}>
        {[...Array(N * N)].map((_, i) => (
          <div key={i} className="absolute rounded-lg bg-white/[0.03]" style={{ width: `calc(${cell}% - 10px)`, height: `calc(${cell}% - 10px)`, left: `calc(${(i % N) * cell}% + 5px)`, top: `calc(${Math.floor(i / N) * cell}% + 5px)` }} />
        ))}
        {tiles.map((t) => {
          const [bg, fg] = COLOR[t.v] ?? ["#f4c25a", "#1f2328"];
          return (
            <div key={t.id} className={`absolute transition-[left,top] duration-100 ease-out ${t.gone ? "z-0" : "z-10"}`}
              style={{ width: `calc(${cell}% - 10px)`, height: `calc(${cell}% - 10px)`, left: `calc(${t.c * cell}% + 5px)`, top: `calc(${t.r * cell}% + 5px)` }}>
              <div key={t.v} className={`w-full h-full rounded-lg flex items-center justify-center font-semibold tabular-nums ${t.born ? "fade-up" : t.merged ? "anim-land" : ""}`}
                style={{ background: bg, color: fg, fontSize: t.v >= 1024 ? "min(7cqw, 28px)" : t.v >= 128 ? "min(8.5cqw, 34px)" : "min(10cqw, 40px)" }}>
                {t.v}
              </div>
            </div>
          );
        })}
        {over && (
          <div className="absolute inset-0 z-20 rounded-xl bg-bg/70 backdrop-blur-[2px] flex flex-col items-center justify-center gap-3 fade-up">
            <div className="text-xl font-semibold">No more moves</div>
            <button onClick={restart} className="btn-primary"><Icon name="replay" size={18} />Try again</button>
          </div>
        )}
      </div>
      <p className="text-sm text-muted h-5">{won ? "You made 2048! Keep going for a bigger tile." : "Swipe or use the arrow keys. Reach 2048."}</p>
    </div>
  );
}
