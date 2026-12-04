"use client";
// Shared pieces for the standard-deck card games (Crazy Eights, Hearts, Spades, Gin Rummy).
// Card ids 0–51: rank = id % 13 (0 = ace … 12 = king), suit = id / 13 (0 ♠, 1 ♥, 2 ♦, 3 ♣).
import { PlayingCard } from "@/components/PlayingCard";
import { Icon } from "@/components/Icon";

export const suitOf = (id: number) => Math.floor(id / 13);
export const rankOf = (id: number) => id % 13;
/** Ace high: 2 = 1 … king = 12, ace = 13. */
export const high = (id: number) => (rankOf(id) === 0 ? 13 : rankOf(id));
export const SUIT_SYMBOL = ["♠", "♥", "♦", "♣"];
export const SUIT_NAME = ["Spades", "Hearts", "Diamonds", "Clubs"];
const SUIT_ORDER = [0, 1, 3, 2]; // alternate black and red when sorting a hand

/** Sort for display: by suit (alternating colours), then rank. `aceHigh` puts aces after kings. */
export function sortHand(h: number[], aceHigh = true) {
  return [...h].sort((a, b) => SUIT_ORDER.indexOf(suitOf(a)) - SUIT_ORDER.indexOf(suitOf(b)) || (aceHigh ? high(a) - high(b) : rankOf(a) - rankOf(b)));
}

/** Winner of a trick: highest trump if any, otherwise highest card of the suit led. `plays` are [seat, card]. */
export function trickWinner(plays: [number, number][], trump: number | null): number {
  let best = plays[0];
  for (const p of plays.slice(1)) {
    const s = suitOf(p[1]), bs = suitOf(best[1]);
    if ((s === trump && bs !== trump) || (s === bs && high(p[1]) > high(best[1]))) best = p;
  }
  return best[0];
}

/** The fan of cards in your hand. Playable cards lift on hover; others dim on your turn. */
export function Hand({ cards, playable, onPick, selected, myTurn }: {
  cards: number[]; playable?: (id: number) => boolean; onPick?: (id: number) => void; selected?: number[]; myTurn: boolean;
}) {
  return (
    <div className="flex justify-center max-w-full overflow-x-auto pt-5 pb-2 px-4">
      {cards.map((id, j) => {
        const ok = myTurn && (playable ? playable(id) : true);
        return (
          <PlayingCard key={id} id={id} lift={ok} dim={myTurn && !ok} selected={selected?.includes(id)}
            onClick={ok && onPick ? () => onPick(id) : undefined}
            className={`fade-up ${j ? "-ml-[calc(var(--cw)*0.45)]" : ""}`} />
        );
      })}
    </div>
  );
}

/** A face-down fan for an opponent, with their name and a line of extra info. */
export function Seat({ name, count, active, info, className = "" }: { name: string; count: number; active: boolean; info?: React.ReactNode; className?: string }) {
  return (
    <div className={`flex flex-col items-center gap-1.5 ${className}`}>
      <div className="flex [--cw:clamp(30px,5cqw,42px)] h-[calc(var(--cw)*1.4)]">
        {[...Array(Math.min(count, 10))].map((_, j) => <PlayingCard key={j} className={j ? "-ml-[calc(var(--cw)*0.76)]" : ""} />)}
      </div>
      <div className={`text-xs sm:text-sm leading-tight flex flex-col items-center whitespace-nowrap ${active ? "text-fg" : "text-muted"}`}>
        <span className="flex items-center gap-1.5">{active && <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />}{name}</span>
        {info !== undefined && <span className="text-faint">{info}</span>}
      </div>
    </div>
  );
}

/** On a shared device, hide the hand until whoever's turn it is taps to look. */
export function RevealGate({ name, onReveal }: { name: string; onReveal: () => void }) {
  return <button onClick={onReveal} className="btn-primary"><Icon name="visibility" size={18} />Show {name}&apos;s hand</button>;
}

/**
 * Four-seat trick table: opponents left, top and right of the viewer; the current trick in the middle,
 * each card nudged toward the seat that played it.
 */
export function TrickTable({ viewer, players, trick, seat, centre }: {
  viewer: number; players: number; trick: [number, number][];
  seat: (p: number, pos: "left" | "top" | "right") => React.ReactNode; centre?: React.ReactNode;
}) {
  const rel = (p: number) => (p - viewer + players) % players; // 0 = you, 1 = left, 2 = top, 3 = right
  const nudge = ["translate-y-[22%]", "-translate-x-[48%]", "-translate-y-[22%]", "translate-x-[48%]"];
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] grid-rows-[auto_auto] items-center gap-x-2 gap-y-3 w-full">
      <div />
      <div className="justify-self-center">{seat((viewer + 2) % players, "top")}</div>
      <div />
      <div className="justify-self-start">{seat((viewer + 1) % players, "left")}</div>
      <div className="relative w-[calc(var(--cw)*2.6)] h-[calc(var(--cw)*2.1)] my-2 justify-self-center">
        {trick.map(([p, id], k) => (
          <div key={id} className={`absolute inset-0 flex items-center justify-center ${nudge[rel(p)]}`} style={{ zIndex: k }}>
            <PlayingCard id={id} className="anim-land" style={{ rotate: `${((id * 37) % 11) - 5}deg` }} />
          </div>
        ))}
        {!trick.length && centre && <div className="absolute inset-0 flex items-center justify-center text-center">{centre}</div>}
      </div>
      <div className="justify-self-end">{seat((viewer + 3) % players, "right")}</div>
    </div>
  );
}
