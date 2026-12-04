import type { IconType } from "react-icons";
import { GiChessKnight, GiTwoCoins, GiCrownCoin, GiRollingDices, GiPoolTriangle, GiAbacus, GiTicTacToe, GiPuzzle, GiTestTubes, GiCubes, GiSnake, GiCardPlay, GiStonePile, GiStoneSphere, GiSquare, GiStarFormation, GiRollingDiceCup, GiEmptyChessboard, GiWindmill, GiMinefield, GiDividedSquare, GiDominoTiles, GiBattleship, GiFishing, GiCard8Spades, GiHearts, GiSpades, GiCardPick, GiCardExchange, GiSpellBook, GiCardRandom, GiTalk, GiAbstract024, GiLightBulb, GiCombinationLock, GiBackgammon, GiHexes, GiBrickWall, GiFlagObjective, GiCardAceSpades, GiGolfFlag } from "react-icons/gi";

// Icons by game-icons.net (CC BY 3.0), via react-icons.
const ICONS: Record<string, IconType> = {
  chess: GiChessKnight,
  checkers: GiTwoCoins,
  draughts: GiCrownCoin,
  ludo: GiRollingDices,
  carrom: GiPoolTriangle,
  "mini-golf": GiGolfFlag,
  "connect-four": GiAbacus,
  "tic-tac-toe": GiTicTacToe,
  "snakes-ladders": GiSnake,
  "last-card": GiCardPlay,
  reversi: GiStoneSphere,
  mancala: GiStonePile,
  "dots-boxes": GiSquare,
  "chinese-checkers": GiStarFormation,
  yacht: GiRollingDiceCup,
  gomoku: GiEmptyChessboard,
  morris: GiWindmill,
  minesweeper: GiMinefield,
  "2048": GiDividedSquare,
  dominoes: GiDominoTiles,
  "sea-battle": GiBattleship,
  "go-fish": GiFishing,
  flip: GiCardExchange,
  "crazy-eights": GiCard8Spades,
  hearts: GiHearts,
  spades: GiSpades,
  "gin-rummy": GiCardPick,
  "word-tiles": GiSpellBook,
  solitaire: GiCardRandom,
  "word-guess": GiTalk,
  nonograms: GiAbstract024,
  "lights-out": GiLightBulb,
  "code-breaker": GiCombinationLock,
  backgammon: GiBackgammon,
  hex: GiHexes,
  "wall-race": GiBrickWall,
  "border-flags": GiFlagObjective,
  cribbage: GiCardAceSpades,
  sudoku: GiPuzzle,
  "ball-sort": GiTestTubes,
  "tile-shift": GiCubes,
};

export function GameIcon({ id, size = 18, className = "" }: { id: string; size?: number; className?: string }) {
  const I = ICONS[id] ?? GiPuzzle;
  return <I size={size} className={className} aria-hidden />;
}
