"use client";
import { useState } from "react";
import { Chess, type Move, type Square } from "chess.js";
import { Chessboard } from "react-chessboard";
import type { BoardProps, Outcome, TurnGame } from "@/lib/types";
import { useAssetSet } from "@/lib/assets";

/** Artwork names for the chess-pieces set: colour then piece, as react-chessboard names them. */
export const PIECE_KEYS = ["wK", "wQ", "wR", "wB", "wN", "wP", "bK", "bQ", "bR", "bB", "bN", "bP"];

type S = { fen: string; last?: [string, string] };
type M = { from: string; to: string; promotion?: string };

const VAL: Record<string, number> = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
const GLYPH: Record<string, string> = { k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟" };

function evaluate(c: Chess): number {
  // From white's perspective: material + light centralisation bonus.
  let score = 0;
  c.board().forEach((row, y) =>
    row.forEach((sq, x) => {
      if (!sq) return;
      const centre = 3.5 - Math.max(Math.abs(3.5 - x), Math.abs(3.5 - y));
      const v = VAL[sq.type] + (sq.type === "k" ? 0 : centre * 8) + (sq.type === "p" ? (sq.color === "w" ? 7 - y : y) * 6 : 0);
      score += sq.color === "w" ? v : -v;
    }),
  );
  return score;
}

function order(moves: Move[]) {
  return moves.sort((a, b) => (b.captured ? VAL[b.captured] - VAL[b.piece] / 10 : 0) - (a.captured ? VAL[a.captured] - VAL[a.piece] / 10 : 0));
}

function negamax(c: Chess, d: number, a: number, b: number): number {
  if (c.isCheckmate()) return -100000 - d;
  if (c.isDraw()) return 0;
  if (d === 0) return (c.turn() === "w" ? 1 : -1) * evaluate(c);
  let best = -Infinity;
  for (const m of order(c.moves({ verbose: true }))) {
    c.move(m);
    const v = -negamax(c, d - 1, -b, -a);
    c.undo();
    if (v > best) best = v;
    if (v > a) a = v;
    if (a >= b) break;
  }
  return best;
}

export const game: TurnGame<S, M> = {
  id: "chess",
  minPlayers: 2,
  maxPlayers: 2,
  init: () => ({ fen: new Chess().fen() }),
  current: (s) => (new Chess(s.fen).turn() === "w" ? 0 : 1),
  apply(s, m) {
    const c = new Chess(s.fen);
    try {
      c.move({ from: m.from, to: m.to, promotion: m.promotion ?? "q" });
    } catch {
      return s;
    }
    return { fen: c.fen(), last: [m.from, m.to] };
  },
  outcome(s): Outcome {
    const c = new Chess(s.fen);
    if (c.isCheckmate()) return { winner: c.turn() === "w" ? 1 : 0 };
    if (c.isGameOver()) return { winner: null, draw: true };
    return null;
  },
  ai(s) {
    const c = new Chess(s.fen);
    let best: Move | null = null, bv = -Infinity;
    for (const m of order(c.moves({ verbose: true }))) {
      c.move(m);
      const v = -negamax(c, 2, -Infinity, Infinity) + Math.random() * 10;
      c.undo();
      if (v > bv) [best, bv] = [m, v];
    }
    return { from: best!.from, to: best!.to, promotion: best!.promotion };
  },
};

const LIGHT = "#d9dee4", DARK = "#7d8b99", ACCENT = "rgb(59 130 246 / 0.38)";

export function Board({ state, onMove, disabled, mySeats }: BoardProps<S, M>) {
  const [sel, setSel] = useState<string | null>(null);
  const art = useAssetSet("chess-pieces");
  const [promo, setPromo] = useState<{ from: string; to: string } | null>(null);
  const c = new Chess(state.fen);
  const flip = mySeats.length === 1 && mySeats[0] === 1;
  const turnColor = c.turn();
  const legalFrom = (sq: string) => c.moves({ square: sq as Square, verbose: true });
  const targets = sel && !disabled ? legalFrom(sel) : [];

  const tryMove = (from: string, to: string) => {
    const m = legalFrom(from).find((x) => x.to === to);
    if (!m) return false;
    setSel(null);
    if (m.promotion) { setPromo({ from, to }); return true; }
    onMove({ from, to });
    return true;
  };

  const squareStyles: Record<string, React.CSSProperties> = {};
  if (state.last) for (const sq of state.last) squareStyles[sq] = { background: "rgb(59 130 246 / 0.22)" };
  if (sel) squareStyles[sel] = { background: ACCENT };
  for (const t of targets)
    squareStyles[t.to] = {
      ...squareStyles[t.to],
      backgroundImage: t.captured
        ? "radial-gradient(circle, transparent 58%, rgb(15 23 42 / 0.35) 60%)"
        : "radial-gradient(circle, rgb(15 23 42 / 0.3) 17%, transparent 19%)",
    };
  if (c.inCheck()) {
    const k = c.board().flat().find((p) => p && p.type === "k" && p.color === turnColor);
    if (k) squareStyles[k.square] = { ...squareStyles[k.square], background: "radial-gradient(circle, rgb(239 68 68 / 0.85) 0%, rgb(239 68 68 / 0.35) 45%, transparent 75%)" };
  }

  // Captured material, derived from what's missing versus the starting set.
  const START: Record<string, number> = { p: 8, n: 2, b: 2, r: 2, q: 1 };
  const onBoard = c.board().flat().filter(Boolean);
  const lost = (color: "w" | "b") => Object.entries(START).flatMap(([t, n]) => Array(Math.max(0, n - onBoard.filter((p) => p!.type === t && p!.color === color).length)).fill(t));
  const tray = (color: "w" | "b") => (
    <div className="h-6 flex items-center gap-0.5 text-lg leading-none text-muted">
      {lost(color).map((t, i) => <span key={i} className={color === "w" ? "text-fg/70" : "text-faint"}>{GLYPH[t]}</span>)}
    </div>
  );

  return (
    <div className="flex flex-col gap-2 w-[min(100cqw,calc(100cqh-128px),640px)]">
      {tray(flip ? "b" : "w")}
      <div className="relative rounded-lg overflow-hidden border border-line-strong">
        <Chessboard options={{
          id: "trixia-chess",
          ...(Object.keys(art).length ? { pieces: Object.fromEntries(Object.entries(art).filter(([k]) => PIECE_KEYS.includes(k)).map(([k, url]) => [k, () => (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt="" draggable={false} className="w-full h-full object-contain" />
          )])) } : {}),
          position: state.fen,
          boardOrientation: flip ? "black" : "white",
          allowDragging: !disabled,
          allowDrawingArrows: true,
          animationDurationInMs: 240,
          lightSquareStyle: { backgroundColor: LIGHT },
          darkSquareStyle: { backgroundColor: DARK },
          lightSquareNotationStyle: { color: DARK, fontFamily: "var(--font-geist-mono)", fontSize: 10, fontWeight: 600 },
          darkSquareNotationStyle: { color: LIGHT, fontFamily: "var(--font-geist-mono)", fontSize: 10, fontWeight: 600 },
          dropSquareStyle: { boxShadow: "inset 0 0 0 3px rgb(59 130 246 / 0.8)" },
          squareStyles,
          canDragPiece: ({ piece }) => !disabled && piece.pieceType[0] === turnColor,
          onPieceDrop: ({ sourceSquare, targetSquare }) => (targetSquare ? tryMove(sourceSquare, targetSquare) : false),
          onSquareClick: ({ square, piece }) => {
            if (disabled) return;
            if (sel && tryMove(sel, square)) return;
            setSel(piece && piece.pieceType[0] === turnColor && sel !== square ? square : null);
          },
        }} />
        {promo && (
          <div className="absolute inset-0 bg-bg/70 backdrop-blur-sm flex items-center justify-center fade-up">
            <div className="rounded-xl border border-line-strong bg-surface p-3 flex flex-col items-center gap-2">
              <span className="label">Promote to</span>
              <div className="flex gap-1">
                {["q", "r", "b", "n"].map((p) => (
                  <button key={p} onClick={() => { onMove({ ...promo, promotion: p }); setPromo(null); }}
                    className="w-14 h-14 rounded-lg hover:bg-white/10 text-4xl leading-none">{GLYPH[p]}</button>
                ))}
              </div>
              <button onClick={() => setPromo(null)} className="text-xs text-muted hover:text-fg">Cancel</button>
            </div>
          </div>
        )}
      </div>
      {tray(flip ? "w" : "b")}
    </div>
  );
}
