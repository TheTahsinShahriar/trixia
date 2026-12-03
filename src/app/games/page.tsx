import { GAMES } from "@/games/registry";
import { GameGrid } from "@/components/GameGrid";

export const metadata = { title: "Board games", description: "Chess, Ludo, Carrom, Last Card, Chinese Checkers, Yacht and more. Play the computer, pass and play, or online with friends.", alternates: { canonical: "/games" } };

export default function Page() {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <GameGrid title="Board games" desc="Play the computer, pass and play, or play online." games={GAMES.filter((g) => g.kind === "versus")} />
    </div>
  );
}
