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
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-x-4 sm:gap-x-6 gap-y-8 sm:gap-y-10">
        {games.map((g) => (
          <Link key={g.id} href={`/play/${g.id}`} className="group flex flex-col gap-3">
            <div className="rounded-xl bg-surface ring-1 ring-line group-hover:ring-line-strong group-hover:bg-raised transition overflow-hidden">
              <GameArt id={g.id} className="w-full h-auto transition-transform duration-300 group-hover:scale-[1.04]" />
            </div>
            <div className="px-0.5">
              <div className="flex items-center gap-1.5 font-medium">
                {g.name}
                <Icon name="arrow_forward" size={16} className="text-faint opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition" />
              </div>
              <div className="text-xs sm:text-sm text-muted mt-0.5">{g.tagline}</div>
              <div className="hidden sm:block font-mono text-[11px] uppercase tracking-wider text-faint mt-2">
                {g.kind === "versus" ? `${g.players![0] === g.players![1] ? g.players![0] : `${g.players![0]}–${g.players![1]}`} players · AI · Online` : "Solo"}
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
