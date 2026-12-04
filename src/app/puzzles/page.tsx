import { GAMES } from "@/games/registry";
import { Footer } from "@/components/Footer";
import { GameGrid } from "@/components/GameGrid";

export const metadata = { title: "Puzzles", description: "Sudoku, Minesweeper, 2048, Solitaire, Nonograms, Ball Sort, word puzzles and more. Free, no sign-up.", alternates: { canonical: "/puzzles" } };

export default function Page() {
  return (
    <>
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <GameGrid title="Puzzles" desc="Single-player, with fresh puzzles every time." games={GAMES.filter((g) => g.kind === "puzzle")} />
    </div>
      <Footer />
    </>
  );
}
