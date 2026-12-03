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
  { id: "chinese-checkers", name: "Chinese Checkers", tagline: "Hop across the star, 2 to 4 players", kind: "versus", players: [2, 4] },
  { id: "yacht", name: "Yacht", tagline: "Roll five dice, fill the score sheet, 2 to 4 players", kind: "versus", players: [2, 4] },
  { id: "dominoes", name: "Dominoes", tagline: "Match the ends, 2 to 4 players", kind: "versus", players: [2, 4] },
  { id: "go-fish", name: "Go Fish", tagline: "Ask, fish, make books, 2 to 4 players", kind: "versus", players: [2, 4] },
  { id: "flip", name: "Flip", tagline: "Two-sided cards: flip to the harsh dark side, 2 to 4 players", kind: "versus", players: [2, 4] },
  { id: "crazy-eights", name: "Crazy Eights", tagline: "Match suit or rank, eights are wild, 2 to 4 players", kind: "versus", players: [2, 4] },
  { id: "hearts", name: "Hearts", tagline: "Dodge hearts and the queen of spades, 4 players", kind: "versus", players: [4, 4] },
  { id: "spades", name: "Spades", tagline: "Bid, take tricks, partners across, 4 players", kind: "versus", players: [4, 4] },
  { id: "gin-rummy", name: "Gin Rummy", tagline: "Build melds, knock or go gin", kind: "versus", players: [2, 2] },
  { id: "sea-battle", name: "Sea Battle", tagline: "Hide your fleet, sink theirs", kind: "versus", players: [2, 2] },
  { id: "gomoku", name: "Gomoku", tagline: "Five in a row on a big board", kind: "versus", players: [2, 2] },
  { id: "morris", name: "Nine Men's Morris", tagline: "Make mills, take pieces", kind: "versus", players: [2, 2] },
  { id: "connect-four", name: "Connect Four", tagline: "Four in a row wins", kind: "versus", players: [2, 2] },
  { id: "tic-tac-toe", name: "Tic-Tac-Toe", tagline: "Quick rounds", kind: "versus", players: [2, 2] },
  { id: "sudoku", name: "Sudoku", tagline: "Three difficulty levels", kind: "puzzle" },
  { id: "ball-sort", name: "Ball Sort", tagline: "Sort the colours", kind: "puzzle" },
  { id: "minesweeper", name: "Minesweeper", tagline: "Clear the field, three sizes", kind: "puzzle" },
  { id: "2048", name: "2048", tagline: "Slide and merge to 2048", kind: "puzzle" },
  { id: "tile-shift", name: "Tile Shift", tagline: "The sliding puzzle", kind: "puzzle" },
];

export const gameMeta = (id: string) => GAMES.find((g) => g.id === id);

/** How games are grouped across the app (sidebar, home, the games page, rooms). */
export type Group = "board" | "card" | "dice" | "puzzle";
export const GROUPS: { id: Group; title: string; desc: string; href: string }[] = [
  { id: "board", title: "Board games", desc: "Strategy and race games. Play the computer, pass and play, or play online.", href: "/games#board" },
  { id: "card", title: "Card games", desc: "Shedding, trick-taking and rummy games, 2 to 4 players.", href: "/games#card" },
  { id: "dice", title: "Dice and tiles", desc: "Roll, match and score.", href: "/games#dice" },
  { id: "puzzle", title: "Puzzles", desc: "Single-player, with fresh puzzles every time.", href: "/puzzles" },
];
const CARD = ["last-card", "flip", "crazy-eights", "go-fish", "hearts", "spades", "gin-rummy"];
const DICE = ["yacht", "dominoes"];
export const groupOf = (g: GameMeta): Group => (g.kind === "puzzle" ? "puzzle" : CARD.includes(g.id) ? "card" : DICE.includes(g.id) ? "dice" : "board");
export const gamesIn = (group: Group) => {
  const list = GAMES.filter((g) => groupOf(g) === group);
  // Card and dice games in a deliberate order (closest relatives together); the rest keep the registry order.
  const order = group === "card" ? CARD : group === "dice" ? DICE : null;
  return order ? order.map((id) => list.find((g) => g.id === id)!).filter(Boolean) : list;
};
