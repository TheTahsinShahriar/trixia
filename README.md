# Trixia Café

*Your place. Your people. Your games.*

**Play now: https://trixia-cafe.vercel.app**

Free, open-source classic games in the browser. Play against the computer, pass and play on one device, or share a room code and play online with friends. No ads, no accounts, no tracking.

## Games

- **Strategy:** Chess, Checkers, Draughts (10×10, flying kings), Reversi, Gomoku, Hex, Wall Race, Nine Men's Morris, Chinese Checkers (2 to 4 players), Mancala
- **Family:** Ludo (2 to 4 players), Snakes & Ladders (four maps), Carrom (Classic and Freestyle), Connect Four
- **Card games:** Last Card (Classic, Merciless, Flip and All Wild modes), Crazy Eights, Go Fish, Hearts, Spades (partners), Gin Rummy, Cribbage, Border Flags
- **Pen and paper:** Tic-Tac-Toe, Dots and Boxes, Sea Battle
- **Dice and tiles:** Backgammon, Yacht, Dominoes, Word Tiles
- **Puzzles:** Sudoku, Minesweeper, 2048, Ball Sort, Tile Shift, Solitaire, Word Guess, Nonograms, Code Breaker, Lights Out

## Online rooms

- Create a room and share its 5-letter code or link. There are no public rooms, so only people with the code can join.
- A room is a party of up to 4. The host picks any game and can switch games without anyone re-pairing.
- Chat in the room, @mention someone, or poke a friend when it's their turn.
- Rooms expire after 2 hours of inactivity, and their chat goes with them.
- Each game is a pure, deterministic reducer, so the server only stores the ordered list of moves. Clients poll for new moves about once a second.

## Tech

Next.js (App Router), React, Tailwind CSS, [chess.js](https://github.com/jhlywa/chess.js), [react-chessboard](https://github.com/Clariity/react-chessboard), and Postgres on [Neon](https://neon.tech) (only for rooms). Your profile, XP and coins stay in your browser's local storage.

Trixia Café is an installable PWA: add it to your home screen, and pages and sounds work offline. Online rooms need a connection.

## Run locally

```bash
npm install
# Optional, needed for online rooms only:
echo 'DATABASE_URL=postgres://...' > .env.local
npm run dev
```

The tables are created automatically on first use.

## Adding a game

Implement `TurnGame` from `src/lib/types.ts` (`init`, `current`, `apply`, `outcome`, `ai`) plus a `Board` component, then register it in `src/games/versus.ts` and `src/games/registry.ts`. Online play, AI mode and pass-and-play then work automatically.

## Credits

- Game icons by [game-icons.net](https://game-icons.net), licensed [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), via [react-icons](https://react-icons.github.io/react-icons/).
- Sound effects by [Kenney](https://kenney.nl) (Interface Sounds, Casino Audio, Impact Sounds), [CC0](https://creativecommons.org/publicdomain/zero/1.0/).
- UI icons: [Material Symbols](https://fonts.google.com/icons) (Apache 2.0).
- Fonts: [Geist](https://vercel.com/font) (OFL).

## License

MIT. Third-party assets keep their own licenses, listed above.
