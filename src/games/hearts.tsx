"use client";
import { useState } from "react";
import type { BoardProps, Outcome, TurnGame } from "@/lib/types";
import { shuffle } from "@/lib/rng";
import { PlayingCard } from "@/components/PlayingCard";
import { Hand, RevealGate, TrickTable, high, sortHand, suitOf, trickWinner } from "./cards";

// Hearts, four players. Pass three cards (left, right, across, then hold), then play 13 tricks.
// Each heart is a point and the queen of spades 13; take all 26 to shoot the moon. Lowest score at 100 wins.
const QS = 11, TWO_CLUBS = 40, HEARTS = 1, TARGET = 100;
const DIRS = [1, 3, 2, 0]; // pass to: left, right, across, nobody
const DIR_NAME = ["left", "right", "across", ""];
type S = {
  rng: number; hand: number; hands: number[][]; phase: "pass" | "play";
  passes: (number[] | null)[]; trick: [number, number][]; lastTrick: [number, number][] | null; turn: number;
  points: number[]; scores: number[]; last: number[] | null; broken: boolean; played: number; log: string;
};
type M = { pass: number[] } | { play: number };

const pts = (id: number) => (id === QS ? 13 : suitOf(id) === HEARTS ? 1 : 0);

function deal(rng: number, hand: number, scores: number[], last: number[] | null, log: string): S {
  const [deck, r] = shuffle([...Array(52).keys()], rng);
  const hands = [0, 1, 2, 3].map((p) => deck.slice(p * 13, p * 13 + 13));
  const holding = DIRS[hand % 4] === 0;
  return {
    rng: r, hand, hands, phase: holding ? "play" : "pass", passes: [null, null, null, null], trick: [], lastTrick: null,
    turn: holding ? hands.findIndex((h) => h.includes(TWO_CLUBS)) : 0, points: [0, 0, 0, 0], scores, last, broken: false, played: 0, log,
  };
}

export function legal(s: S): number[] {
  const h = s.hands[s.turn];
  if (s.phase !== "play") return h;
  if (!s.trick.length) {
    if (s.played === 0) return h.filter((id) => id === TWO_CLUBS);
    const noHearts = h.filter((id) => suitOf(id) !== HEARTS);
    return s.broken || !noHearts.length ? h : noHearts;
  }
  const follow = h.filter((id) => suitOf(id) === suitOf(s.trick[0][1]));
  if (follow.length) return follow;
  // No points on the first trick unless that's all you have.
  if (s.played < 4) { const clean = h.filter((id) => !pts(id)); if (clean.length) return clean; }
  return h;
}

export const game: TurnGame<S, M> = {
  id: "hearts",
  minPlayers: 4,
  maxPlayers: 4,
  init: (_players, seed) => deal(seed | 0, 0, [0, 0, 0, 0], null, ""),
  current: (s) => s.turn,
  apply(s, m) {
    if (game.outcome(s)) return s;
    const me = s.turn;
    if ("pass" in m) {
      const h = s.hands[me];
      if (s.phase !== "pass" || m.pass.length !== 3 || new Set(m.pass).size !== 3 || !m.pass.every((id) => h.includes(id))) return s;
      const passes = s.passes.map((x, p) => (p === me ? m.pass : x));
      if (passes.some((x) => !x)) return { ...s, passes, turn: passes.findIndex((x) => !x) };
      // Everyone has chosen: swap.
      const d = DIRS[s.hand % 4];
      const hands = s.hands.map((hh, p) => [...hh.filter((id) => !passes[p]!.includes(id)), ...passes[(p - d + 4) % 4]!]);
      return { ...s, passes, hands, phase: "play", turn: hands.findIndex((hh) => hh.includes(TWO_CLUBS)), log: "Cards passed" };
    }
    if (s.phase !== "play" || !legal(s).includes(m.play)) return s;
    const hands = s.hands.map((h, p) => (p === me ? h.filter((id) => id !== m.play) : h));
    const trick: [number, number][] = [...s.trick, [me, m.play]];
    const broken = s.broken || suitOf(m.play) === HEARTS || m.play === QS;
    if (trick.length < 4) return { ...s, hands, trick, broken, turn: (me + 1) % 4, played: s.played + 1, log: "" };
    const w = trickWinner(trick, null);
    const got = trick.reduce((t, [, id]) => t + pts(id), 0);
    const points = s.points.map((x, p) => (p === w ? x + got : x));
    const base = { ...s, hands, trick: [] as [number, number][], lastTrick: trick, broken, turn: w, played: s.played + 1, points, log: `Player ${w + 1} took the trick${got ? ` (+${got})` : ""}` };
    if (hands[w].length) return base;
    // Hand over. Shooting the moon gives everyone else 26 instead.
    const moon = points.indexOf(26);
    const add = moon >= 0 ? points.map((_, p) => (p === moon ? 0 : 26)) : points;
    const scores = s.scores.map((x, p) => x + add[p]);
    const log = moon >= 0 ? `Player ${moon + 1} shot the moon!` : `Hand ${s.hand + 1} scored`;
    if (Math.max(...scores) >= TARGET) return { ...base, scores, last: add, log };
    return deal(s.rng, s.hand + 1, scores, add, log);
  },
  outcome(s): Outcome {
    if (Math.max(...s.scores) < TARGET) return null;
    const low = Math.min(...s.scores);
    return s.scores.filter((x) => x === low).length > 1 ? { winner: null, draw: true } : { winner: s.scores.indexOf(low) };
  },
  ai(s) {
    const h = s.hands[s.turn];
    if (s.phase === "pass") {
      const spades = h.filter((id) => suitOf(id) === 0).length;
      const danger = (id: number) => (id === QS ? 100 : suitOf(id) === 0 && high(id) > 11 && spades < 5 ? 60 + high(id) : high(id) * (suitOf(id) === HEARTS ? 3 : 2));
      return { pass: [...h].sort((a, b) => danger(b) - danger(a)).slice(0, 3) };
    }
    const ok = legal(s);
    const lowest = (xs: number[]) => xs.reduce((a, b) => (high(b) < high(a) ? b : a));
    const highest = (xs: number[]) => xs.reduce((a, b) => (high(b) > high(a) ? b : a));
    if (!s.trick.length) {
      // Lead low, from a suit that isn't hearts if possible, and never the queen of spades.
      const safe = ok.filter((id) => id !== QS && !(suitOf(id) === 0 && high(id) > 11));
      return { play: lowest(safe.length ? safe : ok) };
    }
    const led = suitOf(s.trick[0][1]);
    if (suitOf(ok[0]) === led && ok.every((id) => suitOf(id) === led)) {
      const top = Math.max(...s.trick.filter(([, id]) => suitOf(id) === led).map(([, id]) => high(id)));
      const under = ok.filter((id) => high(id) < top && id !== QS);
      if (under.length) return { play: highest(under) };
      const pointsHere = s.trick.some(([, id]) => pts(id));
      // Last to play into a clean trick: win it with your highest (but not the queen).
      if (s.trick.length === 3 && !pointsHere) { const noQ = ok.filter((id) => id !== QS); return { play: highest(noQ.length ? noQ : ok) }; }
      return { play: lowest(ok) };
    }
    // Void in the suit led: dump the queen, then high hearts, then the highest card.
    if (ok.includes(QS)) return { play: QS };
    const hearts = ok.filter((id) => suitOf(id) === HEARTS);
    return { play: highest(hearts.length ? hearts : ok) };
  },
  aiDelay: (s) => (s.phase === "pass" ? 500 : s.trick.length === 0 && s.lastTrick ? 1300 : 750),
};

export function Board({ state: s, onMove, disabled, mySeats, names }: BoardProps<S, M>) {
  const [picked, setPicked] = useState<number[]>([]);
  const [revealed, setRevealed] = useState<number | null>(null);
  const shared = mySeats.length > 1;
  const viewer = shared ? s.turn : mySeats[0] ?? 0;
  const over = !!game.outcome(s);
  const hidden = shared && revealed !== s.turn && !over;
  const myTurn = !disabled && s.turn === viewer && !over;
  const nameOf = (p: number) => names?.[p] ?? `Player ${p + 1}`;
  const ok = myTurn ? legal(s) : [];
  const passing = s.phase === "pass" && !s.passes[viewer];
  const dir = DIRS[s.hand % 4];
  const shown = s.trick.length ? s.trick : s.lastTrick ?? [];

  const seat = (p: number) => (
    <div className="flex flex-col items-center gap-1">
      <div className="flex [--cw:clamp(30px,5cqw,44px)] h-[calc(var(--cw)*1.4)]">
        {[...Array(Math.min(s.hands[p].length, 13))].map((_, j) => <PlayingCard key={j} className={j ? "-ml-[calc(var(--cw)*0.8)]" : ""} />)}
      </div>
      <div className={`text-sm flex items-center gap-1.5 whitespace-nowrap ${s.turn === p && !over ? "text-fg" : "text-muted"}`}>
        {s.turn === p && !over && <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />}
        {nameOf(p)}<span className="text-faint tabular-nums">· {s.scores[p]}{s.points[p] ? <span className="text-[#e5484d]"> +{s.points[p]}</span> : null}</span>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col items-center gap-4 w-[min(100cqw,820px)] [--cw:clamp(64px,min(19cqw,17cqh),136px)]">
      <TrickTable viewer={viewer} players={4} trick={shown} seat={seat}
        centre={s.phase === "pass" ? <span className="text-sm text-muted">Pass three cards {DIR_NAME[s.hand % 4]}</span> : null} />

      <div className="flex items-center gap-4 text-sm h-5">
        <span className="text-muted">{s.log.replace(/Player (\d)/g, (_, n) => nameOf(Number(n) - 1))}</span>
        {s.broken && <span className="text-[#e5484d] text-xs">♥ broken</span>}
      </div>

      {hidden ? <RevealGate name={nameOf(s.turn)} onReveal={() => setRevealed(s.turn)} /> : (
        <div className="w-full flex flex-col items-center gap-1">
          <Hand cards={sortHand(s.hands[viewer])} myTurn={myTurn} selected={picked}
            playable={(id) => (s.phase === "pass" ? passing : ok.includes(id))}
            onPick={(id) => {
              if (s.phase === "play") { onMove({ play: id }); return; }
              setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length < 3 ? [...p, id] : p));
            }} />
          <div className="h-10 flex items-center text-sm text-muted">
            {myTurn && s.phase === "pass" ? (
              picked.length === 3
                ? <button onClick={() => { onMove({ pass: picked }); setPicked([]); setRevealed(null); }} className="btn-primary">Pass to {nameOf((viewer + dir) % 4)}</button>
                : `Pick ${3 - picked.length} more to pass to ${nameOf((viewer + dir) % 4)}`
            ) : myTurn ? (s.played === 0 ? "Lead the two of clubs" : !s.trick.length ? "Your lead" : "Your turn: follow suit if you can") : ""}
          </div>
        </div>
      )}

      {/* Running totals: lowest is winning. */}
      <div className="flex flex-wrap justify-center gap-x-6 gap-y-1 text-sm">
        {[0, 1, 2, 3].map((p) => (
          <span key={p} className="flex items-center gap-1.5 text-muted">
            {nameOf(p)} <b className="text-fg font-semibold tabular-nums">{s.scores[p]}</b>
            {s.last && s.last[p] > 0 && <span className="text-xs text-faint">(+{s.last[p]})</span>}
          </span>
        ))}
        <span className="text-faint">· to {TARGET}</span>
      </div>
    </div>
  );
}

