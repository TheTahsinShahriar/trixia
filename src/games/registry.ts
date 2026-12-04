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
  { id: "last-card", name: "Last Card", tagline: "Match colours, shed your hand. Classic, Merciless, Flip or All Wild", kind: "versus", players: [2, 8] },
  { id: "reversi", name: "Reversi", tagline: "Flank and flip", kind: "versus", players: [2, 2] },
  { id: "mancala", name: "Mancala", tagline: "Sow seeds, capture, fill your store", kind: "versus", players: [2, 2] },
  { id: "dots-boxes", name: "Dots and Boxes", tagline: "Close boxes, 2 to 6 players", kind: "versus", players: [2, 6] },
  { id: "chinese-checkers", name: "Chinese Checkers", tagline: "Hop across the star, 2 to 4 players", kind: "versus", players: [2, 4] },
  { id: "yacht", name: "Yacht", tagline: "Roll five dice, fill the score sheet, 2 to 6 players", kind: "versus", players: [2, 6] },
  { id: "dominoes", name: "Dominoes", tagline: "Match the ends, 2 to 4 players", kind: "versus", players: [2, 4] },
  { id: "word-tiles", name: "Word Tiles", tagline: "Write a letter anywhere, make words any way, 2 to 4 players", kind: "versus", players: [2, 4] },
  { id: "go-fish", name: "Go Fish", tagline: "Ask, fish, make books, 2 to 6 players", kind: "versus", players: [2, 6] },
  { id: "crazy-eights", name: "Crazy Eights", tagline: "Match suit or rank, eights are wild, 2 to 8 players", kind: "versus", players: [2, 8] },
  { id: "hearts", name: "Hearts", tagline: "Dodge hearts and the queen of spades, 4 players", kind: "versus", players: [4, 4] },
  { id: "spades", name: "Spades", tagline: "Bid, take tricks, partners across, 4 players", kind: "versus", players: [4, 4] },
  { id: "gin-rummy", name: "Gin Rummy", tagline: "Build melds, knock or go gin", kind: "versus", players: [2, 2] },
  { id: "backgammon", name: "Backgammon", tagline: "Race your fifteen checkers home", kind: "versus", players: [2, 2] },
  { id: "hex", name: "Hex", tagline: "Join your two sides of the board", kind: "versus", players: [2, 2] },
  { id: "wall-race", name: "Wall Race", tagline: "Race across, wall the other player in", kind: "versus", players: [2, 2] },
  { id: "border-flags", name: "Border Flags", tagline: "Build three-card sets to claim flags", kind: "versus", players: [2, 2] },
  { id: "cribbage", name: "Cribbage", tagline: "Fifteens, pairs and runs, first to 121", kind: "versus", players: [2, 2] },
  { id: "sea-battle", name: "Sea Battle", tagline: "Hide your fleet, sink theirs", kind: "versus", players: [2, 2] },
  { id: "gomoku", name: "Gomoku", tagline: "Five in a row on a big board", kind: "versus", players: [2, 2] },
  { id: "morris", name: "Nine Men's Morris", tagline: "Make mills, take pieces", kind: "versus", players: [2, 2] },
  { id: "mini-golf", name: "Minigolf", tagline: "Six holes, drag back and putt, 2 to 4 players", kind: "versus", players: [2, 4] },
  { id: "stones", name: "Stones", tagline: "Slide stones to the target, knock theirs away", kind: "versus", players: [2, 2] },
  { id: "bowling", name: "Bowling", tagline: "Ten frames, ten pins, 2 to 4 players", kind: "versus", players: [2, 4] },
  { id: "darts", name: "Darts", tagline: "Hold, steady, throw: eight visits, 2 to 4 players", kind: "versus", players: [2, 4] },
  { id: "archery", name: "Archery", tagline: "Four distances, mind the wind, 2 to 4 players", kind: "versus", players: [2, 4] },
  { id: "connect-four", name: "Connect Four", tagline: "Four in a row wins", kind: "versus", players: [2, 2] },
  { id: "tic-tac-toe", name: "Tic-Tac-Toe", tagline: "Quick rounds", kind: "versus", players: [2, 2] },
  { id: "solitaire", name: "Solitaire", tagline: "Klondike, tap a card to move it", kind: "puzzle" },
  { id: "word-guess", name: "Word Guess", tagline: "Find the five-letter word in six tries", kind: "puzzle" },
  { id: "nonograms", name: "Nonograms", tagline: "Fill the grid from the clues to reveal a picture", kind: "puzzle" },
  { id: "code-breaker", name: "Code Breaker", tagline: "Crack the colour code in ten guesses", kind: "puzzle" },
  { id: "lights-out", name: "Lights Out", tagline: "Switch every light off", kind: "puzzle" },
  { id: "sudoku", name: "Sudoku", tagline: "Three difficulty levels", kind: "puzzle" },
  { id: "ball-sort", name: "Ball Sort", tagline: "Sort the colours", kind: "puzzle" },
  { id: "minesweeper", name: "Minesweeper", tagline: "Clear the field, three sizes", kind: "puzzle" },
  { id: "2048", name: "2048", tagline: "Slide and merge to 2048", kind: "puzzle" },
  { id: "tile-shift", name: "Tile Shift", tagline: "The sliding puzzle", kind: "puzzle" },
];

export const gameMeta = (id: string) => GAMES.find((g) => g.id === id);

/** How games are grouped across the app (sidebar, home, the games page, rooms), by genre. */
export type Group = "strategy" | "family" | "sports" | "card" | "paper" | "dice" | "puzzle";
export const GROUPS: { id: Group; title: string; desc: string; href: string; ids: string[] }[] = [
  { id: "strategy", title: "Strategy", desc: "Classic abstract board games: no luck, just you against them.", href: "/games#strategy",
    ids: ["chess", "checkers", "draughts", "reversi", "gomoku", "hex", "wall-race", "morris", "chinese-checkers", "mancala"] },
  { id: "family", title: "Family", desc: "Race, flick and drop. Easy to learn, fun with everyone.", href: "/games#family",
    ids: ["ludo", "snakes-ladders", "carrom", "connect-four"] },
  { id: "sports", title: "Sports", desc: "Putt, bowl, slide, throw and shoot. Aim, pull back, let go.", href: "/games#sports",
    ids: ["mini-golf", "bowling", "darts", "archery", "stones"] },
  { id: "card", title: "Card games", desc: "Shedding, trick-taking and rummy games, 2 to 4 players.", href: "/games#card",
    ids: ["last-card", "crazy-eights", "go-fish", "hearts", "spades", "gin-rummy", "cribbage", "border-flags"] },
  { id: "paper", title: "Pen and paper", desc: "The ones you'd play in the back of a notebook.", href: "/games#paper",
    ids: ["tic-tac-toe", "dots-boxes", "sea-battle"] },
  { id: "dice", title: "Dice and tiles", desc: "Roll, match, spell and score.", href: "/games#dice", ids: ["backgammon", "yacht", "dominoes", "word-tiles"] },
  { id: "puzzle", title: "Puzzles", desc: "Single-player, with fresh puzzles every time.", href: "/puzzles", ids: [] },
];
export const groupOf = (g: GameMeta): Group =>
  g.kind === "puzzle" ? "puzzle" : GROUPS.find((x) => x.ids.includes(g.id))?.id ?? "strategy";
/** Games in a group, in the group's own order (closest relatives together). */
export const gamesIn = (group: Group) => {
  const grp = GROUPS.find((x) => x.id === group)!;
  if (group === "puzzle") return GAMES.filter((g) => g.kind === "puzzle");
  const listed = grp.ids.map((id) => gameMeta(id)).filter((g): g is GameMeta => !!g);
  // Anything not placed yet lands in Strategy rather than disappearing.
  const unplaced = group === "strategy" ? GAMES.filter((g) => g.kind === "versus" && !GROUPS.some((x) => x.ids.includes(g.id))) : [];
  return [...listed, ...unplaced];
};
