"use client";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { GAMES, gameMeta } from "@/games/registry";
import { GameIcon } from "./GameIcon";
import { GameArt } from "./GameArt";
import { Icon } from "./Icon";

// The parts of the home page that depend on you and the day: matches in progress on this device,
// and a featured game that changes daily. Read from the browser only, so the rest of the page stays static.

const PREFIX = "trixia:match:";
const subscribe = (cb: () => void) => { window.addEventListener("storage", cb); return () => window.removeEventListener("storage", cb); };
/** Saved match keys as one string, so the snapshot is stable between reads. */
const savedKeys = () => Object.keys(localStorage).filter((k) => k.startsWith(PREFIX)).sort().join("\n");
const today = () => new Date().toDateString();

type Saved = { id: string; name: string; mode: "ai" | "local"; players: number; side: number; href: string };
function parse(key: string): Saved | null {
  // trixia:match:<game>:<mode>:<players>[:s<side>]
  const [game, mode, players, side] = key.slice(PREFIX.length).split(":");
  const meta = gameMeta(game);
  if (!meta || (mode !== "ai" && mode !== "local")) return null;
  const s = side?.startsWith("s") ? Number(side.slice(1)) : 0;
  return { id: game, name: meta.name, mode, players: Number(players), side: s, href: `/play/${game}?mode=${mode}&players=${players}${s ? `&side=${s}` : ""}` };
}

export function ContinuePlaying() {
  const keys = useSyncExternalStore(subscribe, savedKeys, () => "");
  const saved = keys ? keys.split("\n").map(parse).filter((x): x is Saved => !!x).slice(0, 8) : [];
  if (!saved.length) return null;
  return (
    <section className="fade-up">
      <div className="flex items-end justify-between mb-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Jump back in</h2>
          <p className="text-muted text-sm mt-1">Games you haven&apos;t finished on this device.</p>
        </div>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
        {saved.map((s) => (
          <Link key={s.href} href={s.href}
            className="group shrink-0 h-14 pl-3 pr-4 rounded-xl border border-line hover:border-line-strong hover:bg-white/[0.03] flex items-center gap-3 transition-colors">
            <GameIcon id={s.id} size={22} className="text-muted group-hover:text-fg transition-colors" />
            <span className="flex flex-col leading-tight">
              <span className="text-sm font-medium">{s.name}</span>
              <span className="text-xs text-faint">{s.mode === "ai" ? "vs Computer" : "Same device"}{s.players > 2 ? ` · ${s.players} players` : ""}</span>
            </span>
            <Icon name="play_arrow" size={18} className="text-faint group-hover:text-fg ml-1 transition-colors" fill />
          </Link>
        ))}
      </div>
    </section>
  );
}

/** A game picked by the date, the same for everyone that day. */
export function FeaturedGame() {
  const day = useSyncExternalStore(() => () => {}, today, () => "");
  if (!day) return <div className="h-[132px]" aria-hidden />;
  let h = 0;
  for (const ch of day) h = (h * 31 + ch.charCodeAt(0)) | 0;
  const pool = GAMES.filter((g) => g.kind === "versus");
  const g = pool[Math.abs(h) % pool.length];
  return (
    <Link href={`/play/${g.id}`} className="group fade-up flex items-center gap-5 sm:gap-8 rounded-2xl border border-line hover:border-line-strong px-4 sm:px-6 py-3 transition-colors">
      <GameArt id={g.id} className="w-36 sm:w-44 h-auto shrink-0 transition-transform duration-300 group-hover:scale-[1.04]" />
      <div className="min-w-0 flex-1">
        <div className="text-xs text-faint flex items-center gap-1.5"><Icon name="today" size={14} />Game of the day</div>
        <div className="text-xl font-semibold tracking-tight mt-1">{g.name}</div>
        <div className="text-sm text-muted mt-0.5">{g.tagline}</div>
      </div>
      <Icon name="arrow_forward" className="text-faint group-hover:text-fg group-hover:translate-x-0.5 transition hidden sm:block" />
    </Link>
  );
}
