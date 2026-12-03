export type GameMeta = {
  id: string;
  name: string;
  tagline: string;
  kind: "versus" | "puzzle";
  players?: [number, number];
};

export const GAMES: GameMeta[] = [
  { id: "chess", name: "Chess", tagline: "Classic strategy", kind: "versus", players: [2, 2] },
  { id: "checkers", name: "Checkers", tagline: "Jump and capture", kind: "versus", players: [2, 2] },
  { id: "draughts", name: "Draughts", tagline: "10×10, flying kings", kind: "versus", players: [2, 2] },
  { id: "ludo", name: "Ludo", tagline: "Roll, race & capture, 2 to 4 players", kind: "versus", players: [2, 4] },
  { id: "carrom", name: "Carrom", tagline: "Flick, pocket & cover the queen", kind: "versus", players: [2, 2] },
  { id: "snakes-ladders", name: "Snakes & Ladders", tagline: "Four maps, 2 to 4 players", kind: "versus", players: [2, 4] },
  { id: "last-card", name: "Last Card", tagline: "Match colours, shed your hand. Classic or Ruthless", kind: "versus", players: [2, 4] },
  { id: "reversi", name: "Reversi", tagline: "Flank and flip", kind: "versus", players: [2, 2] },
  { id: "mancala", name: "Mancala", tagline: "Sow seeds, capture, fill your store", kind: "versus", players: [2, 2] },
  { id: "dots-boxes", name: "Dots and Boxes", tagline: "Close boxes, 2 to 4 players", kind: "versus", players: [2, 4] },
  { id: "connect-four", name: "Connect Four", tagline: "Four in a row wins", kind: "versus", players: [2, 2] },
  { id: "tic-tac-toe", name: "Tic-Tac-Toe", tagline: "Quick rounds", kind: "versus", players: [2, 2] },
  { id: "sudoku", name: "Sudoku", tagline: "Three difficulty levels", kind: "puzzle" },
  { id: "ball-sort", name: "Ball Sort", tagline: "Sort the colours", kind: "puzzle" },
  { id: "tile-shift", name: "Tile Shift", tagline: "The sliding puzzle", kind: "puzzle" },
];

export const gameMeta = (id: string) => GAMES.find((g) => g.id === id);
