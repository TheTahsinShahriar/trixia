"use client";
import { useState } from "react";
import type { BoardProps, Outcome, TurnGame } from "@/lib/types";
import { shuffle } from "@/lib/rng";
import { RevealGate } from "./cards";

// Border Flags: nine flags stand between two players. Each turn, play one card to your side of a flag (three
// cards per side), then draw. When both sides of a flag are full, the stronger three-card set takes it.
// Take five flags, or three side by side, to win.
const FLAGS = 9, HAND = 7, COLORS = 6, MAXV = 10;
type S = {
  rng: number; deck: number[]; hands: [number[], number[]]; sides: [number[][], number[][]];
  done: (number | null)[]; first: (number | null)[]; owner: (number | null)[]; turn: number; winner: number | null; last: { p: number; f: number } | null;
};
type M = { card: number; flag: number } | { pass: true };

// Card id: colour * 10 + (value - 1). Values 1–10 in six colours.
const colorOf = (c: number) => Math.floor(c / MAXV), valueOf = (c: number) => (c % MAXV) + 1;
const HEX = ["#e5484d", "#f0a63a", "#3a9f6f", "#4b8fe0", "#ece8df", "#2fb5b5"];

/** Strength of a full three-card set: colour run > three of a kind > same colour > run > anything; ties by total. */
export function strength(cards: number[]) {
  const v = cards.map(valueOf).sort((a, b) => a - b), sum = v[0] + v[1] + v[2];
  const flush = cards.every((c) => colorOf(c) === colorOf(cards[0]));
  const run = v[1] === v[0] + 1 && v[2] === v[1] + 1;
  const trips = v[0] === v[2];
  const kind = flush && run ? 4 : trips ? 3 : flush ? 2 : run ? 1 : 0;
  return kind * 100 + sum;
}
const KIND_NAME = ["Total", "Run", "Colour", "Three of a kind", "Colour run"];

/** Can a side holding `cards` still beat `target`, using cards nobody has played yet? */
function canBeat(cards: number[], target: number, pool: number[]) {
  const need = 3 - cards.length;
  if (need === 0) return strength(cards) > target;
  for (let i = 0; i < pool.length; i++) {
    if (need === 1) { if (strength([...cards, pool[i]]) > target) return true; continue; }
    for (let j = i + 1; j < pool.length; j++) {
      if (need === 2) { if (strength([...cards, pool[i], pool[j]]) > target) return true; continue; }
      for (let k = j + 1; k < pool.length; k++) if (strength([pool[i], pool[j], pool[k]]) > target) return true;
    }
  }
  return false;
}

/** Award every flag that's decided: both sides full, or one side full and provably unbeatable. */
function settle(s: S): S {
  const onBoard = new Set(s.sides.flat(2));
  const pool = [...Array(COLORS * MAXV).keys()].filter((c) => !onBoard.has(c));
  const owner = s.owner.map((o, f) => {
    if (o !== null) return o;
    const [a, b] = [s.sides[0][f], s.sides[1][f]];
    if (a.length === 3 && b.length === 3) { const sa = strength(a), sb = strength(b); return sa > sb ? 0 : sb > sa ? 1 : s.first[f]!; }
    // Ties go to whoever finished first, so the other side has to do strictly better.
    if (a.length === 3 && !canBeat(b, strength(a), pool)) return 0;
    if (b.length === 3 && !canBeat(a, strength(b), pool)) return 1;
    return null;
  });
  // Five flags, or three neighbours.
  let winner: number | null = null;
  for (const p of [0, 1]) {
    if (owner.filter((o) => o === p).length >= 5) winner = p;
    for (let i = 0; i + 2 < FLAGS; i++) if (owner[i] === p && owner[i + 1] === p && owner[i + 2] === p) winner = p;
  }
  if (winner === null && owner.every((o) => o !== null)) winner = owner.filter((o) => o === 0).length >= 5 ? 0 : 1;
  return { ...s, owner, winner };
}
const canPlay = (s: S, p: number) => s.hands[p].length > 0 && s.sides[p].some((side, f) => side.length < 3 && s.owner[f] === null);

export const game: TurnGame<S, M> = {
  id: "border-flags",
  minPlayers: 2,
  maxPlayers: 2,
  init(_, seed) {
    const [deck, rng] = shuffle([...Array(COLORS * MAXV).keys()], seed | 0);
    const hands: [number[], number[]] = [deck.splice(-HAND), deck.splice(-HAND)];
    const empty = () => Array.from({ length: FLAGS }, () => [] as number[]);
    return { rng, deck, hands, sides: [empty(), empty()], done: [], first: Array(FLAGS).fill(null), owner: Array(FLAGS).fill(null), turn: 0, winner: null, last: null };
  },
  current: (s) => s.turn,
  apply(s, m) {
    if (s.winner !== null) return s;
    const me = s.turn;
    if ("pass" in m) return canPlay(s, me) ? s : { ...s, turn: 1 - me };
    const { card, flag } = m;
    if (!s.hands[me].includes(card) || flag < 0 || flag >= FLAGS || s.owner[flag] !== null || s.sides[me][flag].length >= 3) return s;
    const sides = s.sides.map((side, p) => (p === me ? side.map((x, f) => (f === flag ? [...x, card] : x)) : side)) as S["sides"];
    const first = s.first.map((x, f) => (f === flag && x === null && sides[me][f].length === 3 ? me : x));
    const deck = s.deck.slice(0, -1);
    const hand = [...s.hands[me].filter((c) => c !== card), ...(s.deck.length ? [s.deck[s.deck.length - 1]] : [])];
    const hands = (me === 0 ? [hand, s.hands[1]] : [s.hands[0], hand]) as S["hands"];
    const t = settle({ ...s, sides, first, deck: s.deck.length ? deck : s.deck, hands, last: { p: me, f: flag } });
    if (t.winner === null && !canPlay(t, 0) && !canPlay(t, 1)) {
      // Out of cards with flags still open: most flags wins; level is a draw.
      const [a, b] = [0, 1].map((p) => t.owner.filter((o) => o === p).length);
      return { ...t, winner: a === b ? -1 : a > b ? 0 : 1 };
    }
    return { ...t, turn: canPlay(t, 1 - me) ? 1 - me : me };
  },
  outcome: (s): Outcome => (s.winner === null ? null : s.winner < 0 ? { winner: null, draw: true } : { winner: s.winner }),
  ai(s) {
    const me = s.turn, op = 1 - me;
    if (!canPlay(s, me)) return { pass: true };
    let best: M = { pass: true }, score = -Infinity;
    for (const card of s.hands[me]) for (let f = 0; f < FLAGS; f++) {
      const mine = s.sides[me][f];
      if (s.owner[f] !== null || mine.length >= 3) continue;
      const cards = [...mine, card];
      let v = valueOf(card) * 0.6;
      // How well the cards hang together: shared colour, close values, pairs.
      const cols = new Set(cards.map(colorOf)).size, vals = cards.map(valueOf).sort((a, b) => a - b);
      const spread = vals[vals.length - 1] - vals[0];
      if (cards.length > 1) {
        if (cols === 1) v += 9;
        if (new Set(vals).size === 1) v += 10;
        else if (new Set(vals).size === vals.length && spread <= 2) v += cols === 1 ? 14 : 7;
        else v -= spread * 0.8;
      }
      if (cards.length === 3) {
        const theirs = s.sides[op][f];
        const st = strength(cards);
        // Finishing first hands them the last word, so only close out early with a strong set.
        v += theirs.length === 3 ? (st > strength(theirs) ? 30 : -25) : st >= 200 ? st / 25 : -6 + st / 40;
      } else if (s.sides[op][f].length === 3 && cards.length < 3) {
        v += 3; // answer a finished side while there is still room to beat it
      }
      // Middle flags help make three in a row; dump weak cards on flags already lost.
      v += f >= 2 && f <= 6 ? 1 : 0;
      v += Math.random() * 1.5;
      if (v > score) { score = v; best = { card, flag: f }; }
    }
    return best;
  },
  aiDelay: () => 650,
};

/* ---------- view ---------- */

function Card({ id, small, onClick, selected, faded }: { id?: number; small?: boolean; onClick?: () => void; selected?: boolean; faded?: boolean }) {
  const Tag = onClick ? "button" : "div";
  const base = `${small ? "w-[var(--fw)] h-[calc(var(--fw)*0.62)]" : "w-[clamp(40px,9cqw,60px)] aspect-[5/7]"} rounded-[5px] shrink-0 select-none shadow-[0_1px_3px_rgb(0_0_0/0.35)] transition-transform duration-150`;
  if (id === undefined) return <div className={`${base} bg-[repeating-linear-gradient(45deg,#2b3138_0_4px,#252a30_4px_8px)] border border-white/70`} />;
  const c = HEX[colorOf(id)];
  return (
    <Tag {...(onClick ? { type: "button" as const, onClick } : {})}
      className={`${base} relative flex items-center justify-center font-semibold border-2 ${onClick ? "hover:-translate-y-1.5 cursor-pointer" : ""} ${selected ? "-translate-y-2.5 ring-2 ring-white" : ""} ${faded ? "opacity-50" : ""}`}
      style={{ background: `color-mix(in oklab, ${c} 22%, #1b1f24)`, borderColor: c, color: c }}>
      <span style={{ fontSize: small ? "calc(var(--fw)*0.36)" : "clamp(16px,3.6cqw,24px)" }}>{valueOf(id)}</span>
    </Tag>
  );
}

export function Board({ state: s, onMove, disabled, mySeats, names }: BoardProps<S, M>) {
  const [sel, setSel] = useState<number | null>(null);
  const [revealed, setRevealed] = useState<number | null>(null);
  const shared = mySeats.length > 1;
  const me = shared ? s.turn : mySeats[0] ?? 0, op = 1 - me;
  const myTurn = !disabled && s.turn === me && s.winner === null;
  const hidden = shared && revealed !== s.turn && s.winner === null;
  const nameOf = (p: number) => names?.[p] ?? `Player ${p + 1}`;
  if (sel !== null && !s.hands[me].includes(sel)) setSel(null);
  const stuck = myTurn && !canPlay(s, me);

  const side = (p: number, f: number, top: boolean) => (
    <div className={`flex ${top ? "flex-col-reverse justify-end" : "flex-col"} items-center gap-[3px] min-h-[calc(var(--fw)*2.1)] ${top ? "justify-end" : ""}`}>
      {s.sides[p][f].map((c, k) => (
        <span key={c} className={s.last?.p === p && s.last.f === f && k === s.sides[p][f].length - 1 ? "anim-land" : ""}>
          <Card id={c} small faded={s.owner[f] !== null && s.owner[f] !== p} />
        </span>
      ))}
    </div>
  );

  return (
    <div className="flex flex-col items-center gap-3 w-[min(100cqw,780px)] [--fw:min(calc((100cqw-80px)/9),52px)]">
      <div className="text-sm flex items-center gap-2 text-muted">
        <span className={s.turn === op && s.winner === null ? "text-fg" : ""}>{nameOf(op)}</span>
        <span className="text-faint">· {s.hands[op].length} cards · {s.owner.filter((o) => o === op).length} flags</span>
      </div>
      <div className="grid grid-cols-9 gap-[6px] w-full justify-items-center">
        {[...Array(FLAGS).keys()].map((f) => side(op, f, true))}
        {[...Array(FLAGS).keys()].map((f) => {
          const o = s.owner[f], open = myTurn && sel !== null && o === null && s.sides[me][f].length < 3;
          const full = s.sides[0][f].length === 3 && s.sides[1][f].length === 3;
          return (
            <button key={f} disabled={!open} onClick={() => { if (sel !== null) { onMove({ card: sel, flag: f }); setSel(null); } }}
              className={`relative w-full flex flex-col items-center py-1.5 rounded-md transition-colors ${open ? "bg-white/10 hover:bg-white/20 cursor-pointer" : ""}`}>
              <span className={`w-full h-[2px] rounded-full ${o === null ? "bg-white/15" : ""}`} style={o !== null ? { background: o === me ? "#3a9f6f" : "#e5484d" } : undefined} />
              <span className={`mt-1 text-[11px] ${o === null ? "text-faint" : "text-fg"} ${o !== null ? "anim-land" : ""}`}
                style={{ translate: o === null ? "0 0" : o === me ? "0 6px" : "0 -6px", transition: "translate 0.3s" }}>
                <svg viewBox="0 0 12 14" className="w-3.5 h-4 inline"><path d="M2 1v12" stroke="currentColor" strokeWidth="1.2" /><path d="M2.6 1.5h8l-2 2.5 2 2.5h-8z" fill={o === null ? "currentColor" : o === me ? "#3a9f6f" : "#e5484d"} /></svg>
              </span>
              {full && o !== null && <span className="text-[9px] text-faint leading-none mt-0.5 hidden sm:block">{KIND_NAME[Math.floor(strength(s.sides[o][f]) / 100)]}</span>}
            </button>
          );
        })}
        {[...Array(FLAGS).keys()].map((f) => side(me, f, false))}
      </div>
      <div className="text-sm text-muted flex items-center gap-2">
        <span className={s.turn === me && s.winner === null ? "text-fg" : ""}>{nameOf(me)}</span>
        <span className="text-faint">· {s.owner.filter((o) => o === me).length} flags · {s.deck.length} left in the deck</span>
      </div>
      {hidden ? (
        <RevealGate name={nameOf(s.turn)} onReveal={() => setRevealed(s.turn)} />
      ) : (
        <div className="flex gap-1.5 justify-center flex-wrap pt-1">
          {s.hands[me].map((c) => (
            <Card key={c} id={c} onClick={myTurn ? () => setSel(sel === c ? null : c) : undefined} selected={sel === c} />
          ))}
        </div>
      )}
      {myTurn && <p className="text-xs text-faint h-4">{stuck ? <button onClick={() => onMove({ pass: true })} className="btn-secondary h-8">Pass</button> : sel === null ? "Pick a card, then a flag" : "Now tap a flag to play it there"}</p>}
    </div>
  );
}
