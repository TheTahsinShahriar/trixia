"use client";
import Link from "next/link";
import { useState } from "react";
import { gameMeta } from "@/games/registry";
import { LocalMatch } from "@/components/LocalMatch";
import { JoinRoom } from "@/components/JoinRoom";
import { reward } from "@/lib/profile";
import dynamic from "next/dynamic";

// Puzzles shuffle on mount, so they render only in the browser.
const Sudoku = dynamic(() => import("@/games/puzzles/sudoku"), { ssr: false });
const BallSort = dynamic(() => import("@/games/puzzles/ballsort"), { ssr: false });
const TileShift = dynamic(() => import("@/games/puzzles/tileshift"), { ssr: false });

const PUZZLES = { sudoku: Sudoku, "ball-sort": BallSort, "tile-shift": TileShift } as const;

export function PlayClient({ id }: { id: string }) {
  const meta = gameMeta(id)!;
  const [mode, setMode] = useState<null | "ai" | "local">(null);
  const [players, setPlayers] = useState(meta.players?.[0] ?? 2);
  const [round, setRound] = useState(0);

  const Puzzle = PUZZLES[id as keyof typeof PUZZLES];
  return (
    <div className="flex flex-col items-center gap-6">
      <div className="flex items-center gap-3 w-full">
        <Link href="/" className="text-slate-400 hover:text-white">← Games</Link>
        <h1 className="text-2xl font-black mx-auto">{meta.emoji} {meta.name}</h1>
        {mode && <button onClick={() => setMode(null)} className="text-slate-400 hover:text-white text-sm">Change mode</button>}
      </div>

      {Puzzle ? <Puzzle onWin={() => reward(true, 20)} /> : mode ? (
        <LocalMatch key={`${mode}${players}${round}`} gameId={id} mode={mode} players={players} />
      ) : (
        <div className="flex flex-col items-center gap-6 mt-4">
          {meta.players && meta.players[1] > meta.players[0] && (
            <div className="flex gap-2 items-center">
              <span className="text-sm text-slate-400">Players</span>
              {[...Array(meta.players[1] - meta.players[0] + 1)].map((_, i) => {
                const n = meta.players![0] + i;
                return <button key={n} onClick={() => setPlayers(n)} className={`w-10 h-10 rounded-lg font-bold ${n === players ? "bg-sky-500" : "bg-white/10"}`}>{n}</button>;
              })}
            </div>
          )}
          <div className="grid sm:grid-cols-3 gap-4 w-full max-w-3xl">
            <ModeCard emoji="🤖" title="vs Computer" text="Practice against the AI" onClick={() => { setMode("ai"); setRound((r) => r + 1); }} />
            <ModeCard emoji="👥" title="Same device" text="Pass and play with a friend" onClick={() => { setMode("local"); setRound((r) => r + 1); }} />
            <div className="rounded-2xl bg-white/5 border border-white/10 p-5 flex flex-col items-center gap-3 text-center">
              <div className="text-4xl">🌐</div>
              <div className="font-bold">Online</div>
              <div className="text-sm text-slate-400">Share a code with friends</div>
              <JoinRoom game={id} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ModeCard({ emoji, title, text, onClick }: { emoji: string; title: string; text: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 p-5 flex flex-col items-center gap-2 transition hover:-translate-y-1">
      <div className="text-4xl">{emoji}</div>
      <div className="font-bold">{title}</div>
      <div className="text-sm text-slate-400">{text}</div>
    </button>
  );
}
