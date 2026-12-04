"use client";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { BoardProps, TurnGame } from "@/lib/types";
import { Icon } from "@/components/Icon";
import { dictReady, isWord, onDict } from "./words/dict";

// Word Tiles: a shared letter grid. On your turn, write any letter in any empty square. If that letter completes
// a word through it (across, down or diagonal, read either way), you score one point per letter of the longest one.
// Play until the board is full; most points wins.
//
// The dictionary lives in each player's browser, so the player who moves finds their word and sends it with the
// move. The reducer checks the word really lies on the board through the new letter, then scores its length.
export const SIZES = [7, 10, 13] as const;
const MIN = 1; // single letters count too: A and I
const ONE = new Set(["A", "I"]);
const real = (w: string) => (w.length === 1 ? ONE.has(w) : isWord(w));
const DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]] as const; // each line is also read backwards

type Last = { who: number; cell: number; cells: number[]; word: string } | null;
type S = { players: number; size: number | null; board: string[]; scores: number[]; turn: number; filled: number; last: Last };
type M = { size: number } | { cell: number; ch: string; word?: number[] };

/** Every straight run of letters through `cell` (after placing `ch` there), in all 8 reading directions. */
function runs(board: string[], n: number, cell: number, ch: string): number[][] {
  const r0 = Math.floor(cell / n), c0 = cell % n, out: number[][] = [];
  const at = (r: number, c: number) => (r < 0 || c < 0 || r >= n || c >= n ? "" : r * n + c === cell ? ch : board[r * n + c]);
  for (const [dr, dc] of DIRS) {
    let r = r0, c = c0;
    while (at(r - dr, c - dc)) { r -= dr; c -= dc; }
    const line: number[] = [];
    while (at(r, c)) { line.push(r * n + c); r += dr; c += dc; }
    if (line.length >= MIN) out.push(line, [...line].reverse());
  }
  return out;
}

/** The longest dictionary word through `cell` if `ch` goes there: its cells in reading order, or null. Needs the dictionary. */
export function bestWord(board: string[], n: number, cell: number, ch: string): number[] | null {
  let best: number[] | null = null;
  for (const line of runs(board, n, cell, ch)) {
    const k = line.indexOf(cell);
    const text = line.map((i) => (i === cell ? ch : board[i])).join("");
    // Every stretch of the line that includes the new letter, longest first.
    for (let len = line.length; len >= MIN && (!best || len > best.length); len--)
      for (let a = Math.max(0, k - len + 1); a <= k && a + len <= line.length; a++)
        if (real(text.slice(a, a + len))) { best = line.slice(a, a + len); break; }
  }
  return best;
}

const clone = (s: S): S => ({ ...s, board: [...s.board], scores: [...s.scores] });

export const game: TurnGame<S, M> = {
  id: "word-tiles",
  version: 2, // the letter-grid rules; older saves were the tile-rack game
  minPlayers: 2,
  maxPlayers: 4,
  init: (players) => ({ players, size: null, board: [], scores: Array(players).fill(0), turn: 0, filled: 0, last: null }),
  current: (s) => s.turn,
  apply(prev, m) {
    if ("size" in m) {
      if (prev.size !== null || !SIZES.includes(m.size as (typeof SIZES)[number])) return prev;
      return { ...prev, size: m.size, board: Array(m.size * m.size).fill("") };
    }
    const n = prev.size;
    if (n === null || game.outcome(prev)) return prev;
    const ch = String(m.ch).toUpperCase();
    if (!/^[A-Z]$/.test(ch) || !Number.isInteger(m.cell) || m.cell < 0 || m.cell >= n * n || prev.board[m.cell]) return prev;
    const s = clone(prev), me = s.turn;
    s.board[m.cell] = ch;
    s.filled++;
    s.last = null;
    // The claimed word must be one of the runs through the new letter (a contiguous stretch of it, in reading order).
    if (m.word && m.word.length >= MIN && m.word.includes(m.cell)) {
      const w = m.word.join(",");
      const ok = runs(prev.board, n, m.cell, ch).some((line) => `,${line.join(",")},`.includes(`,${w},`));
      if (ok) {
        s.scores[me] += m.word.length;
        s.last = { who: me, cell: m.cell, cells: m.word, word: m.word.map((i) => s.board[i]).join("") };
      }
    }
    if (!s.last) s.last = { who: me, cell: m.cell, cells: [], word: "" };
    s.turn = (me + 1) % s.players;
    return s;
  },
  outcome(s) {
    if (s.size === null || s.filled < s.size * s.size) return null;
    const top = Math.max(...s.scores), leaders = s.scores.flatMap((v, i) => (v === top ? [i] : []));
    return leaders.length > 1 ? { winner: null, draw: true } : { winner: leaders[0] };
  },
  ai(s) {
    if (s.size === null) return { size: 10 };
    const n = s.size, empty = s.board.flatMap((c, i) => (c ? [] : [i]));
    // Look next to existing letters (where words can form), plus a few random squares early on.
    const near = empty.filter((i) => {
      const r = Math.floor(i / n), c = i % n;
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        const rr = r + dr, cc = c + dc;
        if ((dr || dc) && rr >= 0 && cc >= 0 && rr < n && cc < n && s.board[rr * n + cc]) return true;
      }
      return false;
    });
    let best: { cell: number; ch: string; word: number[] } | null = null;
    if (dictReady())
      for (const cell of near)
        for (const ch of "ETAOINSRHLDCUMPGBYFWKVXZJQ") {
          const w = bestWord(s.board, n, cell, ch);
          if (w && (!best || w.length > best.word.length)) best = { cell, ch, word: w };
        }
    if (best) return best;
    // Nothing scores: drop a common letter somewhere quiet.
    const pool = near.length ? near : empty;
    const cell = pool[Math.floor(Math.random() * pool.length)];
    return { cell, ch: "EAIOTNSRL"[Math.floor(Math.random() * 9)] };
  },
  aiDelay: () => 700,
};

const SEAT = ["#4b6fd6", "#dc5350", "#3a9f6f", "#e9a93c"];

export function Board({ state: s, onMove, disabled, mySeats, names }: BoardProps<S, M>) {
  const ready = useSyncExternalStore(onDict, dictReady, () => false);
  const [sel, setSel] = useState<number | null>(null);
  const [ch, setCh] = useState("");
  const myTurn = !disabled && mySeats.includes(s.turn) && !game.outcome(s);
  const nameOf = (p: number) => names?.[p] ?? `Player ${p + 1}`;
  const n = s.size ?? 10;
  const preview = useMemo(() => (sel !== null && ch && ready ? bestWord(s.board, n, sel, ch) : null), [sel, ch, ready, s.board, n]);

  const place = () => {
    if (sel === null || !ch) return;
    onMove({ cell: sel, ch, ...(preview ? { word: preview } : {}) });
    setSel(null); setCh("");
  };

  // Type a letter on a keyboard; Enter places it, Escape cancels.
  useEffect(() => {
    if (!myTurn || sel === null) return;
    const key = (e: KeyboardEvent) => {
      if (/^[a-z]$/i.test(e.key)) setCh(e.key.toUpperCase());
      else if (e.key === "Enter" && ch) place();
      else if (e.key === "Escape") { setSel(null); setCh(""); }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });


  if (s.size === null) return (
    <div className="flex flex-col items-center gap-5 text-center fade-up">
      <p className="text-muted text-sm">{myTurn ? "Pick a board" : "Waiting for the first player to pick a board…"}</p>
      <div className="flex flex-wrap justify-center gap-3">
        {SIZES.map((z, k) => (
          <button key={z} disabled={!myTurn} onClick={() => onMove({ size: z })}
            className="w-36 rounded-xl border border-line p-4 flex flex-col items-center gap-3 hover:border-line-strong hover:bg-white/[0.03] transition-colors disabled:opacity-60 fade-up" style={{ animationDelay: `${k * 60}ms` }}>
            <span className="grid gap-[2px]" style={{ gridTemplateColumns: `repeat(${z}, 5px)` }}>
              {Array.from({ length: z * z }, (_, i) => <span key={i} className="w-[5px] h-[5px] rounded-[1px] bg-white/15" />)}
            </span>
            <span className="font-medium">{["Small", "Medium", "Large"][k]}</span>
            <span className="text-xs text-faint">{z}×{z} · {["quick", "classic", "long"][k]}</span>
          </button>
        ))}
      </div>
    </div>
  );

  const hot = new Set(preview ?? []), lastCells = new Set(s.last?.cells ?? []);
  return (
    <div className="flex flex-col items-center gap-4 w-[min(100cqw,640px)]">
      {/* Scores */}
      <div className="flex flex-wrap justify-center gap-2">
        {s.scores.map((v, p) => (
          <span key={p} className={`h-9 pl-2 pr-3 rounded-full border flex items-center gap-2 text-sm transition-colors ${s.turn === p && !game.outcome(s) ? "border-white/30 text-fg" : "border-line text-muted"}`}>
            <span className="w-2.5 h-2.5 rounded-full" style={{ background: SEAT[p] }} />{nameOf(p)}<b key={v} className="tabular-nums text-fg anim-land">{v}</b>
          </span>
        ))}
      </div>

      <div className="grid gap-[3px] w-[min(100%,calc(100cqh-210px))] aspect-square select-none" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${n}, minmax(0, 1fr))` }}>
        {s.board.map((c, i) => {
          const isSel = sel === i, inPreview = hot.has(i), inLast = !preview && lastCells.has(i);
          const letter = isSel ? ch : c;
          return (
            <button key={i} disabled={!myTurn || !!c} onClick={() => { setSel(i); if (sel !== i) setCh(""); }}
              className={`relative aspect-square min-w-0 min-h-0 overflow-hidden leading-none rounded-[5px] flex items-center justify-center font-semibold uppercase transition-all duration-150 text-[clamp(10px,calc(min(100cqw,640px)/var(--n)*0.5),26px)]
                ${letter ? "bg-[#e9e4d8] text-[#1f2328] shadow-[inset_0_-2px_0_rgb(0_0_0/0.15)]" : "bg-white/[0.045] enabled:hover:bg-white/[0.09]"}
                ${isSel ? "ring-2 ring-sky-400 scale-105 z-10" : ""} ${inPreview ? "!bg-sky-300 scale-[1.04]" : ""} ${inLast ? "!bg-amber-200" : ""}
                ${s.last?.cell === i && !preview ? "anim-land" : ""}`}
              style={{ ["--n" as string]: n }}>
              {letter}
            </button>
          );
        })}
      </div>

      <div className="min-h-16 flex flex-col items-center gap-2 text-sm text-muted text-center">
        {myTurn && sel !== null ? (
          <>
            <div className="flex items-center gap-3 h-6">
              {!ch ? "Type or pick a letter" : !ready ? "Loading the dictionary…" : preview
                ? <span className="text-fg anim-land" key={preview.join()}>Makes <b className="tracking-wide">{preview.map((i) => (i === sel ? ch : s.board[i])).join("")}</b> · +{preview.length}</span>
                : <span>No word, no points</span>}
            </div>
            {/* Letter pad for touch screens. */}
            <div className="grid grid-cols-[repeat(13,minmax(0,1fr))] gap-1 w-[min(100cqw,520px)]">
              {"ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map((l) => (
                <button key={l} onClick={() => setCh(l)} className={`h-9 rounded-md text-sm font-semibold transition-colors ${ch === l ? "bg-white text-black" : "bg-white/[0.06] text-fg hover:bg-white/[0.12]"}`}>{l}</button>
              ))}
            </div>
            <div className="flex gap-2">
              <button onClick={() => { setSel(null); setCh(""); }} className="btn-secondary">Cancel</button>
              <button onClick={place} disabled={!ch} className="btn-primary"><Icon name="check" size={18} />Place {ch}</button>
            </div>
          </>
        ) : s.last ? (
          s.last.word
            ? <span key={s.last.cell} className="anim-land">{nameOf(s.last.who)} made <b className="text-fg tracking-wide">{s.last.word}</b> · +{s.last.word.length}</span>
            : <span key={s.last.cell}>{nameOf(s.last.who)} placed {s.board[s.last.cell]}, no word</span>
        ) : myTurn ? "Tap any square to write a letter" : ""}
      </div>
    </div>
  );
}
