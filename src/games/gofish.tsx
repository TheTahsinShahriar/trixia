"use client";
import { useState } from "react";
import type { BoardProps, Outcome, TurnGame } from "@/lib/types";
import { shuffle } from "@/lib/rng";
import { Icon } from "@/components/Icon";
import { PlayingCard, RANK_NAMES, rankOf } from "@/components/PlayingCard";
import { RoundTable } from "@/components/RoundTable";

// Go Fish: ask a player for a rank you hold. If they have any, they hand them all over and you go again.
// If not, go fish: draw one, and if it's the rank you asked for, go again. Four of a kind makes a book. Most books wins.
type S = { players: number; rng: number; hands: number[][]; pile: number[]; books: number[][]; turn: number; log: string; asks: { p: number; rank: number }[] };
type M = { ask: number; from: number };
const ONE = ["ace", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "jack", "queen", "king"];

/** Lays down any complete books in player p's hand (mutates the copy). */
function book(s: S, p: number) {
  for (let r = 0; r < 13; r++) {
    const cards = s.hands[p].filter((id) => rankOf(id) === r);
    if (cards.length === 4) { s.hands[p] = s.hands[p].filter((id) => rankOf(id) !== r); s.books[p] = [...s.books[p], r]; }
  }
}
const totalBooks = (s: S) => s.books.reduce((t, b) => t + b.length, 0);

/** A player with an empty hand draws a card; if the pile is empty too, their turn is skipped. */
function settle(s: S): S {
  for (let guard = 0; guard < s.players + 1 && totalBooks(s) < 13; guard++) {
    if (s.hands[s.turn].length) return s;
    if (s.pile.length) { s.hands[s.turn] = [s.pile.pop()!]; book(s, s.turn); continue; }
    s.turn = (s.turn + 1) % s.players;
  }
  return s;
}

export const game: TurnGame<S, M> = {
  id: "go-fish",
  minPlayers: 2,
  maxPlayers: 6,
  init(players, seed) {
    const [deck, rng] = shuffle([...Array(52).keys()], seed | 0);
    const per = players === 2 ? 7 : 5;
    const s: S = { players, rng, hands: Array.from({ length: players }, (_, p) => deck.slice(p * per, (p + 1) * per)), pile: deck.slice(players * per), books: Array.from({ length: players }, () => []), turn: 0, log: "", asks: [] };
    for (let p = 0; p < players; p++) book(s, p);
    return settle(s);
  },
  current: (s) => s.turn,
  apply(prev, m) {
    const me = prev.turn;
    if (totalBooks(prev) >= 13 || m.from === me || m.from < 0 || m.from >= prev.players || !prev.hands[m.from].length) return prev;
    if (!prev.hands[me].some((id) => rankOf(id) === m.ask)) return prev;
    const s: S = { ...prev, hands: prev.hands.map((h) => [...h]), books: prev.books.map((b) => [...b]), pile: [...prev.pile], asks: [...prev.asks.slice(-12), { p: me, rank: m.ask }] };
    const got = s.hands[m.from].filter((id) => rankOf(id) === m.ask);
    const who = `Player ${me + 1}`, them = `Player ${m.from + 1}`;
    if (got.length) {
      s.hands[m.from] = s.hands[m.from].filter((id) => rankOf(id) !== m.ask);
      s.hands[me] = [...s.hands[me], ...got];
      s.log = `${them} handed ${who} ${got.length === 1 ? `one ${ONE[m.ask]}` : `${got.length} ${RANK_NAMES[m.ask].toLowerCase()}`}`;
      book(s, me);
      return settle(s);
    }
    // Go fish.
    const card = s.pile.pop();
    if (card !== undefined) s.hands[me] = [...s.hands[me], card];
    const lucky = card !== undefined && rankOf(card) === m.ask;
    s.log = `${them} said go fish${lucky ? `, and ${who} fished one up!` : ""}`;
    book(s, me);
    if (!lucky) s.turn = (me + 1) % s.players;
    return settle(s);
  },
  outcome(s): Outcome {
    if (totalBooks(s) < 13) return null;
    const n = s.books.map((b) => b.length), best = Math.max(...n);
    return n.filter((x) => x === best).length > 1 ? { winner: null, draw: true } : { winner: n.indexOf(best) };
  },
  ai(s) {
    const me = s.turn, hand = s.hands[me];
    const counts = new Map<number, number>();
    hand.forEach((id) => counts.set(rankOf(id), (counts.get(rankOf(id)) ?? 0) + 1));
    const others = [...Array(s.players).keys()].filter((p) => p !== me && s.hands[p].length);
    // Remember who asked for what: they still hold that rank unless they've since lost it.
    for (const a of [...s.asks].reverse()) if (a.p !== me && counts.has(a.rank) && others.includes(a.p)) return { ask: a.rank, from: a.p };
    const rank = [...counts.entries()].sort((a, b) => b[1] - a[1] || Math.random() - 0.5)[0][0];
    return { ask: rank, from: others[Math.floor(Math.random() * others.length)] };
  },
  aiDelay: () => 1000,
};

export function Board({ state: s, onMove, disabled, mySeats, names }: BoardProps<S, M>) {
  const [rank, setRank] = useState<number | null>(null);
  const [revealed, setRevealed] = useState<number | null>(null);
  const shared = mySeats.length > 1;
  const viewer = shared ? s.turn : mySeats[0] ?? 0;
  const over = totalBooks(s) >= 13;
  const hidden = shared && revealed !== s.turn && !over;
  const myTurn = !disabled && s.turn === viewer && !over;
  const nameOf = (p: number) => names?.[p] ?? `Player ${p + 1}`;
  const others = [...Array(s.players).keys()].map((i) => (viewer + 1 + i) % s.players).filter((p) => p !== viewer); // turn order from your left
  const hand = [...(s.hands[viewer] ?? [])].sort((a, b) => rankOf(a) - rankOf(b) || a - b);
  const ask = (from: number) => { if (rank !== null) { onMove({ ask: rank, from }); setRank(null); } };
  const log = s.log.replace(/Player (\d)/g, (_, n) => nameOf(Number(n) - 1));

  return (
    <div className="flex flex-col items-center gap-5 w-[min(100cqw,800px)] [--cw:clamp(66px,min(21cqw,17cqh),156px)]">
      <RoundTable seats={others.map((p) => {
          const target = myTurn && rank !== null && s.hands[p].length > 0;
          return (
            <button key={p} disabled={!target} onClick={() => ask(p)}
              className={`flex flex-col items-center gap-2 rounded-xl p-2 transition-colors ${target ? "ring-2 ring-[#4b6fd6]/70 hover:bg-white/[0.04] cursor-pointer" : ""}`}>
              <div className="flex [--cw:clamp(38px,7cqw,58px)]">
                {[...Array(Math.min(s.hands[p].length, 10))].map((_, j) => <PlayingCard key={j} className={j ? "-ml-[calc(var(--cw)*0.74)]" : ""} />)}
              </div>
              <div className={`text-sm flex items-center gap-1.5 ${s.turn === p ? "text-fg" : "text-muted"}`}>
                {s.turn === p && <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />}
                <span className="flex flex-col items-center leading-tight text-xs sm:text-sm"><span>{nameOf(p)}</span><span className="text-faint">{s.hands[p].length} cards · {s.books[p].length} books</span></span>
              </div>
              {target && <span className="text-xs text-[#8aa4f0]">Ask {nameOf(p)}</span>}
            </button>
          );
        })}>
        <div className="flex items-center gap-6">
        <div className="relative"><PlayingCard /><span className="absolute -bottom-5 inset-x-0 text-center text-xs text-faint">{s.pile.length}</span></div>
        <div className="text-sm text-muted max-w-80 min-h-10 flex items-center">{log}</div>
      </div>
      </RoundTable>

      {hidden ? (
        <button onClick={() => setRevealed(s.turn)} className="btn-primary"><Icon name="visibility" size={18} />Show {nameOf(s.turn)}&apos;s hand</button>
      ) : (
        <div className="flex flex-col items-center gap-3 w-full">
          <div className="flex justify-center max-w-full overflow-x-auto pt-5 pb-2 px-4">
            {hand.map((id, j) => (
              <PlayingCard key={id} id={id} lift={myTurn} selected={rank === rankOf(id)} onClick={myTurn ? () => setRank(rank === rankOf(id) ? null : rankOf(id)) : undefined}
                className={`fade-up ${j ? "-ml-[calc(var(--cw)*0.32)]" : ""}`} />
            ))}
          </div>
          <div className="text-sm text-muted h-9 flex items-center gap-2">
            {myTurn && rank === null && "Pick a card to ask for"}
            {myTurn && rank !== null && (others.length === 1
              ? <button onClick={() => ask(others[0])} className="btn-primary">Ask {nameOf(others[0])} for {RANK_NAMES[rank].toLowerCase()}</button>
              : `Now pick who to ask for ${RANK_NAMES[rank].toLowerCase()}`)}
          </div>
          {s.books[viewer].length > 0 && (
            <div className="flex items-center gap-2 text-sm text-muted">Your books
              <div className="flex gap-1 [--cw:30px]">{s.books[viewer].map((r) => <PlayingCard key={r} id={r} />)}</div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
