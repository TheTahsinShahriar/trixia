import { GAMES, GROUPS, gamesIn } from "@/games/registry";
import { JoinRoom } from "@/components/JoinRoom";
import { GameGrid } from "@/components/GameGrid";
import { GameIcon } from "@/components/GameIcon";
import { Icon } from "@/components/Icon";
import { ContinuePlaying, FeaturedGame } from "@/components/HomeLive";

// One representative icon per genre for the jump links.
const GROUP_ICON: Record<string, string> = { strategy: "chess", family: "ludo", card: "last-card", paper: "tic-tac-toe", dice: "yacht", puzzle: "sudoku" };
const anchor = (id: string) => (id === "puzzle" ? "puzzles" : id);

const WAYS = [
  { icon: "smart_toy", title: "Against the computer", text: "Every game has a computer opponent. Pick your side and play right away." },
  { icon: "group", title: "On one device", text: "Pass and play with the people next to you. Card games hide each hand until it's that player's turn." },
  { icon: "public", title: "Online with friends", text: "Open a room, share the code, and play anything together. Chat, @mention and poke built in." },
];

export default function Home() {
  const versus = GAMES.filter((g) => g.kind === "versus").length;
  const puzzles = GAMES.length - versus;
  return (
    <>
      <section className="relative border-b border-line overflow-hidden">
        <div className="absolute inset-0 grid-bg pointer-events-none" />
        <div className="relative max-w-6xl mx-auto px-6 pt-20 sm:pt-24 pb-14 sm:pb-16 flex flex-col items-center text-center gap-6">
          <span className="fade-up inline-flex items-center gap-2 h-7 px-3 rounded-full border border-line text-xs text-muted">
            <Icon name="local_cafe" size={16} className="text-amber-400" fill /> Free, open source, and no sign-up
          </span>
          <h1 className="fade-up text-5xl sm:text-7xl font-semibold tracking-[-0.045em] leading-[0.98]" style={{ animationDelay: "60ms" }}>
            Your place.<br />Your people.<br /><span className="text-muted">Your games.</span>
          </h1>
          <p className="fade-up text-muted text-lg max-w-xl" style={{ animationDelay: "120ms" }}>
            {versus} games to play together and {puzzles} puzzles to play alone, from chess to card games. Play the computer, pass the device around, or open a room for your friends.
          </p>
          <div className="fade-up mt-2" style={{ animationDelay: "180ms" }}><JoinRoom /></div>

          {/* Jump to a genre. */}
          <nav aria-label="Game genres" className="fade-up mt-6 flex flex-wrap justify-center gap-2" style={{ animationDelay: "240ms" }}>
            {GROUPS.map((g) => (
              <a key={g.id} href={`#${anchor(g.id)}`}
                className="group h-10 pl-2.5 pr-3.5 rounded-full border border-line bg-bg/60 backdrop-blur flex items-center gap-2 text-sm text-muted hover:text-fg hover:border-line-strong transition-colors">
                <GameIcon id={GROUP_ICON[g.id]} size={17} className="opacity-70 group-hover:opacity-100 transition-opacity" />
                {g.title}
                <span className="text-xs text-faint tabular-nums">{gamesIn(g.id).length}</span>
              </a>
            ))}
          </nav>
        </div>
      </section>

      {/* Three ways to play: no cards, just columns divided by hairlines. */}
      <section className="border-b border-line">
        <div className="max-w-6xl mx-auto grid sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-line">
          {WAYS.map((w, i) => (
            <div key={w.title} className="px-6 py-8 flex gap-4 fade-up" style={{ animationDelay: `${300 + i * 60}ms` }}>
              <Icon name={w.icon} size={22} className="text-muted mt-0.5" />
              <div>
                <h2 className="font-medium">{w.title}</h2>
                <p className="text-sm text-muted mt-1 leading-relaxed">{w.text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-6 py-16 flex flex-col gap-16">
        <ContinuePlaying />
        <FeaturedGame />
        {GROUPS.map((g) => <GameGrid key={g.id} id={anchor(g.id)} title={g.title} desc={g.desc} games={gamesIn(g.id)} />)}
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
