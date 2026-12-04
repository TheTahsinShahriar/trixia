"use client";
import { useState } from "react";
import type { BoardProps, Outcome, TurnGame } from "@/lib/types";
import { shuffle } from "@/lib/rng";
import { PlayingCard } from "@/components/PlayingCard";
import { Icon } from "@/components/Icon";
import { RevealGate, Seat, sortHand } from "./cards";

// Cribbage for two, first to 121. Deal six, put two in the dealer's crib, cut a starter, then peg
// (play cards in turn, scoring 15s, 31s, pairs and runs as the count goes up), then count hands and crib.
const TARGET = 121;
type Breakdown = { label: string; pts: number }[];
type Shown = { who: number; title: string; cards: number[]; items: Breakdown; total: number };
type S = {
  rng: number; dealer: number; scores: [number, number]; phase: "discard" | "peg" | "show";
  hands: [number[], number[]]; held: [number[], number[]]; // held: the four kept, for the count
  crib: number[]; starter: number | null; deck: number[];
  played: number[]; count: number; lastPlayer: number | null; pegLog: { who: number; pts: number; why: string } | null;
  turn: number; shown: Shown[]; winner: number | null; ready: boolean[];
};
type M = { discard: [number, number] } | { play: number } | { next: true };

const rank = (c: number) => c % 13; // 0 = ace … 12 = king
const suit = (c: number) => Math.floor(c / 13);
const val = (c: number) => Math.min(rank(c) + 1, 10);

/** Points in a four-card hand plus the starter. */
export function countHand(hand: number[], starter: number, crib: boolean): Breakdown {
  const all = [...hand, starter], out: Breakdown = [];
  // Fifteens: every combination summing to 15.
  let fifteens = 0;
  for (let mask = 1; mask < 32; mask++) { let t = 0; for (let i = 0; i < 5; i++) if (mask & (1 << i)) t += val(all[i]); if (t === 15) fifteens++; }
  if (fifteens) out.push({ label: `${fifteens} × fifteen`, pts: fifteens * 2 });
  let pairs = 0;
  for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) if (rank(all[i]) === rank(all[j])) pairs++;
  if (pairs) out.push({ label: pairs === 1 ? "Pair" : `${pairs} pairs`, pts: pairs * 2 });
  // Runs: longest stretch of consecutive ranks, counted once per way of choosing duplicates.
  const n = Array(13).fill(0); all.forEach((c) => n[rank(c)]++);
  for (let start = 0; start < 13; start++) {
    if (!n[start] || (start > 0 && n[start - 1])) continue;
    let len = 0, ways = 1;
    while (start + len < 13 && n[start + len]) { ways *= n[start + len]; len++; }
    if (len >= 3) out.push({ label: ways > 1 ? `${ways} runs of ${len}` : `Run of ${len}`, pts: len * ways });
  }
  if (hand.every((c) => suit(c) === suit(hand[0]))) {
    if (suit(starter) === suit(hand[0])) out.push({ label: "Flush of 5", pts: 5 });
    else if (!crib) out.push({ label: "Flush", pts: 4 });
  }
  if (hand.some((c) => rank(c) === 10 && suit(c) === suit(starter))) out.push({ label: "Jack of the starter's suit", pts: 1 });
  return out;
}
const total = (b: Breakdown) => b.reduce((a, x) => a + x.pts, 0);

/** Points for the card just played during pegging. */
function pegPoints(played: number[], count: number): { pts: number; why: string } {
  let pts = 0;
  const why: string[] = [];
  if (count === 15) { pts += 2; why.push("fifteen"); }
  if (count === 31) { pts += 2; why.push("thirty-one"); }
  const last = played[played.length - 1];
  let same = 1;
  for (let i = played.length - 2; i >= 0 && rank(played[i]) === rank(last); i--) same++;
  if (same >= 2) { const p = [0, 0, 2, 6, 12][same]; pts += p; why.push(["", "", "pair", "three of a kind", "four of a kind"][same]); }
  for (let k = played.length; k >= 3; k--) {
    const r = played.slice(-k).map(rank).sort((a, b) => a - b);
    if (r.every((x, i) => i === 0 || x === r[i - 1] + 1)) { pts += k; why.push(`run of ${k}`); break; }
  }
  return { pts, why: why.join(", ") };
}

function add(s: S, p: number, pts: number): S {
  if (!pts || s.winner !== null) return s;
  const scores = [...s.scores] as [number, number];
  scores[p] = Math.min(TARGET, scores[p] + pts);
  return { ...s, scores, winner: scores[p] >= TARGET ? p : null };
}
const canPlayAny = (s: S, p: number) => s.hands[p].some((c) => s.count + val(c) <= 31);

function deal(s: S, dealer: number): S {
  const [deck, rng] = shuffle([...Array(52).keys()], s.rng);
  const hands: [number[], number[]] = [deck.splice(-6), deck.splice(-6)];
  return {
    ...s, rng, deck, dealer, hands, held: [[], []], crib: [], starter: null, phase: "discard",
    played: [], count: 0, lastPlayer: null, pegLog: null, turn: 1 - dealer, shown: [], ready: [false, false],
  };
}
/** Count the hands and crib, non-dealer first, stopping as soon as someone reaches 121. */
function show(s: S): S {
  const nd = 1 - s.dealer;
  const items: Shown[] = [
    { who: nd, title: "Hand", cards: s.held[nd], items: countHand(s.held[nd], s.starter!, false), total: 0 },
    { who: s.dealer, title: "Hand", cards: s.held[s.dealer], items: countHand(s.held[s.dealer], s.starter!, false), total: 0 },
    { who: s.dealer, title: "Crib", cards: s.crib, items: countHand(s.crib, s.starter!, true), total: 0 },
  ];
  let t: S = { ...s, phase: "show", turn: nd, shown: [] };
  for (const x of items) {
    if (t.winner !== null) break;
    x.total = total(x.items);
    t = add({ ...t, shown: [...t.shown, x] }, x.who, x.total);
  }
  return t;
}

export const game: TurnGame<S, M> = {
  id: "cribbage",
  minPlayers: 2,
  maxPlayers: 2,
  init: (_, seed) => deal({
    rng: seed | 0, dealer: 1, scores: [0, 0], phase: "discard", hands: [[], []], held: [[], []], crib: [], starter: null, deck: [],
    played: [], count: 0, lastPlayer: null, pegLog: null, turn: 0, shown: [], winner: null, ready: [false, false],
  }, 1),
  current: (s) => s.turn,
  apply(s, m) {
    if (s.winner !== null) return s;
    const me = s.turn;
    if ("discard" in m) {
      const [a, b] = m.discard;
      if (s.phase !== "discard" || a === b || !s.hands[me].includes(a) || !s.hands[me].includes(b)) return s;
      const hand = s.hands[me].filter((c) => c !== a && c !== b);
      let t: S = { ...s, hands: (me === 0 ? [hand, s.hands[1]] : [s.hands[0], hand]) as S["hands"], crib: [...s.crib, a, b], turn: 1 - me };
      if (t.crib.length === 4) {
        const starter = t.deck[t.deck.length - 1];
        t = { ...t, starter, deck: t.deck.slice(0, -1), phase: "peg", held: [[...t.hands[0]], [...t.hands[1]]], turn: 1 - t.dealer };
        if (rank(starter) === 10) t = { ...add(t, t.dealer, 2), pegLog: { who: t.dealer, pts: 2, why: "jack cut as starter" } };
      }
      return t;
    }
    if ("play" in m) {
      if (s.phase !== "peg" || !s.hands[me].includes(m.play) || s.count + val(m.play) > 31) return s;
      const hand = s.hands[me].filter((c) => c !== m.play);
      let t: S = { ...s, hands: (me === 0 ? [hand, s.hands[1]] : [s.hands[0], hand]) as S["hands"], played: [...s.played, m.play], count: s.count + val(m.play), lastPlayer: me };
      const p = pegPoints(t.played, t.count);
      t = { ...add(t, me, p.pts), pegLog: p.pts ? { who: me, pts: p.pts, why: p.why } : null };
      if (t.winner !== null) return t;
      // Who's next: the other player if they can go; otherwise me; otherwise the count ends.
      if (t.count < 31 && canPlayAny(t, 1 - me)) return { ...t, turn: 1 - me };
      if (t.count < 31 && canPlayAny(t, me)) return { ...t, turn: me };
      if (t.count < 31) { t = add(t, me, 1); t = { ...t, pegLog: { who: me, pts: (p.pts || 0) + 1, why: [p.why, "last card"].filter(Boolean).join(", ") } }; if (t.winner !== null) return t; }
      t = { ...t, played: [], count: 0 };
      if (!t.hands[0].length && !t.hands[1].length) return show(t);
      const next = t.hands[1 - me].length ? 1 - me : me;
      return { ...t, turn: next };
    }
    if (s.phase !== "show") return s;
    return deal(s, 1 - s.dealer);
  },
  outcome: (s): Outcome => (s.winner !== null ? { winner: s.winner } : null),
  ai(s) {
    const me = s.turn;
    if (s.phase === "show") return { next: true };
    const hand = s.hands[me];
    if (s.phase === "discard") {
      const unseen = [...Array(52).keys()].filter((c) => !hand.includes(c));
      let best: [number, number] = [hand[0], hand[1]], score = -Infinity;
      for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) {
        const keep = hand.filter((_, k) => k !== i && k !== j);
        let sum = 0;
        for (const st of unseen) sum += total(countHand(keep, st, false));
        const toss = [hand[i], hand[j]];
        const tossVal = (val(toss[0]) + val(toss[1]) === 15 ? 2 : 0) + (rank(toss[0]) === rank(toss[1]) ? 2 : 0) + toss.filter((c) => rank(c) === 4).length * 1.5;
        const v = sum / unseen.length + (s.dealer === me ? tossVal : -tossVal) + Math.random() * 0.1;
        if (v > score) { score = v; best = [hand[i], hand[j]]; }
      }
      return { discard: best };
    }
    const ok = hand.filter((c) => s.count + val(c) <= 31);
    let pick = ok[0], score = -Infinity;
    for (const c of ok) {
      const count = s.count + val(c);
      let v = pegPoints([...s.played, c], count).pts * 10;
      if (count === 5 || count === 21) v -= 4; // easy fifteen or thirty-one for them
      if (s.played.length === 0 && val(c) === 5) v -= 3;
      v += val(c) * 0.2 + Math.random() * 0.5;
      if (v > score) { score = v; pick = c; }
    }
    return { play: pick };
  },
  aiDelay: (s) => (s.phase === "show" ? 4500 : 800),
};

/* ---------- view ---------- */

export function Board({ state: s, onMove, disabled, mySeats, names }: BoardProps<S, M>) {
  const [sel, setSel] = useState<number[]>([]);
  const [revealed, setRevealed] = useState<string | null>(null);
  const shared = mySeats.length > 1;
  const me = shared ? s.turn : mySeats[0] ?? 0, op = 1 - me;
  const myTurn = !disabled && s.turn === me && s.winner === null;
  const nameOf = (p: number) => names?.[p] ?? `Player ${p + 1}`;
  const gateKey = `${s.turn}:${s.phase}:${s.dealer}:${s.scores.join()}`;
  const hidden = shared && s.phase !== "show" && s.winner === null && revealed?.split(":")[0] !== String(s.turn);
  const hand = sortHand(s.hands[me], false);
  if (sel.some((c) => !s.hands[me].includes(c))) setSel([]);

  const track = (p: number) => (
    <div key={p} className="flex items-center gap-3 text-sm">
      <span className={`w-40 truncate ${s.turn === p && s.winner === null ? "text-fg" : "text-muted"}`}>{nameOf(p)}{s.dealer === p ? <span className="text-faint"> · deals</span> : null}</span>
      <div className="flex-1 h-2 rounded-full bg-white/[0.07] overflow-hidden">
        <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${(s.scores[p] / TARGET) * 100}%`, background: p === me ? "#4b8fe0" : "#e9a93c" }} />
      </div>
      <b key={s.scores[p]} className="w-9 text-right tabular-nums anim-land">{s.scores[p]}</b>
    </div>
  );

  return (
    <div className="flex flex-col items-center gap-4 w-[min(100cqw,680px)] [--cw:clamp(60px,min(17cqw,14cqh),116px)]">
      <div className="w-full flex flex-col gap-1.5">{[op, me].map(track)}</div>

      {s.phase === "show" ? (
        <div className="w-full flex flex-col gap-3">
          <div className="flex items-center justify-center gap-2 text-sm text-muted">Starter <PlayingCard id={s.starter!} className="[--cw:40px]" /></div>
          {s.shown.map((x, k) => (
            <div key={k} className="flex items-center gap-3 fade-up" style={{ animationDelay: `${k * 200}ms` }}>
              <div className="flex [--cw:clamp(34px,7cqw,48px)]">{sortHand(x.cards, false).map((c, j) => <PlayingCard key={c} id={c} className={j ? "-ml-[calc(var(--cw)*0.35)]" : ""} />)}</div>
              <div className="flex-1 min-w-0 text-sm">
                <div className="font-medium">{nameOf(x.who)}&apos;s {x.title.toLowerCase()}</div>
                <div className="text-muted text-xs truncate">{x.items.length ? x.items.map((i) => `${i.label} ${i.pts}`).join(" · ") : "Nothing"}</div>
              </div>
              <b className="tabular-nums text-lg">{x.total}</b>
            </div>
          ))}
          {myTurn && <button onClick={() => onMove({ next: true })} className="btn-primary self-center"><Icon name="arrow_forward" size={18} />Next hand</button>}
        </div>
      ) : (
        <>
          <Seat name={nameOf(op)} count={s.hands[op].length} active={s.turn === op} info={s.phase === "discard" ? "choosing" : undefined} />
          <div className="flex items-center gap-6">
            <div className="flex flex-col items-center gap-1 text-xs text-faint">
              {s.starter !== null ? <PlayingCard id={s.starter} className="anim-land" /> : <PlayingCard />}
              starter
            </div>
            <div className="flex flex-col items-center gap-1 min-w-[calc(var(--cw)*2.2)]">
              <div className="flex h-[calc(var(--cw)*1.4)]">
                {s.played.map((c, j) => <PlayingCard key={c} id={c} className={`${j ? "-ml-[calc(var(--cw)*0.62)]" : ""} ${j === s.played.length - 1 ? "anim-discard" : ""}`} />)}
              </div>
              <span className="text-sm">{s.phase === "peg" ? <>Count <b className="tabular-nums">{s.count}</b></> : " "}</span>
            </div>
            <div className="flex flex-col items-center gap-1 text-xs text-faint">
              <div className="relative h-[calc(var(--cw)*1.4)] w-[var(--cw)]">{s.crib.map((_, k) => <PlayingCard key={k} className="!absolute" style={{ top: k * 2, left: k * 2 }} />)}</div>
              {nameOf(s.dealer)}&apos;s crib
            </div>
          </div>
          <div className="h-5 text-sm text-center">
            {s.pegLog ? <span key={`${s.played.length}${s.scores.join()}`} className="fade-up">{nameOf(s.pegLog.who)} pegs <b>{s.pegLog.pts}</b> <span className="text-muted">for {s.pegLog.why}</span></span>
              : s.phase === "discard" ? <span className="text-muted">{myTurn ? `Pick two cards for ${s.dealer === me ? "your" : `${nameOf(s.dealer)}'s`} crib` : `Waiting for ${nameOf(s.turn)}`}</span> : null}
          </div>
          {hidden ? <RevealGate name={nameOf(s.turn)} onReveal={() => setRevealed(gateKey)} /> : (
            <div className="flex justify-center pt-3">
              {hand.map((c, j) => {
                const ok = myTurn && (s.phase === "discard" || s.count + 0 + Math.min(rank(c) + 1, 10) <= 31);
                return (
                  <PlayingCard key={c} id={c} lift={ok} dim={myTurn && !ok} selected={sel.includes(c)}
                    onClick={ok ? () => s.phase === "discard" ? setSel(sel.includes(c) ? sel.filter((x) => x !== c) : [...sel, c].slice(-2)) : onMove({ play: c }) : undefined}
                    className={`fade-up ${j ? "-ml-[calc(var(--cw)*0.3)]" : ""}`} />
                );
              })}
            </div>
          )}
          {myTurn && s.phase === "discard" && !hidden && (
            <button onClick={() => { onMove({ discard: sel as [number, number] }); setSel([]); }} disabled={sel.length !== 2} className="btn-primary"><Icon name="move_down" size={18} />To the crib</button>
          )}
        </>
      )}
    </div>
  );
}
