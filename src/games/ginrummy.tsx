"use client";
import { useState } from "react";
import type { BoardProps, Outcome, TurnGame } from "@/lib/types";
import { shuffle } from "@/lib/rng";
import { PlayingCard } from "@/components/PlayingCard";
import { Icon } from "@/components/Icon";
import { RevealGate, rankOf, suitOf } from "./cards";

// Gin Rummy, two players, ten cards each. Draw from the stock or the discard pile, then discard.
// Melds are sets (3–4 of a rank) or runs (3+ in a suit, ace low). Unmelded cards are deadwood (ace 1, faces 10).
// Knock with 10 or less deadwood; the other player lays off onto your melds. Gin (no deadwood) scores 25 extra;
// if the defender ties or beats a knock, that's an undercut worth 25 to them. First to 100 wins.
const TARGET = 100, GIN = 25, UNDERCUT = 25;
type Result = {
  knocker: number | null; // null: the stock ran out, nobody scores
  melds: number[][][]; deadwood: number[][]; layoffs: number[]; gin: boolean; undercut: boolean; winner: number | null; points: number;
};
type S = {
  rng: number; hand: number; dealer: number; hands: number[][]; stock: number[]; discard: number[];
  turn: number; phase: "draw" | "discard" | "done"; took: number | null; scores: number[]; result: Result | null; log: string;
};
type M = { draw: "stock" | "discard" } | { discard: number; knock?: boolean } | { next: true };

export const value = (id: number) => Math.min(rankOf(id) + 1, 10);
const sum = (xs: number[]) => xs.reduce((t, id) => t + value(id), 0);

/** Every possible meld inside a hand: sets of 3 or 4 and runs of 3+ (ace low). */
function allMelds(h: number[]): number[][] {
  const out: number[][] = [];
  for (let r = 0; r < 13; r++) {
    const same = h.filter((id) => rankOf(id) === r);
    if (same.length >= 3) {
      out.push(same.length === 4 ? same : same.slice(0, 3));
      if (same.length === 4) for (let k = 0; k < 4; k++) out.push(same.filter((_, i) => i !== k));
    }
  }
  for (let su = 0; su < 4; su++) {
    const has = new Set(h.filter((id) => suitOf(id) === su).map(rankOf));
    for (let a = 0; a < 13; a++)
      for (let b = a + 2; b < 13; b++) {
        let ok = true;
        for (let r = a; r <= b && ok; r++) ok = has.has(r);
        if (!ok) break;
        out.push([...Array(b - a + 1)].map((_, k) => su * 13 + a + k));
      }
  }
  return out;
}

/** The arrangement of melds that leaves the least deadwood. */
export function bestMelds(h: number[]): { melds: number[][]; deadwood: number[] } {
  const ms = allMelds(h);
  let best = { melds: [] as number[][], dw: sum(h) };
  const go = (i: number, used: Set<number>, chosen: number[][]) => {
    const dw = sum(h.filter((id) => !used.has(id)));
    if (dw < best.dw) best = { melds: [...chosen], dw };
    for (let k = i; k < ms.length; k++) {
      if (ms[k].some((id) => used.has(id))) continue;
      const next = new Set(used); ms[k].forEach((id) => next.add(id));
      go(k + 1, next, [...chosen, ms[k]]);
    }
  };
  go(0, new Set(), []);
  return { melds: best.melds, deadwood: h.filter((id) => !best.melds.some((m) => m.includes(id))) };
}
export const deadwoodOf = (h: number[]) => sum(bestMelds(h).deadwood);

/** Lay the defender's deadwood onto the knocker's melds, as far as it goes. Mutates `melds`. */
function layOff(melds: number[][], dead: number[]): number[] {
  const laid: number[] = [];
  let moved = true;
  while (moved) {
    moved = false;
    for (const id of dead) {
      if (laid.includes(id)) continue;
      for (const m of melds) {
        const isSet = m.every((x) => rankOf(x) === rankOf(m[0]));
        const fits = isSet
          ? rankOf(id) === rankOf(m[0]) && m.length < 4
          : suitOf(id) === suitOf(m[0]) && (rankOf(id) === Math.min(...m.map(rankOf)) - 1 || rankOf(id) === Math.max(...m.map(rankOf)) + 1);
        if (fits) { m.push(id); laid.push(id); moved = true; break; }
      }
    }
  }
  return laid;
}

function deal(rng: number, hand: number, scores: number[], log: string): S {
  const [deck, r] = shuffle([...Array(52).keys()], rng);
  const dealer = hand % 2;
  const first = 1 - dealer;
  return {
    rng: r, hand, dealer, hands: [deck.slice(0, 10), deck.slice(10, 20)], stock: deck.slice(21), discard: [deck[20]],
    turn: first, phase: "draw", took: null, scores, result: null, log,
  };
}

export const game: TurnGame<S, M> = {
  id: "gin-rummy",
  minPlayers: 2,
  maxPlayers: 2,
  init: (_players, seed) => deal(seed | 0, 0, [0, 0], ""),
  current: (s) => s.turn,
  apply(s, m) {
    if (game.outcome(s)) return s;
    const me = s.turn;
    if ("next" in m) return s.phase === "done" ? deal(s.rng, s.hand + 1, s.scores, "") : s;
    if ("draw" in m) {
      if (s.phase !== "draw") return s;
      if (m.draw === "discard") {
        if (!s.discard.length) return s;
        const id = s.discard[s.discard.length - 1];
        return { ...s, hands: s.hands.map((h, p) => (p === me ? [...h, id] : h)), discard: s.discard.slice(0, -1), phase: "discard", took: id, log: `Player ${me + 1} took the discard` };
      }
      if (!s.stock.length) return s;
      return { ...s, hands: s.hands.map((h, p) => (p === me ? [...h, s.stock[0]] : h)), stock: s.stock.slice(1), phase: "discard", took: null, log: `Player ${me + 1} drew from the stock` };
    }
    if (s.phase !== "discard" || !s.hands[me].includes(m.discard) || m.discard === s.took) return s;
    const hand = s.hands[me].filter((id) => id !== m.discard);
    const hands = s.hands.map((h, p) => (p === me ? hand : h));
    const discard = [...s.discard, m.discard];
    const mine = bestMelds(hand);
    const dw = sum(mine.deadwood);
    if (m.knock && dw <= 10) {
      const them = 1 - me;
      const other = bestMelds(hands[them]);
      const gin = dw === 0;
      const melds: number[][][] = [[], []];
      melds[me] = mine.melds.map((x) => [...x]);
      melds[them] = other.melds;
      const laid = gin ? [] : layOff(melds[me], other.deadwood);
      const theirDead = other.deadwood.filter((id) => !laid.includes(id));
      const tdw = sum(theirDead);
      let winner: number, points: number, undercut = false;
      if (gin) { winner = me; points = GIN + tdw; }
      else if (tdw <= dw) { winner = them; points = UNDERCUT + dw - tdw; undercut = true; }
      else { winner = me; points = tdw - dw; }
      const deadwood: number[][] = [[], []];
      deadwood[me] = mine.deadwood; deadwood[them] = theirDead;
      const scores = s.scores.map((x, p) => (p === winner ? x + points : x));
      return {
        ...s, hands, discard, scores, phase: "done", turn: s.dealer, took: null, // next hand opens with this hand's dealer
        result: { knocker: me, melds, deadwood, layoffs: laid, gin, undercut, winner, points },
        log: gin ? `Player ${me + 1} went gin!` : undercut ? `Undercut! Player ${them + 1} scores` : `Player ${me + 1} knocked`,
      };
    }
    // Two cards left in the stock and no knock: the hand is dead.
    if (s.stock.length <= 2) {
      const b = hands.map(bestMelds);
      return {
        ...s, hands, discard, phase: "done", turn: s.dealer, took: null,
        result: { knocker: null, melds: b.map((x) => x.melds), deadwood: b.map((x) => x.deadwood), layoffs: [], gin: false, undercut: false, winner: null, points: 0 },
        log: "The stock ran out: no score",
      };
    }
    return { ...s, hands, discard, phase: "draw", turn: 1 - me, took: null, log: `Player ${me + 1} discarded` };
  },
  outcome(s): Outcome {
    const [a, b] = s.scores;
    return Math.max(a, b) >= TARGET && a !== b ? { winner: a > b ? 0 : 1 } : null;
  },
  ai(s) {
    const me = s.turn, h = s.hands[me];
    if (s.phase === "done") return { next: true };
    // Best discard from a hand of 11: least deadwood left, then shed the heaviest card.
    const bestDiscard = (hand: number[], keep: number | null) => {
      let pick = hand[0], dw = Infinity;
      for (const id of hand) {
        if (id === keep) continue;
        const d = deadwoodOf(hand.filter((x) => x !== id));
        if (d < dw || (d === dw && value(id) > value(pick))) { dw = d; pick = id; }
      }
      return { pick, dw };
    };
    if (s.phase === "draw") {
      const top = s.discard[s.discard.length - 1];
      if (top !== undefined) {
        const now = deadwoodOf(h);
        const after = bestDiscard([...h, top], top).dw;
        if (after < now && bestMelds([...h, top]).melds.some((m) => m.includes(top))) return { draw: "discard" };
      }
      return { draw: "stock" };
    }
    const { pick, dw } = bestDiscard(h, s.took);
    // Knock on 10 or less, but early in the hand hold out for a lower count.
    const early = s.stock.length > 20;
    return { discard: pick, knock: dw === 0 || dw <= (early ? 6 : 10) };
  },
  aiDelay: (s) => (s.phase === "done" ? 6000 : 850),
};

/** Your hand laid out as melds (grouped) followed by deadwood. */
function MeldRow({ hand, onPick, selected, pickable, small }: { hand: number[]; onPick?: (id: number) => void; selected?: number | null; pickable?: (id: number) => boolean; small?: boolean }) {
  const { melds, deadwood } = bestMelds(hand);
  const dead = [...deadwood].sort((a, b) => rankOf(a) - rankOf(b) || suitOf(a) - suitOf(b));
  const groups = [...melds.map((m) => [...m].sort((a, b) => rankOf(a) - rankOf(b) || suitOf(a) - suitOf(b))), dead];
  return (
    <div className={`flex flex-wrap justify-center items-end gap-x-3 gap-y-2 ${small ? "[--cw:clamp(36px,7cqw,58px)]" : ""}`}>
      {groups.map((g, gi) => g.length > 0 && (
        <div key={gi} className={`flex pt-4 ${gi < melds.length ? "rounded-lg bg-white/[0.04] px-1.5 pb-1.5 ring-1 ring-white/10" : ""}`}>
          {g.map((id, j) => {
            const ok = pickable ? pickable(id) : false;
            return <PlayingCard key={id} id={id} lift={ok} selected={selected === id} onClick={ok && onPick ? () => onPick(id) : undefined}
              className={`fade-up ${j ? "-ml-[calc(var(--cw)*0.5)]" : ""}`} />;
          })}
        </div>
      ))}
    </div>
  );
}

export function Board({ state: s, onMove, disabled, mySeats, names }: BoardProps<S, M>) {
  const [sel, setSel] = useState<number | null>(null);
  const [revealed, setRevealed] = useState<number | null>(null);
  const shared = mySeats.length > 1;
  const viewer = shared ? s.turn : mySeats[0] ?? 0;
  const over = !!game.outcome(s);
  const hidden = shared && revealed !== s.turn && !over && s.phase !== "done";
  const myTurn = !disabled && s.turn === viewer && !over;
  const nameOf = (p: number) => names?.[p] ?? `Player ${p + 1}`;
  const them = 1 - viewer;
  const hand = s.hands[viewer];
  const top = s.discard[s.discard.length - 1];
  const canKnock = sel !== null && deadwoodOf(hand.filter((id) => id !== sel)) <= 10;
  const dwNow = s.phase === "discard" && sel !== null ? deadwoodOf(hand.filter((id) => id !== sel)) : s.phase === "discard" ? null : deadwoodOf(hand);
  const r = s.result;

  return (
    <div className="flex flex-col items-center gap-4 w-[min(100cqw,860px)] [--cw:clamp(64px,min(18cqw,17cqh),128px)]">
      <div className="flex flex-wrap justify-center gap-x-8 text-sm">
        {[viewer, them].map((p) => (
          <span key={p} className={`flex items-center gap-2 ${s.turn === p && !over ? "text-fg" : "text-muted"}`}>
            {s.turn === p && !over && s.phase !== "done" && <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />}
            {nameOf(p)} <b className="text-fg text-base font-semibold tabular-nums">{s.scores[p]}</b>
          </span>
        ))}
        <span className="text-faint">· to {TARGET}</span>
      </div>

      {s.phase === "done" && r ? (
        // End of a hand: both hands face up, melds grouped, layoffs marked.
        <div className="flex flex-col items-center gap-4 w-full fade-up">
          <div className="text-lg font-medium">{r.knocker === null ? "Dead hand" : r.gin ? `${nameOf(r.knocker)} went gin` : r.undercut ? `${nameOf(r.winner!)} undercut ${nameOf(r.knocker)}` : `${nameOf(r.knocker)} knocked`}</div>
          {r.winner !== null && <div className="text-sm text-muted">{nameOf(r.winner)} scores <b className="text-fg">{r.points}</b></div>}
          {[them, viewer].map((p) => (
            <div key={p} className="flex flex-col items-center gap-1">
              <div className="text-sm text-muted">{nameOf(p)} · deadwood {sum(r.deadwood[p])}</div>
              <div className="flex flex-wrap justify-center items-end gap-x-3 gap-y-2 [--cw:clamp(36px,7cqw,58px)]">
                {[...r.melds[p], r.deadwood[p]].map((g, gi) => g.length > 0 && (
                  <div key={gi} className={`flex ${gi < r.melds[p].length ? "rounded-lg bg-white/[0.04] p-1.5 ring-1 ring-white/10" : ""}`}>
                    {g.map((id, j) => <PlayingCard key={id} id={id} className={`${j ? "-ml-[calc(var(--cw)*0.5)]" : ""} ${r.layoffs.includes(id) ? "ring-2 ring-[#3a9f6f]" : ""}`} />)}
                  </div>
                ))}
              </div>
            </div>
          ))}
          {r.layoffs.length > 0 && <div className="text-xs text-faint">Green-ringed cards were laid off onto the knocker&apos;s melds.</div>}
          {myTurn && <button onClick={() => onMove({ next: true })} className="btn-primary">Next hand</button>}
        </div>
      ) : (
        <>
          <div className="flex flex-col items-center gap-1.5">
            <div className="flex [--cw:clamp(28px,4.4cqw,38px)] h-[calc(var(--cw)*1.4)]">
              {s.hands[them].map((_, j) => <PlayingCard key={j} className={j ? "-ml-[calc(var(--cw)*0.74)]" : ""} />)}
            </div>
            <span className="text-sm text-muted">{nameOf(them)}</span>
          </div>

          <div className="flex items-center gap-8 py-1">
            <button onClick={() => onMove({ draw: "stock" })} disabled={!myTurn || s.phase !== "draw" || hidden} title="Draw from the stock"
              className="relative w-[var(--cw)] aspect-[5/7] disabled:cursor-default group">
              {[0, 1, 2].map((j) => (
                <div key={j} className="absolute inset-0" style={{ transform: `translate(${(2 - j) * -3}px, ${(2 - j) * -3}px)` }}>
                  <PlayingCard className={j === 2 ? "group-enabled:group-hover:-translate-y-1.5 group-enabled:ring-2 group-enabled:ring-[#4b6fd6]" : ""} />
                </div>
              ))}
              <span className="absolute -bottom-6 inset-x-0 text-center text-xs text-faint tabular-nums">{s.stock.length}</span>
            </button>
            <button onClick={() => onMove({ draw: "discard" })} disabled={!myTurn || s.phase !== "draw" || top === undefined || hidden} title="Take the discard"
              className="relative w-[var(--cw)] aspect-[5/7] disabled:cursor-default group">
              {top !== undefined
                ? <div key={top} className="absolute inset-0 anim-discard"><PlayingCard id={top} className="group-enabled:group-hover:-translate-y-1.5 group-enabled:ring-2 group-enabled:ring-[#4b6fd6]" /></div>
                : <div className="absolute inset-0 rounded-[8px] border-2 border-dashed border-line-strong" />}
            </button>
          </div>

          <div className="text-sm text-muted h-5">{s.log.replace(/Player (\d)/g, (_, n) => nameOf(Number(n) - 1))}</div>

          {hidden ? <RevealGate name={nameOf(s.turn)} onReveal={() => setRevealed(s.turn)} /> : (
            <div className="w-full flex flex-col items-center gap-2">
              <MeldRow hand={hand} selected={sel} onPick={(id) => setSel(sel === id ? null : id)}
                pickable={(id) => myTurn && s.phase === "discard" && id !== s.took} />
              <div className="min-h-10 flex flex-wrap items-center justify-center gap-2 text-sm text-muted">
                {dwNow !== null && <span className="tabular-nums">Deadwood <b className="text-fg">{dwNow}</b></span>}
                {myTurn && s.phase === "draw" && <span>· Draw from the stock or take the discard</span>}
                {myTurn && s.phase === "discard" && sel === null && <span>· Pick a card to discard</span>}
                {myTurn && s.phase === "discard" && sel !== null && (
                  <>
                    <button onClick={() => { onMove({ discard: sel }); setSel(null); setRevealed(null); }} className="btn-secondary">Discard</button>
                    {canKnock && (
                      <button onClick={() => { onMove({ discard: sel, knock: true }); setSel(null); }} className="btn-primary">
                        <Icon name="front_hand" size={18} />{dwNow === 0 ? "Gin!" : "Knock"}
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
