import Link from "next/link";
import type { GameMeta } from "@/games/registry";
import { GameArt } from "./GameArt";
import { Icon } from "./Icon";

export function GameGrid({ id, title, desc, games }: { id?: string; title: string; desc: string; games: GameMeta[] }) {
  return (
    <section id={id} className="scroll-mt-20">
      <div className="flex items-end justify-between mb-6">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">{title}</h2>
          <p className="text-muted text-sm mt-1">{desc}</p>
        </div>
        <span className="label hidden sm:block">{games.length} games</span>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-px bg-line border border-line rounded-xl overflow-hidden">
        {games.map((g) => (
          <Link key={g.id} href={`/play/${g.id}`} className="group bg-bg hover:bg-surface transition-colors p-3 sm:p-5 flex flex-col gap-3 sm:gap-4">
            <div className="rounded-lg border border-line bg-surface group-hover:border-line-strong transition-colors overflow-hidden">
              <GameArt id={g.id} className="w-full h-auto transition-transform duration-300 group-hover:scale-[1.04]" />
            </div>
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-medium">{g.name}</div>
                <div className="text-xs sm:text-sm text-muted">{g.tagline}</div>
              </div>
              <Icon name="arrow_forward" className="hidden sm:block text-faint group-hover:text-fg group-hover:translate-x-0.5 transition" />
            </div>
            <div className="hidden sm:flex gap-1.5 mt-auto">
              {(g.kind === "versus" ? [g.players![0] === g.players![1] ? `${g.players![0]}P` : `${g.players![0]}–${g.players![1]}P`, "AI", "Online"] : ["Solo"]).map((t) => (
                <span key={t} className="font-mono text-[10px] uppercase tracking-wider text-faint border border-line rounded px-1.5 py-0.5">{t}</span>
              ))}
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
