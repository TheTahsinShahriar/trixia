import Link from "next/link";
import { GAMES } from "@/games/registry";
import { Logo } from "./Logo";
import { Icon } from "./Icon";

const REPO = "https://github.com/TheTahsinShahriar/trixia";

const COLUMNS: { title: string; links: [string, string][] }[] = [
  { title: "Play", links: [["Games", "/games"], ["Puzzles", "/puzzles"], ["Profile", "/profile"]] },
  { title: "Friends", links: [["Online rooms", "/friends"], ["Play nearby", "/local"]] },
  { title: "Project", links: [["Source code", REPO], ["Report a bug", `${REPO}/issues`], ["MIT licence", `${REPO}/blob/main/LICENSE`]] },
];

/** Site footer for the browsing pages (not shown on game pages, where the board needs the room). */
export function Footer() {
  const versus = GAMES.filter((g) => g.kind === "versus").length;
  return (
    <footer className="border-t border-line mt-8">
      <div className="max-w-6xl mx-auto px-6 py-12 grid grid-cols-3 gap-x-6 gap-y-10 sm:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div className="col-span-3 sm:col-span-1 flex flex-col gap-3 max-w-xs">
          <Link href="/" className="flex items-center gap-2.5 font-semibold tracking-tight">
            <Logo className="w-[22px] h-[22px]" />Trixia <span className="text-muted font-normal -ml-1">Café</span>
          </Link>
          <p className="text-sm text-muted leading-relaxed">
            {versus} games and {GAMES.length - versus} puzzles, free and open source. No accounts, no ads. Install it from your browser to play offline.
          </p>
        </div>
        {COLUMNS.map((c) => (
          <nav key={c.title} aria-label={c.title} className="flex flex-col gap-2.5 text-sm">
            <span className="label pb-1">{c.title}</span>
            {c.links.map(([label, href]) => href.startsWith("http")
              ? <a key={label} href={href} target="_blank" rel="noreferrer" className="text-muted hover:text-fg transition-colors w-fit flex items-center gap-1">{label}<Icon name="north_east" size={13} className="text-faint" /></a>
              : <Link key={label} href={href} className="text-muted hover:text-fg transition-colors w-fit">{label}</Link>)}
          </nav>
        ))}
      </div>
      <div className="border-t border-line">
        <div className="max-w-6xl mx-auto px-6 h-12 flex items-center justify-between text-xs text-faint">
          <span>Trixia Café · MIT licence</span>
          <span className="flex items-center gap-1.5"><Icon name="local_cafe" size={14} className="text-amber-400/80" fill />Made for game nights</span>
        </div>
      </div>
    </footer>
  );
}
