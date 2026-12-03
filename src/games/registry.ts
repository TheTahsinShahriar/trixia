export type GameMeta = {
  id: string;
  name: string;
  tagline: string;
  emoji: string;
  kind: "versus" | "puzzle";
  players?: [number, number];
  gradient: string;
};

export const GAMES: GameMeta[] = [
  { id: "chess", name: "Chess", tagline: "Classic strategy", emoji: "♞", kind: "versus", players: [2, 2], gradient: "from-emerald-500 to-teal-700" },
  { id: "checkers", name: "Checkers", tagline: "Jump and capture", emoji: "⛀", kind: "versus", players: [2, 2], gradient: "from-red-500 to-rose-800" },
  { id: "draughts", name: "Draughts", tagline: "10×10, flying kings", emoji: "⛂", kind: "versus", players: [2, 2], gradient: "from-amber-500 to-orange-800" },
  { id: "ludo", name: "Ludo", tagline: "Roll, race & capture, 2 to 4 players", emoji: "🎲", kind: "versus", players: [2, 4], gradient: "from-yellow-400 to-red-600" },
  { id: "carrom", name: "Carrom", tagline: "Flick, pocket & cover the queen", emoji: "🎯", kind: "versus", players: [2, 2], gradient: "from-orange-400 to-amber-800" },
  { id: "connect-four", name: "Connect Four", tagline: "Four in a row wins", emoji: "🔴", kind: "versus", players: [2, 2], gradient: "from-indigo-500 to-blue-800" },
  { id: "tic-tac-toe", name: "Tic-Tac-Toe", tagline: "Quick rounds", emoji: "❌", kind: "versus", players: [2, 2], gradient: "from-sky-400 to-cyan-700" },
  { id: "sudoku", name: "Sudoku", tagline: "Three difficulty levels", emoji: "🔢", kind: "puzzle", gradient: "from-slate-400 to-slate-700" },
  { id: "ball-sort", name: "Ball Sort", tagline: "Sort the colours", emoji: "🧪", kind: "puzzle", gradient: "from-pink-500 to-purple-700" },
  { id: "tile-shift", name: "Tile Shift", tagline: "The sliding puzzle", emoji: "🧩", kind: "puzzle", gradient: "from-violet-500 to-fuchsia-700" },
];

export const gameMeta = (id: string) => GAMES.find((g) => g.id === id);
