import { GROUPS, gamesIn } from "@/games/registry";
import { Footer } from "@/components/Footer";
import { GameGrid } from "@/components/GameGrid";

export const metadata = { title: "Games", description: "Board games, card games and dice games: Chess, Ludo, Carrom, Last Card, Hearts, Spades, Yacht and more. Play the computer, pass and play, or online or nearby with friends.", alternates: { canonical: "/games" } };

export default function Page() {
  return (
    <>
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12 flex flex-col gap-16">
      {GROUPS.filter((g) => g.id !== "puzzle").map((g) => <GameGrid key={g.id} id={g.id} title={g.title} desc={g.desc} games={gamesIn(g.id)} />)}
    </div>
      <Footer />
    </>
  );
}
