import type { IconType } from "react-icons";
import { GiChessKnight, GiTwoCoins, GiCrownCoin, GiRollingDices, GiPoolTriangle, GiAbacus, GiTicTacToe, GiPuzzle, GiTestTubes, GiCubes, GiSnake, GiCardPlay, GiStonePile, GiStoneSphere, GiSquare } from "react-icons/gi";

// Icons by game-icons.net (CC BY 3.0), via react-icons.
const ICONS: Record<string, IconType> = {
  chess: GiChessKnight,
  checkers: GiTwoCoins,
  draughts: GiCrownCoin,
  ludo: GiRollingDices,
  carrom: GiPoolTriangle,
  "connect-four": GiAbacus,
  "tic-tac-toe": GiTicTacToe,
  "snakes-ladders": GiSnake,
  "last-card": GiCardPlay,
  reversi: GiStoneSphere,
  mancala: GiStonePile,
  "dots-boxes": GiSquare,
  sudoku: GiPuzzle,
  "ball-sort": GiTestTubes,
  "tile-shift": GiCubes,
};

export function GameIcon({ id, size = 18, className = "" }: { id: string; size?: number; className?: string }) {
  const I = ICONS[id] ?? GiPuzzle;
  return <I size={size} className={className} aria-hidden />;
}
