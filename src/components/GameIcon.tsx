// Game icons: one quiet line-icon set, drawn on a 24px grid with the same light stroke as the rest of the UI.
// Plain shapes only (no fills, no detail), so a column of them in the sidebar reads calmly.

const dot = (cx: number, cy: number, r = 1) => <circle key={`${cx},${cy}`} cx={cx} cy={cy} r={r} fill="currentColor" stroke="none" />;

const ICONS: Record<string, React.ReactNode> = {
  chess: <><circle cx="12" cy="7" r="3" /><path d="M10 11.5 9 18h6l-1-6.5M7 21h10" /></>,
  checkers: <><ellipse cx="12" cy="10" rx="7" ry="3" /><path d="M5 10v4c0 1.7 3.1 3 7 3s7-1.3 7-3v-4" /></>,
  draughts: <><path d="m4 18 1.5-10 4 4L12 6l2.5 6 4-4L20 18Z" /><path d="M4 21h16" /></>,
  ludo: <path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z" />,
  carrom: <><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="12" cy="12" r="3" />{[dot(6, 6, 1.2), dot(18, 6, 1.2), dot(6, 18, 1.2), dot(18, 18, 1.2)]}</>,
  "mini-golf": <><path d="M8 21V3l9 3.5L8 10" /><ellipse cx="12" cy="21" rx="8" ry="1.5" /></>,
  bowling: <><circle cx="9" cy="14" r="6" /><path d="M16.5 3.5c-1 1.5-1 3 0 4.5-1.6 2-2 6.5-.5 12.5h3c1.5-6 1.1-10.5-.5-12.5 1-1.5 1-3 0-4.5Z" />{[dot(7.5, 12.5), dot(10.5, 12)]}</>,
  darts: <><circle cx="11" cy="13" r="8" /><circle cx="11" cy="13" r="3.5" /><path d="m11 13 9-9M17 4h3v3" /></>,
  archery: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" />{[dot(12, 12, 1.5)]}</>,
  stones: <><path d="M4 15.5a8 3.5 0 0 0 16 0v-2a8 3.5 0 0 0-16 0Z" /><path d="M9 7h5a2 2 0 0 1 2 2v1" /></>,
  "snakes-ladders": <path d="M8 3v18M16 3v18M8 7.5h8M8 12h8M8 16.5h8" />,
  "last-card": <><rect x="8" y="3" width="12" height="17" rx="2" /><path d="M5 6.5v12A2.5 2.5 0 0 0 7.5 21H15" /></>,
  reversi: <><circle cx="12" cy="12" r="8" /><path d="M12 4a8 8 0 0 1 0 16" fill="currentColor" stroke="none" /></>,
  mancala: <><rect x="2" y="7" width="20" height="10" rx="5" />{[dot(8.5, 12), dot(12, 12), dot(15.5, 12)]}</>,
  "dots-boxes": <><path d="M6 6h6v6H6Z" />{[6, 12, 18].flatMap((y) => [6, 12, 18].map((x) => dot(x, y, 1.2)))}</>,
  "chinese-checkers": <path d="M12 3l2.6 4.5H20l-2.7 4.5 2.7 4.5h-5.4L12 21l-2.6-4.5H4l2.7-4.5L4 7.5h5.4Z" />,
  yacht: <><rect x="3" y="8" width="13" height="13" rx="2.5" /><path d="M8 4.5A2.5 2.5 0 0 1 10.5 3h8A2.5 2.5 0 0 1 21 5.5v8a2.5 2.5 0 0 1-1.5 2.3" />{[dot(7, 12), dot(12, 17), dot(9.5, 14.5)]}</>,
  dominoes: <><rect x="7" y="2.5" width="10" height="19" rx="2" /><path d="M7 12h10" />{[dot(12, 7.25), dot(10, 15), dot(14, 18.5)]}</>,
  "word-tiles": <><rect x="4" y="4" width="16" height="16" rx="2.5" /><path d="m9 16 3-8 3 8M10.1 13.3h3.8" /></>,
  "go-fish": <><path d="M3 12c3-4.5 9-6 14 0-5 6-11 4.5-14 0Z" /><path d="m17 12 4-3.5v7Z" />{[dot(7.5, 11)]}</>,
  "crazy-eights": <><rect x="5" y="3" width="14" height="18" rx="2" /><circle cx="12" cy="9.5" r="2" /><circle cx="12" cy="14.5" r="2.6" /></>,
  hearts: <path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10Z" />,
  spades: <><path d="M12 3s-7 5-7 9.5a3.5 3.5 0 0 0 6.2 2.2L12 14l.8.7a3.5 3.5 0 0 0 6.2-2.2C19 8 12 3 12 3Z" /><path d="M12 14l-1.5 7h3Z" /></>,
  "gin-rummy": <><rect x="3" y="5" width="9" height="14" rx="1.5" /><rect x="12" y="5" width="9" height="14" rx="1.5" /></>,
  cribbage: <><rect x="2" y="8" width="20" height="8" rx="2" />{[5.5, 9, 12.5].map((x) => dot(x, 12))}<circle cx="17" cy="12" r="1.6" /></>,
  "border-flags": <path d="M5 21V4h11l-2 3.5 2 3.5H5" />,
  backgammon: <><rect x="3" y="3" width="18" height="18" rx="2" /><path d="m6 3 2 7 2-7M14 21l2-7 2 7" /></>,
  hex: <path d="M12 3 20 7.5v9L12 21l-8-4.5v-9Z" />,
  "wall-race": <><path d="M3 5h18v14H3ZM3 12h18M9 5v7M15 12v7" /></>,
  "sea-battle": <><path d="M3 15h18l-2.5 4h-13Z" /><path d="M8 15V9h7l2 6M11 9V5" /></>,
  gomoku: <><path d="M3 8h18M3 16h18M8 3v18M16 3v18" />{[dot(12, 12, 2)]}</>,
  morris: <><rect x="3" y="3" width="18" height="18" rx="1" /><rect x="7.5" y="7.5" width="9" height="9" /><path d="M12 3v4.5M12 16.5V21M3 12h4.5M16.5 12H21" /></>,
  "connect-four": <><rect x="3" y="4" width="18" height="15" rx="2" /><circle cx="8.5" cy="9" r="1.5" /><circle cx="15.5" cy="9" r="1.5" /><circle cx="8.5" cy="14.5" r="1.5" /><circle cx="15.5" cy="14.5" r="1.5" /><path d="M5 22h2M17 22h2" /></>,
  "tic-tac-toe": <path d="M9 3v18M15 3v18M3 9h18M3 15h18" />,
  solitaire: <><rect x="4" y="3" width="10" height="14" rx="1.5" /><path d="M10 7h7.5A1.5 1.5 0 0 1 19 8.5v11a1.5 1.5 0 0 1-1.5 1.5H11a1.5 1.5 0 0 1-1.5-1.5V17" /></>,
  "word-guess": <><rect x="2" y="8" width="6" height="8" rx="1.2" /><rect x="9" y="8" width="6" height="8" rx="1.2" /><rect x="16" y="8" width="6" height="8" rx="1.2" /></>,
  nonograms: <><rect x="4" y="4" width="16" height="16" rx="2" /><path d="M4 12h16M12 4v16" /><path d="M4 4h8v8H4Z" fill="currentColor" stroke="none" opacity=".35" /></>,
  "lights-out": <><path d="M9 18h6M10 21h4" /><path d="M8.5 14.5A6 6 0 1 1 15.5 14.5c-.8.7-1.5 1.5-1.5 2.5h-4c0-1-.7-1.8-1.5-2.5Z" /></>,
  "code-breaker": <><rect x="4" y="10" width="16" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" />{[dot(12, 15.5, 1.3)]}</>,
  sudoku: <><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M9 3v18M15 3v18M3 9h18M3 15h18" /></>,
  "ball-sort": <><path d="M6 3v15a2 2 0 0 0 4 0V3M14 3v15a2 2 0 0 0 4 0V3" /><circle cx="8" cy="16" r="1" /><circle cx="16" cy="12" r="1" /><circle cx="16" cy="16" r="1" /></>,
  "tile-shift": <><rect x="3" y="3" width="8" height="8" rx="1.5" /><rect x="13" y="3" width="8" height="8" rx="1.5" /><rect x="3" y="13" width="8" height="8" rx="1.5" /><path d="M15 17h4m-2-2 2 2-2 2" /></>,
  minesweeper: <><circle cx="12" cy="13" r="6" /><path d="M12 3v2M12 21v-2M4 13H2M22 13h-2M6.3 7.3 5 6M17.7 7.3 19 6" /></>,
  "2048": <><rect x="3" y="3" width="18" height="18" rx="2.5" /><path d="M9 9.5a2.5 2.5 0 0 1 5 .3c0 2.2-5 3.2-5 6.2h5.5" /></>,
};
const FALLBACK = <><rect x="4" y="4" width="16" height="16" rx="3" /><circle cx="12" cy="12" r="2" /></>;

export function GameIcon({ id, size = 18, className = "" }: { id: string; size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={className} aria-hidden
      fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
      {ICONS[id] ?? FALLBACK}
    </svg>
  );
}
