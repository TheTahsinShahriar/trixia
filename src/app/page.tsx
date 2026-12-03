import { GAMES } from "@/games/registry";
import { JoinRoom } from "@/components/JoinRoom";
import { GameGrid } from "@/components/GameGrid";
import { Icon } from "@/components/Icon";

export default function Home() {
  return (
    <>
      <section className="relative border-b border-line overflow-hidden">
        <div className="absolute inset-0 grid-bg pointer-events-none" />
        <div className="relative max-w-6xl mx-auto px-6 pt-24 pb-20 flex flex-col items-center text-center gap-6">
          <span className="fade-up inline-flex items-center gap-2 h-7 px-3 rounded-full border border-line text-xs text-muted">
            <Icon name="local_cafe" size={16} className="text-amber-400" fill /> Free, open source, and no sign-up
          </span>
          <h1 className="fade-up text-5xl sm:text-7xl font-semibold tracking-[-0.045em] leading-[0.98]" style={{ animationDelay: "60ms" }}>
            Your place.<br />Your people.<br /><span className="text-muted">Your games.</span>
          </h1>
          <p className="fade-up text-muted text-lg max-w-xl" style={{ animationDelay: "120ms" }}>
            Ten classic board games and puzzles. Play the computer, pass the device around, or open a room for your friends. One code works for every game.
          </p>
          <div className="fade-up mt-2" style={{ animationDelay: "180ms" }}><JoinRoom /></div>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-6 py-16 flex flex-col gap-16">
        <GameGrid id="board" title="Board games" desc="Play the computer, pass and play, or play online." games={GAMES.filter((g) => g.kind === "versus")} />
        <GameGrid id="puzzles" title="Puzzles" desc="Single-player, with fresh puzzles every time." games={GAMES.filter((g) => g.kind === "puzzle")} />
      </div>
      <footer className="border-t border-line">
        <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between text-sm text-faint">
          <span>Trixia Café · MIT licensed</span>
          <a className="hover:text-fg transition-colors flex items-center gap-1.5" href="https://github.com/TheTahsinShahriar/trixia"><Icon name="code" size={16} />Source on GitHub</a>
        </div>
      </footer>
    </>
  );
}
