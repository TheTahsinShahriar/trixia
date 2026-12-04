"use client";
import { useState } from "react";
import type { BoardProps, Outcome, TurnGame } from "@/lib/types";
import { shuffle } from "@/lib/rng";
import { PlayingCard } from "@/components/PlayingCard";
import { Hand, RevealGate, TrickTable, high, sortHand, suitOf, trickWinner } from "./cards";

// Spades, four players in two partnerships (seats 0 & 2 against 1 & 3). Everyone bids how many tricks they'll take
// (0 is a nil bid: +100 if you take none, -100 if you take any). Spades are always trumps and can't be led
// until one has been played. Make your team's bid for 10 a trick plus 1 per extra (a bag); ten bags cost 100.
// Miss it and lose 10 a trick. First team to 300 wins.
const SPADES = 0, TARGET = 300, FLOOR = -200;
type S = {
  rng: number; hand: number; dealer: number; hands: number[][]; phase: "bid" | "play";
  bids: (number | null)[]; won: number[]; trick: [number, number][]; lastTrick: [number, number][] | null;
  turn: number; broken: boolean; scores: number[]; bags: number[]; last: number[] | null; log: string;
};
type M = { bid: number } | { play: number };
export const team = (p: number) => p % 2;

function deal(rng: number, hand: number, scores: number[], bags: number[], last: number[] | null, log: string): S {
  const [deck, r] = shuffle([...Array(52).keys()], rng);
  const dealer = hand % 4;
  return {
    rng: r, hand, dealer, hands: [0, 1, 2, 3].map((p) => deck.slice(p * 13, p * 13 + 13)), phase: "bid",
    bids: [null, null, null, null], won: [0, 0, 0, 0], trick: [], lastTrick: null, turn: (dealer + 1) % 4,
    broken: false, scores, bags, last, log,
  };
}

export function legal(s: S): number[] {
  const h = s.hands[s.turn];
  if (!s.trick.length) {
    const other = h.filter((id) => suitOf(id) !== SPADES);
    return s.broken || !other.length ? h : other;
  }
  const follow = h.filter((id) => suitOf(id) === suitOf(s.trick[0][1]));
  return follow.length ? follow : h;
}

/** Rough count of tricks a hand will take, for the computer's bid. */
function estimate(h: number[]) {
  let t = 0;
  const len = (x: number) => h.filter((id) => suitOf(id) === x).length;
  for (const id of h) {
    const v = high(id), n = len(suitOf(id));
    if (suitOf(id) === SPADES) t += v === 13 ? 1 : v === 12 ? (n >= 2 ? 0.9 : 0.4) : v === 11 ? (n >= 3 ? 0.6 : 0.2) : 0;
    else t += v === 13 ? (n <= 5 ? 0.95 : 0.6) : v === 12 ? (n >= 2 && n <= 4 ? 0.7 : 0.25) : 0;
  }
  const spades = len(SPADES);
  t += Math.max(0, spades - 3) * 0.75;
  for (const x of [1, 2, 3]) if (len(x) <= 1 && spades >= 2) t += len(x) === 0 ? 0.8 : 0.4; // ruffing chances
  return t;
}

export const game: TurnGame<S, M> = {
  id: "spades",
  minPlayers: 4,
  maxPlayers: 4,
  init: (_players, seed) => deal(seed | 0, 0, [0, 0], [0, 0], null, ""),
  current: (s) => s.turn,
  apply(s, m) {
    if (game.outcome(s)) return s;
    const me = s.turn;
    if ("bid" in m) {
      if (s.phase !== "bid" || !Number.isInteger(m.bid) || m.bid < 0 || m.bid > 13) return s;
      const bids = s.bids.map((b, p) => (p === me ? m.bid : b));
      const done = bids.every((b) => b !== null);
      return { ...s, bids, phase: done ? "play" : "bid", turn: done ? (s.dealer + 1) % 4 : (me + 1) % 4, log: `Player ${me + 1} bid ${m.bid === 0 ? "nil" : m.bid}` };
    }
    if (s.phase !== "play" || !legal(s).includes(m.play)) return s;
    const hands = s.hands.map((h, p) => (p === me ? h.filter((id) => id !== m.play) : h));
    const trick: [number, number][] = [...s.trick, [me, m.play]];
    const broken = s.broken || suitOf(m.play) === SPADES;
    if (trick.length < 4) return { ...s, hands, trick, broken, turn: (me + 1) % 4, log: "" };
    const w = trickWinner(trick, SPADES);
    const won = s.won.map((x, p) => (p === w ? x + 1 : x));
    const base = { ...s, hands, trick: [] as [number, number][], lastTrick: trick, broken, won, turn: w, log: `Player ${w + 1} took the trick` };
    if (hands[w].length) return base;

    // Hand over: score both partnerships.
    const scores = [...s.scores], bags = [...s.bags], add = [0, 0];
    for (const t of [0, 1]) {
      const seats = [t, t + 2];
      let contract = 0, made = 0, extra = 0;
      for (const p of seats) {
        if (s.bids[p] === 0) { add[t] += won[p] === 0 ? 100 : -100; extra += won[p]; }
        else { contract += s.bids[p]!; made += won[p]; }
      }
      if (contract) {
        if (made >= contract) { add[t] += contract * 10; extra += made - contract; }
        else add[t] -= contract * 10;
      }
      add[t] += extra;
      bags[t] += extra;
      if (bags[t] >= 10) { bags[t] -= 10; add[t] -= 100; }
      scores[t] += add[t];
    }
    const log = `Hand ${s.hand + 1}: ${add.map((a) => (a >= 0 ? `+${a}` : `${a}`)).join(" / ")}`;
    if (game.outcome({ ...base, scores })) return { ...base, scores, bags, last: add, log };
    return deal(s.rng, s.hand + 1, scores, bags, add, log);
  },
  outcome(s): Outcome {
    const [a, b] = s.scores;
    if ((a >= TARGET || b >= TARGET) && a !== b) return { winner: a > b ? 0 : 1 };
    if (a <= FLOOR || b <= FLOOR) return a === b ? { winner: null, draw: true } : { winner: a > b ? 0 : 1 };
    return null;
  },
  ai(s) {
    const me = s.turn, h = s.hands[me];
    if (s.phase === "bid") {
      const e = estimate(h), spadeTop = Math.max(0, ...h.filter((id) => suitOf(id) === SPADES).map(high));
      if (e < 0.6 && spadeTop <= 9 && s.bids[(me + 2) % 4] !== 0) return { bid: 0 };
      return { bid: Math.max(1, Math.min(13, Math.round(e))) };
    }
    const ok = legal(s);
    const lowest = (xs: number[]) => xs.reduce((a, b) => (high(b) + (suitOf(b) === SPADES ? 20 : 0) < high(a) + (suitOf(a) === SPADES ? 20 : 0) ? b : a));
    const highest = (xs: number[]) => xs.reduce((a, b) => (high(b) > high(a) ? b : a));
    const nil = s.bids[me] === 0;
    const partner = (me + 2) % 4;
    const teamNeed = [me, partner].reduce((t, p) => t + (s.bids[p] || 0), 0) - (s.won[me] + s.won[partner]);
    if (!s.trick.length) {
      if (nil) return { play: lowest(ok) };
      const aces = ok.filter((id) => high(id) === 13 && suitOf(id) !== SPADES);
      if (aces.length && teamNeed > 0) return { play: aces[0] };
      return { play: lowest(ok) };
    }
    const w = trickWinner(s.trick, SPADES);
    const winCard = s.trick.find(([p]) => p === w)![1];
    const beats = (id: number) => trickWinner([[w, winCard], [me, id]], SPADES) === me && trickWinner([...s.trick, [me, id]], SPADES) === me;
    const winners = ok.filter(beats);
    const losers = ok.filter((id) => !beats(id));
    // Nil, or the partner already has it, or the team has its tricks: stay low (and dodge bags).
    const partnerHasIt = w === partner && (s.trick.length === 3 || high(winCard) >= 12);
    if (nil || partnerHasIt || teamNeed <= 0) return { play: losers.length ? (nil ? highest(losers) : lowest(losers)) : lowest(ok) };
    if (winners.length) return { play: lowest(winners) }; // cheapest card that takes it
    return { play: lowest(ok) };
  },
  aiDelay: (s) => (s.phase === "bid" ? 700 : s.trick.length === 0 && s.lastTrick ? 1300 : 750),
};

export function Board({ state: s, onMove, disabled, mySeats, names }: BoardProps<S, M>) {
  const [bid, setBid] = useState(3);
  const [revealed, setRevealed] = useState<number | null>(null);
  const shared = mySeats.length > 1;
  const viewer = shared ? s.turn : mySeats[0] ?? 0;
  const over = !!game.outcome(s);
  const hidden = shared && revealed !== s.turn && !over;
  const myTurn = !disabled && s.turn === viewer && !over;
  const nameOf = (p: number) => names?.[p] ?? `Player ${p + 1}`;
  const ok = myTurn && s.phase === "play" ? legal(s) : [];
  const shown = s.trick.length ? s.trick : s.lastTrick ?? [];
  const teamName = (t: number) => `${nameOf(t)} & ${nameOf(t + 2)}`;

  const seat = (p: number) => (
    <div className="flex flex-col items-center gap-1">
      <div className="flex [--cw:clamp(30px,5cqw,44px)] h-[calc(var(--cw)*1.4)]">
        {[...Array(Math.min(s.hands[p].length, 13))].map((_, j) => <PlayingCard key={j} className={j ? "-ml-[calc(var(--cw)*0.8)]" : ""} />)}
      </div>
      <div className={`text-sm flex items-center gap-1.5 whitespace-nowrap ${s.turn === p && !over ? "text-fg" : "text-muted"}`}>
        {s.turn === p && !over && <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />}
        <span className={`w-2 h-2 rounded-full ${team(p) === team(viewer) ? "bg-[#3a9f6f]" : "bg-[#e9a93c]"}`} />
        {nameOf(p)}
        <span className="text-faint tabular-nums">· {s.won[p]}/{s.bids[p] === null ? "?" : s.bids[p] === 0 ? "nil" : s.bids[p]}</span>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col items-center gap-4 w-[min(100cqw,820px)] [--cw:clamp(64px,min(19cqw,17cqh),136px)]">
      {/* Partnership scores: your team first. */}
      <div className="flex flex-wrap justify-center gap-x-8 gap-y-1 text-sm">
        {[team(viewer), 1 - team(viewer)].map((t) => (
          <span key={t} className="flex items-center gap-2 text-muted">
            <span className={`w-2 h-2 rounded-full ${t === team(viewer) ? "bg-[#3a9f6f]" : "bg-[#e9a93c]"}`} />{teamName(t)}
            <b className="text-fg text-base font-semibold tabular-nums">{s.scores[t]}</b>
            <span className="text-xs text-faint">{s.bags[t]} bags{s.last ? ` · ${s.last[t] >= 0 ? "+" : ""}${s.last[t]}` : ""}</span>
          </span>
        ))}
        <span className="text-faint">· to {TARGET}</span>
      </div>

      <TrickTable viewer={viewer} players={4} trick={shown} seat={seat}
        centre={s.phase === "bid" ? <span className="text-sm text-muted">Bidding</span> : null} />

      <div className="flex items-center gap-4 text-sm h-5">
        <span className="text-muted">{s.log.replace(/Player (\d)/g, (_, n) => nameOf(Number(n) - 1))}</span>
        {s.broken && <span className="text-xs text-fg/70">♠ broken</span>}
      </div>

      {hidden ? <RevealGate name={nameOf(s.turn)} onReveal={() => setRevealed(s.turn)} /> : (
        <div className="w-full flex flex-col items-center gap-1">
          <Hand cards={sortHand(s.hands[viewer])} myTurn={myTurn && s.phase === "play"} playable={(id) => ok.includes(id)} onPick={(id) => onMove({ play: id })} />
          <div className="min-h-10 flex flex-wrap items-center justify-center gap-2 text-sm text-muted">
            {myTurn && s.phase === "bid" ? (
              <>
                <span>Your bid</span>
                <button onClick={() => setBid((b) => Math.max(0, b - 1))} aria-label="Lower bid" className="w-10 h-10 rounded-lg border border-line-strong text-lg hover:bg-white/10">−</button>
                <span className="w-12 text-center text-xl font-semibold text-fg tabular-nums">{bid === 0 ? "Nil" : bid}</span>
                <button onClick={() => setBid((b) => Math.min(13, b + 1))} aria-label="Raise bid" className="w-10 h-10 rounded-lg border border-line-strong text-lg hover:bg-white/10">+</button>
                <button onClick={() => { onMove({ bid }); setRevealed(null); }} className="btn-primary ml-1">Bid {bid === 0 ? "nil" : bid}</button>
                {s.bids[(viewer + 2) % 4] !== null && <span className="text-faint">Partner bid {s.bids[(viewer + 2) % 4] === 0 ? "nil" : s.bids[(viewer + 2) % 4]}</span>}
              </>
            ) : myTurn ? (!s.trick.length ? "Your lead" : "Your turn: follow suit if you can") : ""}
          </div>
        </div>
      )}
    </div>
  );
}
