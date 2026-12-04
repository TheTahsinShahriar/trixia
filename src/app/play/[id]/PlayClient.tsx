"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { GROUPS, gameMeta, groupOf } from "@/games/registry";
import { JoinRoom } from "@/components/JoinRoom";
import { GameStage } from "@/components/GameStage";
import { GameArt } from "@/components/GameArt";
import { GameIcon } from "@/components/GameIcon";
import { reward } from "@/lib/profile";
import { Icon } from "@/components/Icon";
import { RulesBody } from "@/components/HowToPlay";
import { RULES } from "@/games/rules";

// Puzzles shuffle on mount, so they render only in the browser.
const Sudoku = dynamic(() => import("@/games/puzzles/sudoku"), { ssr: false });
const BallSort = dynamic(() => import("@/games/puzzles/ballsort"), { ssr: false });
const TileShift = dynamic(() => import("@/games/puzzles/tileshift"), { ssr: false });
const Minesweeper = dynamic(() => import("@/games/puzzles/minesweeper"), { ssr: false });
const Twenty48 = dynamic(() => import("@/games/puzzles/twenty48"), { ssr: false });
const Solitaire = dynamic(() => import("@/games/puzzles/solitaire"), { ssr: false });
const WordGuess = dynamic(() => import("@/games/puzzles/wordguess"), { ssr: false });
const Nonogram = dynamic(() => import("@/games/puzzles/nonogram"), { ssr: false });
const LightsOut = dynamic(() => import("@/games/puzzles/lightsout"), { ssr: false });
const CodeBreaker = dynamic(() => import("@/games/puzzles/codebreaker"), { ssr: false });
// A match deals at random and resumes from this browser's saved game, so it renders only in the browser.
const LocalMatch = dynamic(() => import("@/components/LocalMatch").then((m) => m.LocalMatch), { ssr: false });
const PUZZLES = {
  sudoku: Sudoku, "ball-sort": BallSort, "tile-shift": TileShift, minesweeper: Minesweeper, "2048": Twenty48,
  solitaire: Solitaire, "word-guess": WordGuess, nonograms: Nonogram, "lights-out": LightsOut, "code-breaker": CodeBreaker,
} as const;

// Two-player games let you pick your side against the computer. Seat 0 always moves first.
const SIDES: Record<string, [string, string]> = {
  chess: ["White", "Black"], checkers: ["Light", "Dark"], draughts: ["Light", "Dark"], carrom: ["White", "Black"], reversi: ["Black", "White"], gomoku: ["Black", "White"], morris: ["White", "Black"],
};

// Last Card plays one of four versions, picked here before the match starts.
const VERSIONS = [["classic", "Classic"], ["merciless", "Merciless"], ["flip", "Flip"], ["allwild", "All Wild"]] as const;

export function PlayClient({ id }: { id: string }) {
  const meta = gameMeta(id)!;
  const group = GROUPS.find((g) => g.id === groupOf(meta))!;
  // `?mode=ai&players=4&side=1` jumps straight back into a saved match (the home page links here).
  const q = useSearchParams();
  const qMode = q.get("mode"), qPlayers = Number(q.get("players")), qSide = Number(q.get("side"));
  const resume = (qMode === "ai" || qMode === "local") && meta.kind === "versus";
  const router = useRouter();
  const [mode, setMode] = useState<null | "ai" | "local">(resume ? (qMode as "ai" | "local") : null);
  const [players, setPlayers] = useState(resume && meta.players && qPlayers >= meta.players[0] && qPlayers <= meta.players[1] ? qPlayers : meta.players?.[0] ?? 2);
  const [round, setRound] = useState(0);
  const [version, setVersion] = useState<string>(() => (VERSIONS.some(([v]) => v === q.get("version")) ? q.get("version")! : "classic"));
  const [side, setSide] = useState(resume && (qSide === 0 || qSide === 1) ? qSide : 0);
  const sides = meta.players?.[1] === 2 ? SIDES[id] ?? ["Go first", "Go second"] : null;
  const Puzzle = PUZZLES[id as keyof typeof PUZZLES];
  const start = (m: "ai" | "local") => { setMode(m); setRound((r) => r + 1); };

  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-6 py-4 sm:py-6 flex flex-col gap-4">
      <div className="flex items-center gap-2 text-sm text-muted">
        <Link href={group.href} className="hover:text-fg transition-colors">{group.title}</Link>
        <Icon name="chevron_right" size={16} className="text-faint" />
        <span className="text-fg flex items-center gap-1.5"><GameIcon id={id} size={16} />{meta.name}</span>
      </div>

      {Puzzle ? (
        <GameStage title={meta.name} rules={{ id, name: meta.name }} onBack={() => router.push(group.href)}><Puzzle onWin={() => reward(true, 20)} /></GameStage>
      ) : mode ? (
        <GameStage onBack={() => setMode(null)} rules={{ id, name: meta.name }} title={<>{meta.name} <span className="text-faint font-normal">· {id === "last-card" && `${VERSIONS.find(([v]) => v === version)![1]} · `}{mode === "ai" ? "vs Computer" : "Same device"}</span></>}
          toolbar={<button onClick={() => setMode(null)} title="Change mode" aria-label="Change mode" className="h-9 sm:h-8 min-w-9 px-2 sm:px-3 justify-center rounded-lg sm:rounded-md border border-line active:scale-90 text-sm text-muted hover:text-fg hover:bg-white/5 flex items-center gap-1.5 whitespace-nowrap transition-colors"><Icon name="tune" size={18} /><span className="hidden sm:inline">Change mode</span></button>}>
          <LocalMatch key={`${mode}${players}${side}${version}${round}`} gameId={id} mode={mode} players={players} setup={id === "last-card" ? { setup: version } : undefined} side={mode === "ai" && sides ? side : 0} />
        </GameStage>
      ) : (
        <div className="grid lg:grid-cols-[1fr_1fr] gap-8 lg:gap-14 items-center py-4 lg:py-10">
          <div className="flex flex-col gap-6">
            <GameArt id={id} className="w-full max-w-md h-auto -ml-2" />
            <div>
              <h1 className="text-4xl sm:text-5xl font-semibold tracking-[-0.04em]">{meta.name}</h1>
              <p className="text-muted mt-2 text-lg">{meta.tagline}</p>
            </div>
          </div>
          <div className="flex flex-col">
            {id === "last-card" && (
              <div className="flex items-center justify-between gap-3 pb-5">
                <span className="text-sm text-muted">Version</span>
                <div className="flex flex-wrap rounded-md border border-line overflow-hidden">
                  {VERSIONS.map(([v, label]) => (
                    <button key={v} onClick={() => setVersion(v)} className={`h-8 px-3 text-sm transition-colors ${v === version ? "bg-white text-black" : "text-muted hover:bg-white/5"}`}>{label}</button>
                  ))}
                </div>
              </div>
            )}
            {meta.players && meta.players[1] > meta.players[0] && (
              <div className="flex items-center justify-between pb-5">
                <span className="text-sm text-muted">Players</span>
                <div className="flex rounded-md border border-line overflow-hidden">
                  {[...Array(meta.players[1] - meta.players[0] + 1)].map((_, i) => {
                    const n = meta.players![0] + i;
                    return <button key={n} onClick={() => setPlayers(n)} className={`w-10 h-8 text-sm font-mono ${n === players ? "bg-white text-black" : "text-muted hover:bg-white/5"}`}>{n}</button>;
                  })}
                </div>
              </div>
            )}
            {sides && (
              <div className="flex items-center justify-between pb-5">
                <span className="text-sm text-muted">Play as <span className="text-faint">· vs Computer</span></span>
                <div className="flex rounded-md border border-line overflow-hidden">
                  {sides.map((label, i) => (
                    <button key={label} onClick={() => setSide(i)} className={`h-8 px-3 text-sm transition-colors ${i === side ? "bg-white text-black" : "text-muted hover:bg-white/5"}`}>{label}</button>
                  ))}
                </div>
              </div>
            )}
            <div className="divide-y divide-line border-y border-line">
              <Mode title="vs Computer" text="Play against the computer." onClick={() => start("ai")} icon="smart_toy" />
              <Mode title="Same device" text="Pass and play with a friend next to you." onClick={() => start("local")} icon="group" />
              <div className="py-5 flex flex-col gap-4">
                <div className="flex items-center gap-4">
                  <span className="w-10 h-10 rounded-lg bg-white/[0.04] flex items-center justify-center text-muted"><Icon name="public" /></span>
                  <span>
                    <span className="block font-medium">Online with friends</span>
                    <span className="block text-sm text-muted">Create a private room and share the code.</span>
                  </span>
                </div>
                <JoinRoom game={id} />
              </div>
            </div>
          </div>
        </div>
      )}
      {!mode && RULES[id] && (
        <section className="border-t border-line pt-10 pb-6 grid lg:grid-cols-[1fr_1fr] gap-8 lg:gap-14">
          <div>
            <h2 className="text-2xl font-semibold tracking-[-0.03em]">How to play</h2>
            <p className="text-muted mt-2">The rules as this version plays them.</p>
          </div>
          <RulesBody id={id} />
        </section>
      )}
    </div>
  );
}

function Mode({ title, text, icon, onClick }: { title: string; text: string; icon: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="group w-full py-5 flex items-center gap-4 text-left">
      <span className="w-10 h-10 rounded-lg bg-white/[0.04] group-hover:bg-white/[0.08] flex items-center justify-center text-muted group-hover:text-fg transition-colors">
        <Icon name={icon} />
      </span>
      <span className="flex-1">
        <span className="block font-medium">{title}</span>
        <span className="block text-sm text-muted">{text}</span>
      </span>
      <Icon name="arrow_forward" className="text-faint group-hover:text-fg group-hover:translate-x-0.5 transition" />
    </button>
  );
}
