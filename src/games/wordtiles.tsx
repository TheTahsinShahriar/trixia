"use client";
import { useState, useSyncExternalStore } from "react";
import type { BoardProps, Outcome, TurnGame } from "@/lib/types";
import { shuffle } from "@/lib/rng";
import { Icon } from "@/components/Icon";
import { dictReady, isWord, onDict, wordsOfLength } from "./words/dict";

// Word Tiles: a crossword game on a 15×15 board. Make words from your seven letter tiles, crossing what's there.
// Bonus squares double or triple a letter or a whole word; using all seven tiles at once earns 50 extra.
// Words are checked against the dictionary in each player's browser; the reducer checks placement and scores.
const N = 15, CENTRE = 7 * N + 7, RACK = 7, BINGO = 50;

// 100 tiles: counts and points per letter, plus two blanks ("?") worth nothing that can be any letter.
const COUNTS: Record<string, number> = { A: 9, B: 2, C: 2, D: 4, E: 12, F: 2, G: 3, H: 2, I: 8, J: 1, K: 1, L: 4, M: 2, N: 6, O: 8, P: 2, Q: 1, R: 6, S: 5, T: 6, U: 4, V: 2, W: 2, X: 1, Y: 2, Z: 1, "?": 2 };
const POINTS: Record<string, number> = { A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5, L: 1, M: 3, N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 2, V: 5, W: 4, X: 8, Y: 4, Z: 10, "?": 0 };
export const TILE: string[] = Object.entries(COUNTS).flatMap(([l, n]) => Array(n).fill(l));

// Bonus squares, listed for one eighth of the board and mirrored into the rest.
type Bonus = "TW" | "DW" | "TL" | "DL";
const OCTANT: [Bonus, number, number][] = [
  ["TW", 0, 0], ["TW", 0, 7], ["DW", 1, 1], ["DW", 2, 4], ["DW", 4, 6], ["DW", 3, 3],
  ["TL", 1, 5], ["TL", 5, 5], ["DL", 0, 3], ["DL", 2, 6], ["DL", 3, 7], ["DL", 6, 6], ["DL", 1, 2],
];
export const BONUS: (Bonus | null)[] = Array(N * N).fill(null);
for (const [b, r, c] of OCTANT)
  for (const [y, x] of [[r, c], [c, r], [14 - r, c], [r, 14 - c], [14 - r, 14 - c], [c, 14 - r], [14 - c, r], [14 - c, 14 - r]]) BONUS[y * N + x] = b;
BONUS[CENTRE] = "DW";

type Cell = { t: number; ch: string } | null; // ch: the letter shown (a blank's chosen letter)
export type Place = { i: number; t: number; ch: string };
type S = {
  players: number; rng: number; bag: number[]; racks: number[][]; board: Cell[]; scores: number[];
  turn: number; scoreless: number; over: boolean; last: { who: number; cells: number[]; words: string[]; score: number; kind: "play" | "swap" | "pass" } | null;
};
type M = { place: Place[] } | { swap: number[] } | { pass: true };

const valueOf = (t: number) => POINTS[TILE[t]];
const rackSum = (r: number[]) => r.reduce((a, t) => a + valueOf(t), 0);

/** Check where tiles go and score the result. `words` are the words formed (to check against the dictionary). */
export function evaluate(board: Cell[], pl: Place[]): { ok: false; err: string } | { ok: true; words: { word: string; score: number }[]; score: number } {
  if (!pl.length) return { ok: false, err: "Place some tiles" };
  const cells = pl.map((p) => p.i);
  if (new Set(cells).size !== cells.length || cells.some((i) => i < 0 || i >= N * N || board[i])) return { ok: false, err: "Those squares aren't free" };
  const rows = new Set(cells.map((i) => Math.floor(i / N))), cols = new Set(cells.map((i) => i % N));
  if (rows.size > 1 && cols.size > 1) return { ok: false, err: "Tiles must be in one line" };
  const step = rows.size === 1 && cells.length > 1 ? 1 : cols.size === 1 && cells.length > 1 ? N : 1;
  const at = (i: number): string | null => pl.find((p) => p.i === i)?.ch ?? board[i]?.ch ?? null;
  // No gaps between the first and last new tile.
  const lo = Math.min(...cells), hi = Math.max(...cells);
  for (let i = lo; i <= hi; i += step) if (!at(i)) return { ok: false, err: "Leave no gaps" };
  const empty = board.every((c) => !c);
  if (empty && (!cells.includes(CENTRE) || cells.length < 2)) return { ok: false, err: "The first word must cross the centre star" };
  const nb = (i: number) => [i - N, i + N, i % N ? i - 1 : -1, i % N < N - 1 ? i + 1 : -1].filter((j) => j >= 0 && j < N * N);
  const touches = cells.some((i) => nb(i).some((j) => board[j])) || (() => { for (let i = lo; i <= hi; i += step) if (board[i]) return true; return false; })();
  if (!empty && !touches) return { ok: false, err: "Words must connect to the tiles already down" };

  // Every word of two or more letters through a new tile, across and down.
  const words: { word: string; score: number }[] = [];
  const seen = new Set<string>();
  const newAt = new Map(pl.map((p) => [p.i, p]));
  for (const i of cells)
    for (const d of [1, N]) {
      const prev = (j: number) => (d === 1 ? (j % N ? j - 1 : -1) : j - N);
      const next = (j: number) => (d === 1 ? (j % N < N - 1 ? j + 1 : -1) : j + N < N * N ? j + N : -1);
      let s = i;
      while (prev(s) >= 0 && at(prev(s))) s = prev(s);
      const run: number[] = [];
      for (let j = s; j >= 0 && at(j); j = next(j)) run.push(j);
      if (run.length < 2 || seen.has(`${s}:${d}`)) continue;
      seen.add(`${s}:${d}`);
      let sum = 0, mult = 1;
      for (const j of run) {
        const p = newAt.get(j);
        const v = p ? valueOf(p.t) : valueOf(board[j]!.t);
        const b = p ? BONUS[j] : null;
        sum += v * (b === "DL" ? 2 : b === "TL" ? 3 : 1);
        if (b === "DW") mult *= 2;
        if (b === "TW") mult *= 3;
      }
      words.push({ word: run.map((j) => at(j)).join(""), score: sum * mult });
    }
  if (!words.length) return { ok: false, err: "Make a word of at least two letters" };
  return { ok: true, words, score: words.reduce((a, w) => a + w.score, 0) + (pl.length === RACK ? BINGO : 0) };
}

function finish(s: S): S {
  // When the game ends, everyone loses what's left in their rack; whoever went out gains it.
  const left = s.racks.map(rackSum);
  const out = s.racks.findIndex((r) => !r.length);
  const scores = s.scores.map((x, p) => x - left[p] + (p === out ? left.reduce((a, b) => a + b, 0) : 0));
  return { ...s, scores, over: true };
}

export const game: TurnGame<S, M> = {
  id: "word-tiles",
  minPlayers: 2,
  maxPlayers: 4,
  init(players, seed) {
    const [bag, rng] = shuffle([...TILE.keys()], seed | 0);
    const racks = Array.from({ length: players }, () => bag.splice(-RACK));
    return { players, rng, bag, racks, board: Array(N * N).fill(null), scores: Array(players).fill(0), turn: 0, scoreless: 0, over: false, last: null };
  },
  current: (s) => s.turn,
  apply(s, m) {
    if (s.over) return s;
    const me = s.turn, next = (me + 1) % s.players, rack = s.racks[me];
    if ("pass" in m) {
      const t = { ...s, turn: next, scoreless: s.scoreless + 1, last: { who: me, cells: [], words: [], score: 0, kind: "pass" as const } };
      return t.scoreless >= s.players * 2 ? finish(t) : t;
    }
    if ("swap" in m) {
      const ids = m.swap;
      if (!ids.length || ids.length > RACK || s.bag.length < RACK || new Set(ids).size !== ids.length || !ids.every((t) => rack.includes(t))) return s;
      const keep = rack.filter((t) => !ids.includes(t));
      const drawn = s.bag.slice(-ids.length);
      const [bag, rng] = shuffle([...s.bag.slice(0, -ids.length), ...ids], s.rng);
      const t = { ...s, rng, bag, racks: s.racks.map((r, p) => (p === me ? [...keep, ...drawn] : r)), turn: next, scoreless: s.scoreless + 1, last: { who: me, cells: [], words: [], score: 0, kind: "swap" as const } };
      return t.scoreless >= s.players * 2 ? finish(t) : t;
    }
    const pl = m.place;
    if (!pl.every((p) => rack.includes(p.t) && /^[A-Z]$/.test(p.ch) && (TILE[p.t] === "?" || TILE[p.t] === p.ch)) || new Set(pl.map((p) => p.t)).size !== pl.length) return s;
    const r = evaluate(s.board, pl);
    if (!r.ok) return s;
    const board = [...s.board];
    for (const p of pl) board[p.i] = { t: p.t, ch: p.ch };
    const kept = rack.filter((t) => !pl.some((p) => p.t === t));
    const n = Math.min(RACK - kept.length, s.bag.length);
    const racks = s.racks.map((rr, p) => (p === me ? [...kept, ...s.bag.slice(s.bag.length - n)] : rr));
    const t: S = {
      ...s, board, racks, bag: s.bag.slice(0, s.bag.length - n), scores: s.scores.map((x, p) => (p === me ? x + r.score : x)),
      turn: next, scoreless: 0, last: { who: me, cells: pl.map((p) => p.i), words: r.words.map((w) => w.word), score: r.score, kind: "play" },
    };
    return !racks[me].length && !t.bag.length ? finish(t) : t;
  },
  outcome(s): Outcome {
    if (!s.over) return null;
    const best = Math.max(...s.scores);
    return s.scores.filter((x) => x === best).length > 1 ? { winner: null, draw: true } : { winner: s.scores.indexOf(best) };
  },
  ai(s) {
    const move = findMove(s.board, s.racks[s.turn], 650);
    if (move) return { place: move };
    if (s.bag.length >= RACK) {
      // Throw back the awkward letters: duplicates and the heavy ones.
      const rack = s.racks[s.turn];
      const bad = rack.filter((t, k) => valueOf(t) >= 5 || rack.findIndex((u) => TILE[u] === TILE[t]) !== k);
      return { swap: (bad.length ? bad : rack).slice(0, 4) };
    }
    return { pass: true };
  },
  aiDelay: () => (dictReady() ? 700 : 2500),
};

/**
 * Computer move search: for every row and column, every stretch of squares that could hold a word using some of
 * the rack, try the dictionary words of that length that fit the letters already there. Bounded by `budget` ms.
 */
export function findMove(board: Cell[], rack: number[], budget: number): Place[] | null {
  if (!dictReady()) return null;
  const t0 = Date.now();
  const have = new Array(26).fill(0);
  let blanks = 0;
  for (const t of rack) { if (TILE[t] === "?") blanks++; else have[TILE[t].charCodeAt(0) - 65]++; }
  const empty = board.every((c) => !c);
  const lines: number[][] = [];
  for (let k = 0; k < N; k++) {
    lines.push([...Array(N).keys()].map((x) => k * N + x));
    lines.push([...Array(N).keys()].map((y) => y * N + k));
  }
  const near = (i: number) => [i - N, i + N, i % N ? i - 1 : -1, i % N < N - 1 ? i + 1 : -1].some((j) => j >= 0 && j < N * N && board[j]);
  let best: { pl: Place[]; score: number } | null = null;
  const order = lines.map((l, k) => [l, (k * 7919) % 30] as const).sort((a, b) => a[1] - b[1]).map(([l]) => l);
  for (const line of order) {
    if (empty && !line.includes(CENTRE)) continue;
    for (let len = 2; len <= Math.min(N, 10); len++) {
      if (Date.now() - t0 > budget) return best?.pl ?? null;
      const words = wordsOfLength(len);
      for (let p = 0; p + len <= N; p++) {
        const seg = line.slice(p, p + len);
        if (p > 0 && board[line[p - 1]]) continue;
        if (p + len < N && board[line[p + len]]) continue;
        const free = seg.filter((i) => !board[i]);
        if (!free.length || free.length > rack.length) continue;
        if (empty ? !seg.includes(CENTRE) : !(seg.some((i) => board[i]) || free.some(near))) continue;
        const fixed = seg.map((i) => board[i]?.ch.toLowerCase() ?? null);
        for (const w of words) {
          let ok = true;
          const need = have.slice();
          let wild = blanks;
          for (let k = 0; k < len && ok; k++) {
            const f = fixed[k];
            if (f) { if (w[k] !== f) ok = false; continue; }
            const c = w.charCodeAt(k) - 97;
            if (need[c] > 0) need[c]--; else if (wild > 0) wild--; else ok = false;
          }
          if (!ok) continue;
          // Assign real tiles to the free squares (letters first, blanks for the rest).
          const pool = [...rack];
          const pl: Place[] = [];
          for (let k = 0; k < len; k++) {
            if (fixed[k]) continue;
            const L = w[k].toUpperCase();
            let idx = pool.findIndex((t) => TILE[t] === L);
            if (idx < 0) idx = pool.findIndex((t) => TILE[t] === "?");
            pl.push({ i: seg[k], t: pool[idx], ch: L });
            pool.splice(idx, 1);
          }
          const r = evaluate(board, pl);
          if (!r.ok || !r.words.every((x) => isWord(x.word))) continue;
          // Small preference for keeping blanks and the S tiles for later.
          const v = r.score - pl.filter((x) => TILE[x.t] === "?").length * 8 - pl.filter((x) => TILE[x.t] === "S").length * 2;
          if (!best || v > best.score) best = { pl, score: v };
        }
      }
    }
  }
  return best?.pl ?? null;
}

/* ---------- view ---------- */

const BONUS_STYLE: Record<Bonus, { bg: string; label: string }> = {
  TW: { bg: "#7d3532", label: "3W" }, DW: { bg: "#6b4f22", label: "2W" }, TL: { bg: "#2d3f72", label: "3L" }, DL: { bg: "#24503d", label: "2L" },
};

function Tile({ ch, t, pending, recent, size = "board" }: { ch: string; t: number; pending?: boolean; recent?: boolean; size?: "board" | "rack" }) {
  const blank = TILE[t] === "?";
  return (
    <span className={`relative w-full h-full rounded-[14%] flex items-center justify-center select-none font-semibold shadow-[0_1px_2px_rgb(0_0_0/0.45)]
      ${pending ? "bg-[#fff4d6] ring-2 ring-[#4b6fd6]" : recent ? "bg-[#f3eedf] ring-2 ring-[#e9a93c]/80" : "bg-[#ece8df]"} text-[#1f2328]`}
      style={{ fontSize: size === "rack" ? "clamp(18px, 4.2cqw, 26px)" : "min(2.9cqw, 2.9cqh, 24px)" }}>
      <span className={blank ? "text-[#4b6fd6]" : ""}>{ch}</span>
      {!blank && <span className="absolute right-[8%] bottom-[4%] leading-none" style={{ fontSize: size === "rack" ? "clamp(8px, 1.6cqw, 11px)" : "min(1.15cqw, 1.15cqh, 9px)" }}>{valueOf(t)}</span>}
    </span>
  );
}

export function Board({ state: s, onMove, disabled, mySeats, names }: BoardProps<S, M>) {
  const ready = useSyncExternalStore(onDict, dictReady, () => false);
  const [pending, setPending] = useState<Place[]>([]);
  const [sel, setSel] = useState<number | null>(null); // a rack tile picked up
  const [order, setOrder] = useState<number[] | null>(null); // your own rack order (shuffled by you)
  const [swapping, setSwapping] = useState<number[] | null>(null);
  const [blankAt, setBlankAt] = useState<{ i: number; t: number } | null>(null);
  const [revealed, setRevealed] = useState<number | null>(null);
  const [seenTurn, setSeenTurn] = useState(-1);
  const shared = mySeats.length > 1;
  const viewer = shared ? s.turn : mySeats[0] ?? 0;
  const hidden = shared && revealed !== s.turn && !s.over;
  const myTurn = !disabled && s.turn === viewer && !s.over;
  const nameOf = (p: number) => names?.[p] ?? `Player ${p + 1}`;

  // A new turn clears anything left half-placed.
  const turnKey = s.scores.reduce((a, b) => a + b, 0) * 100 + s.bag.length * 7 + s.turn;
  if (turnKey !== seenTurn) { setSeenTurn(turnKey); setPending([]); setSel(null); setSwapping(null); setBlankAt(null); }

  const rackAll = s.racks[viewer] ?? [];
  const rackOrder = order && order.length === rackAll.length && order.every((t) => rackAll.includes(t)) ? order : rackAll;
  const inRack = rackOrder.filter((t) => !pending.some((p) => p.t === t));
  const ev = pending.length ? evaluate(s.board, pending) : null;
  const bad = ev && ev.ok && ready ? ev.words.filter((w) => !isWord(w.word)).map((w) => w.word) : [];
  const canPlay = myTurn && ev?.ok && ready && !bad.length;

  const tapCell = (i: number) => {
    if (!myTurn || swapping) return;
    const here = pending.find((p) => p.i === i);
    if (here) { setPending(pending.filter((p) => p.i !== i)); return; }
    if (s.board[i] || sel === null) return;
    if (TILE[sel] === "?") { setBlankAt({ i, t: sel }); return; }
    setPending([...pending, { i, t: sel, ch: TILE[sel] }]);
    setSel(inRack.find((t) => t !== sel) ?? null);
  };
  const tapRack = (t: number) => {
    if (!myTurn) return;
    if (swapping) { setSwapping(swapping.includes(t) ? swapping.filter((x) => x !== t) : [...swapping, t]); return; }
    setSel(sel === t ? null : t);
  };

  return (
    <div className="flex flex-col items-center gap-3 w-[min(100cqw,calc(100cqh-250px),640px)] max-sm:w-[min(100cqw,calc(100cqh-270px))]">
      <div className="w-full flex flex-wrap justify-center gap-x-6 gap-y-1 text-sm">
        {s.scores.map((sc, p) => (
          <span key={p} className={`flex items-center gap-1.5 ${s.turn === p && !s.over ? "text-fg" : "text-muted"}`}>
            {s.turn === p && !s.over && <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />}
            {nameOf(p)} <b key={sc} className="text-fg text-base font-semibold tabular-nums anim-land">{sc}</b>
          </span>
        ))}
        <span className="text-faint">· {s.bag.length} in the bag</span>
      </div>

      <div className="w-full aspect-square grid grid-cols-15 gap-[2px] p-[2px] rounded-lg bg-[#16191d] border border-line-strong select-none" style={{ gridTemplateColumns: `repeat(${N}, minmax(0, 1fr))` }}>
        {s.board.map((c, i) => {
          const p = pending.find((x) => x.i === i);
          const b = BONUS[i];
          const target = myTurn && sel !== null && !c && !p && !swapping;
          return (
            <button key={i} onClick={() => tapCell(i)} disabled={!myTurn || (!!c && !p)} aria-label={`Square ${Math.floor(i / N) + 1}, ${(i % N) + 1}`}
              className={`relative aspect-square rounded-[3px] flex items-center justify-center ${target ? "hover:brightness-150 cursor-pointer" : ""}`}
              style={{ background: c || p ? "transparent" : b ? BONUS_STYLE[b].bg : "#262b31" }}>
              {c ? <Tile ch={c.ch} t={c.t} recent={s.last?.cells.includes(i)} />
                : p ? <span className="w-full h-full anim-land"><Tile ch={p.ch} t={p.t} pending /></span>
                : i === CENTRE ? <Icon name="star" size={14} className="text-[#e9a93c]" fill />
                : b ? <span className="text-white/55 font-semibold" style={{ fontSize: "min(1.5cqw, 1.5cqh, 11px)" }}>{BONUS_STYLE[b].label}</span> : null}
            </button>
          );
        })}
      </div>

      <div className="text-sm h-5 text-center">
        {!ready ? <span className="text-muted">Loading the dictionary…</span>
          : pending.length && ev ? (ev.ok ? (bad.length ? <span className="text-[#e5484d]">Not in the dictionary: {bad.join(", ")}</span>
            : <span className="text-fg">{ev.words.map((w) => w.word).join(", ")} · <b>{ev.score}</b>{pending.length === RACK ? " incl. 50 bonus" : ""}</span>) : <span className="text-muted">{ev.err}</span>)
          : s.last ? <span className="text-muted">{nameOf(s.last.who)} {s.last.kind === "play" ? <>played {s.last.words.join(", ")} for <b className="text-fg">{s.last.score}</b></> : s.last.kind === "swap" ? "swapped tiles" : "passed"}</span>
          : <span className="text-muted">First word goes through the star</span>}
      </div>

      {hidden ? (
        <button onClick={() => setRevealed(s.turn)} className="btn-primary"><Icon name="visibility" size={18} />Show {nameOf(s.turn)}&apos;s tiles</button>
      ) : (
        <>
          {/* Rack: tap a tile, then a square. Tap a placed tile to take it back. */}
          <div className="flex gap-[clamp(4px,1.2cqw,8px)] justify-center">
            {inRack.map((t) => {
              const on = sel === t || swapping?.includes(t);
              return (
                <button key={t} onClick={() => tapRack(t)} disabled={!myTurn}
                  className={`w-[clamp(40px,10cqw,54px)] aspect-square transition-transform duration-150 ${on ? "-translate-y-2" : myTurn ? "hover:-translate-y-1" : ""} ${swapping?.includes(t) ? "opacity-60" : ""}`}>
                  <span className={`block w-full h-full rounded-[14%] ${on ? "ring-2 ring-[#4b6fd6] ring-offset-2 ring-offset-bg" : ""}`}><Tile ch={TILE[t] === "?" ? "" : TILE[t]} t={t} size="rack" /></span>
                </button>
              );
            })}
          </div>

          {blankAt ? (
            <div className="flex flex-col items-center gap-2">
              <span className="text-sm text-muted">Which letter is the blank?</span>
              <div className="grid grid-cols-9 sm:grid-cols-13 gap-1">
                {"ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map((L) => (
                  <button key={L} onClick={() => { setPending([...pending, { ...blankAt, ch: L }]); setBlankAt(null); setSel(null); }}
                    className="w-9 h-9 rounded-md border border-line-strong text-sm font-semibold hover:bg-white/10">{L}</button>
                ))}
              </div>
            </div>
          ) : myTurn && (
            <div className="flex flex-wrap justify-center gap-2">
              {swapping ? (
                <>
                  <button onClick={() => swapping.length && onMove({ swap: swapping })} disabled={!swapping.length} className="btn-primary">Swap {swapping.length || ""}</button>
                  <button onClick={() => setSwapping(null)} className="btn-secondary">Cancel</button>
                </>
              ) : (
                <>
                  <button onClick={() => canPlay && onMove({ place: pending })} disabled={!canPlay} className="btn-primary"><Icon name="check" size={18} />Play{ev?.ok ? ` ${ev.score}` : ""}</button>
                  {pending.length > 0 && <button onClick={() => setPending([])} className="btn-secondary"><Icon name="undo" size={18} />Recall</button>}
                  <button onClick={() => setOrder([...rackOrder].sort(() => Math.random() - 0.5))} className="btn-secondary" aria-label="Shuffle rack"><Icon name="shuffle" size={18} /></button>
                  {s.bag.length >= RACK && <button onClick={() => { setPending([]); setSwapping([]); }} className="btn-secondary">Swap</button>}
                  <button onClick={() => onMove({ pass: true })} className="btn-secondary">Pass</button>
                </>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
