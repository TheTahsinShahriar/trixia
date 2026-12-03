import Link from "next/link";
import { GAMES } from "@/games/registry";
import { JoinRoom } from "@/components/JoinRoom";

export default function Home() {
  const versus = GAMES.filter((g) => g.kind === "versus");
  const puzzles = GAMES.filter((g) => g.kind === "puzzle");
  return (
    <div className="flex flex-col gap-12">
      <section className="text-center flex flex-col items-center gap-4 pt-6">
        <span className="text-xs uppercase tracking-widest text-sky-300/80">Free · Open source · No ads · No sign-up</span>
        <h1 className="text-4xl sm:text-6xl font-black tracking-tight">Classic games, <span className="bg-gradient-to-r from-sky-400 to-fuchsia-400 bg-clip-text text-transparent">with friends.</span></h1>
        <p className="text-slate-400 max-w-xl">Play against the computer, pass and play on one device, or share a room code and play online. One room works for every game.</p>
        <JoinRoom />
      </section>
      <Grid title="Board games" games={versus} />
      <Grid title="Puzzles" games={puzzles} />
    </div>
  );
}

function Grid({ title, games }: { title: string; games: typeof GAMES }) {
  return (
    <section>
      <h2 className="text-lg font-bold mb-4 text-slate-300">{title}</h2>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {games.map((g) => (
          <Link key={g.id} href={`/play/${g.id}`} className="group rounded-2xl overflow-hidden bg-white/5 hover:bg-white/10 border border-white/5 transition hover:-translate-y-1">
            <div className={`aspect-[4/3] bg-gradient-to-br ${g.gradient} flex items-center justify-center text-6xl group-hover:scale-105 transition`}>{g.emoji}</div>
            <div className="p-3">
              <div className="font-bold">{g.name}</div>
              <div className="text-xs text-slate-400">{g.tagline}</div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
