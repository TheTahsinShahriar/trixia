"use client";
import { useState } from "react";
import type { BoardProps, Outcome, TurnGame } from "@/lib/types";
import { shuffle } from "@/lib/rng";
import { PlayingCard } from "@/components/PlayingCard";
import { Hand, RevealGate, Seat, SUIT_NAME, SUIT_SYMBOL, rankOf, sortHand, suitOf } from "./cards";
import { RoundTable } from "@/components/RoundTable";

// Crazy Eights: match the top card's suit or rank. Eights are wild and name the next suit.
// Can't play? Draw one at a time until you can. First to empty their hand wins.
type S = {
  players: number; rng: number; hands: number[][]; pile: number[]; discard: number[];
  suit: number; turn: number; passes: number; winner: number | null; draw: boolean; log: string;
};
type M = { play: number; suit?: number } | { draw: true } | { pass: true };

const EIGHT = 7;
const top = (s: S) => s.discard[s.discard.length - 1];
export const playable = (s: S, id: number) => rankOf(id) === EIGHT || suitOf(id) === s.suit || rankOf(id) === rankOf(top(s));
const canPlay = (s: S) => s.hands[s.turn].some((id) => playable(s, id));

/** Draws one card for the current player, reshuffling the discard pile (all but its top) when the stock runs out. */
function drawOne(s: S): S {
  let { pile, discard, rng } = s;
  if (!pile.length && discard.length > 1) {
    [pile, rng] = shuffle(discard.slice(0, -1), rng);
    discard = [top(s)];
  }
  if (!pile.length) return s;
  const hands = s.hands.map((h, p) => (p === s.turn ? [...h, pile[0]] : h));
  return { ...s, rng, pile: pile.slice(1), discard, hands };
}

export const game: TurnGame<S, M> = {
  id: "crazy-eights",
  minPlayers: 2,
  maxPlayers: 8,
  init(players, seed) {
    const [deck, rng] = shuffle([...Array(52).keys()], seed | 0);
    const per = players === 2 ? 7 : 5;
    const hands = Array.from({ length: players }, (_, p) => deck.slice(p * per, (p + 1) * per));
    const rest = deck.slice(players * per);
    const first = rest.findIndex((id) => rankOf(id) !== EIGHT); // never start on an eight
    const start = rest[first];
    return { players, rng, hands, pile: rest.filter((_, i) => i !== first), discard: [start], suit: suitOf(start), turn: 0, passes: 0, winner: null, draw: false, log: "" };
  },
  current: (s) => s.turn,
  apply(s, m) {
    if (s.winner !== null || s.draw) return s;
    const me = s.turn, next = (me + 1) % s.players;
    if ("draw" in m) {
      if (canPlay(s)) return s;
      const after = drawOne(s);
      return after === s ? s : { ...after, log: `Player ${me + 1} drew a card` };
    }
    if ("pass" in m) {
      // Only when you can't play and there's nothing left to draw.
      if (canPlay(s) || drawOne(s) !== s) return s;
      const passes = s.passes + 1;
      if (passes >= s.players) {
        const n = s.hands.map((h) => h.length), low = Math.min(...n);
        const tied = n.filter((x) => x === low).length > 1;
        return { ...s, passes, winner: tied ? null : n.indexOf(low), draw: tied, log: "Nobody can play: fewest cards wins" };
      }
      return { ...s, passes, turn: next, log: `Player ${me + 1} passed` };
    }
    if (!s.hands[me].includes(m.play) || !playable(s, m.play)) return s;
    const eight = rankOf(m.play) === EIGHT;
    const suit = eight ? Math.max(0, Math.min(3, m.suit ?? suitOf(m.play))) : suitOf(m.play);
    const hands = s.hands.map((h, p) => (p === me ? h.filter((id) => id !== m.play) : h));
    const done = !hands[me].length;
    return {
      ...s, hands, discard: [...s.discard, m.play], suit, passes: 0, turn: done ? me : next, winner: done ? me : null,
      log: eight ? `Player ${me + 1} played an eight: ${SUIT_NAME[suit].toLowerCase()}` : `Player ${me + 1} played`,
    };
  },
  outcome: (s): Outcome => (s.draw ? { winner: null, draw: true } : s.winner !== null ? { winner: s.winner } : null),
  ai(s) {
    const hand = s.hands[s.turn], ok = hand.filter((id) => playable(s, id));
    if (!ok.length) return drawOne(s) !== s ? { draw: true } : { pass: true };
    const count = [0, 1, 2, 3].map((x) => hand.filter((id) => suitOf(id) === x && rankOf(id) !== EIGHT).length);
    const fav = count.indexOf(Math.max(...count));
    // Keep eights for emergencies; prefer cards from the suit you hold most, and high ones first.
    const plain = ok.filter((id) => rankOf(id) !== EIGHT);
    const nextSmall = s.hands[(s.turn + 1) % s.players].length <= 2;
    const pool = plain.length && !(nextSmall && plain.length < ok.length && Math.random() < 0.5) ? plain : ok;
    const pick = pool.reduce((a, b) => {
      const v = (id: number) => count[suitOf(id)] * 3 + rankOf(id) / 4;
      return v(b) > v(a) ? b : a;
    });
    return { play: pick, suit: fav };
  },
  aiDelay: () => 850,
};

export function Board({ state: s, onMove, disabled, mySeats, names }: BoardProps<S, M>) {
  const [choosing, setChoosing] = useState<number | null>(null);
  const [revealed, setRevealed] = useState<number | null>(null);
  const shared = mySeats.length > 1;
  const viewer = shared ? s.turn : mySeats[0] ?? 0;
  const over = s.winner !== null || s.draw;
  const hidden = shared && revealed !== s.turn && !over;
  const myTurn = !disabled && s.turn === viewer && !over;
  const nameOf = (p: number) => names?.[p] ?? `Player ${p + 1}`;
  const others = [...Array(s.players).keys()].map((i) => (viewer + 1 + i) % s.players).filter((p) => p !== viewer);
  const stockLeft = s.pile.length + Math.max(0, s.discard.length - 1);
  const play = (id: number) => (rankOf(id) === EIGHT ? setChoosing(id) : onMove({ play: id }));

  return (
    <div className="flex flex-col items-center gap-5 w-[min(100cqw,800px)] [--cw:clamp(66px,min(21cqw,17cqh),156px)]">
      <RoundTable seats={others.map((p) => <Seat key={p} name={nameOf(p)} count={s.hands[p].length} active={s.turn === p && !over} info={`${s.hands[p].length} cards`} />)}>
        <div className="flex items-center gap-6 sm:gap-10 py-1">
        <button onClick={() => onMove({ draw: true })} disabled={!myTurn || canPlay(s) || !stockLeft || hidden} title="Draw"
          className="relative w-[var(--cw)] aspect-[5/7] disabled:cursor-default group">
          {[...Array(Math.min(3, Math.max(1, Math.ceil(s.pile.length / 15))))].map((_, j, all) => (
            <div key={j} className="absolute inset-0" style={{ transform: `translate(${(all.length - 1 - j) * -3}px, ${(all.length - 1 - j) * -3}px)` }}>
              <PlayingCard className={j === all.length - 1 ? "group-enabled:group-hover:-translate-y-1.5 group-enabled:ring-2 group-enabled:ring-[#4b6fd6]" : ""} />
            </div>
          ))}
          <span className="absolute -bottom-6 inset-x-0 text-center text-xs text-faint tabular-nums">{s.pile.length}</span>
        </button>
        <div className="relative w-[var(--cw)] aspect-[5/7]">
          {s.discard.slice(-4).map((id, j, all) => (
            <div key={id} className={`absolute inset-0 ${j === all.length - 1 ? "anim-discard" : ""}`}
              style={{ transform: `translate(${((id * 53) % 9) - 4}px, ${((id * 29) % 7) - 3}px) rotate(${((id * 37) % 17) - 8}deg)` }}>
              <PlayingCard id={id} />
            </div>
          ))}
        </div>
        {/* The suit to follow: matters most after an eight. */}
        <div className="flex flex-col items-center gap-1">
          <span key={s.suit} className={`text-4xl leading-none anim-land ${s.suit === 1 || s.suit === 2 ? "text-[#e5484d]" : "text-fg"}`}>{SUIT_SYMBOL[s.suit]}</span>
          <span className="text-xs text-muted">{SUIT_NAME[s.suit]}</span>
        </div>
      </div>
      </RoundTable>

      <div className="text-sm text-muted h-5">{s.log.replace(/Player (\d)/g, (_, n) => nameOf(Number(n) - 1))}</div>

      {hidden ? <RevealGate name={nameOf(s.turn)} onReveal={() => setRevealed(s.turn)} /> : (
        <div className="w-full flex flex-col items-center gap-2">
          <Hand cards={sortHand(s.hands[viewer] ?? [])} playable={(id) => playable(s, id)} onPick={play} myTurn={myTurn} selected={choosing !== null ? [choosing] : []} />
          <div className="h-10 flex items-center gap-2 text-sm text-muted">
            {choosing !== null ? (
              <>
                <span>Call a suit</span>
                {[0, 1, 2, 3].map((x) => (
                  <button key={x} onClick={() => { onMove({ play: choosing, suit: x }); setChoosing(null); }} aria-label={SUIT_NAME[x]}
                    className={`w-11 h-10 rounded-lg border border-line-strong text-2xl hover:bg-white/10 transition-colors ${x === 1 || x === 2 ? "text-[#e5484d]" : "text-fg"}`}>{SUIT_SYMBOL[x]}</button>
                ))}
                <button onClick={() => setChoosing(null)} className="ml-1 text-muted hover:text-fg">Cancel</button>
              </>
            ) : myTurn && !canPlay(s) ? (
              stockLeft ? <button onClick={() => onMove({ draw: true })} className="btn-primary">Draw a card</button>
                : <button onClick={() => onMove({ pass: true })} className="btn-secondary">Pass</button>
            ) : myTurn ? "Play a card that matches, or an eight" : ""}
          </div>
        </div>
      )}
    </div>
  );
}
