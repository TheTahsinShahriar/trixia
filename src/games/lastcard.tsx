"use client";
import { createContext, useContext, useId, useState } from "react";
import classicDeck from "../../public/cards/last-card/classic/deck.json";
import mercilessDeck from "../../public/cards/last-card/merciless/deck.json";
import { artFile } from "@/lib/assets";
import allwildDeck from "../../public/cards/last-card/allwild/deck.json";
import type { BoardProps, TurnGame } from "@/lib/types";
import * as flipMode from "./flip";
import { shuffle } from "@/lib/rng";
import { PLAYER } from "@/lib/palette";
import { Icon } from "@/components/Icon";

// Last Card: a colour-matching shedding game. Empty your hand first to win.
// Classic: skip, reverse, +2 and wild +4. Merciless: draw cards stack, bigger draws (+6, +10),
// skip everyone, discard a whole colour, colour roulette, and anyone holding 25 cards is out.

type Kind = number | "skip" | "rev" | "+2" | "+4" | "wild" | "w+4" | "w+6" | "w+10" | "wr+4" | "skip2" | "t+2" | "swap" | "skipall" | "discall" | "roulette";
type Card = { c: number; k: Kind }; // c = -1 for wild cards
type Mode = "classic" | "merciless" | "allwild" | "flip";
// Flip mode hands the whole match to the Flip engine (two-sided cards), kept in `flip`.
type FlipState = ReturnType<typeof flipMode.game.init>;
type S = {
  players: number; mode: Mode | null; rng: number;
  hands: number[][]; pile: number[]; discard: number[];
  color: number; turn: number; dir: 1 | -1;
  penalty: number; stackMin: number; drew: number | null;
  out: boolean[]; winner: number | null; log: string;
  flip?: FlipState;
  /** Merciless colour roulette: the player who must name a colour, then draw until it turns up. */
  roulette?: number | null;
  /** Someone who went down to one card without calling it: the next player may catch them for 2 cards. */
  vulnerable?: number | null;
};
type M = { setup: Mode } | FlipMove | { play: number; color?: number; target?: number; last?: boolean } | { draw: true } | { pass: true } | { roulette: number } | { catch: true };

const OUT_AT = 25;
const DRAW: Partial<Record<string, number>> = { "+2": 2, "+4": 4, "w+4": 4, "wr+4": 4, "w+6": 6, "w+10": 10 };
const drawOf = (k: Kind) => (typeof k === "string" ? DRAW[k] ?? 0 : 0);

// Each mode's deck is defined in public/cards/last-card/<mode>/deck.json: every card, how many copies, and its image.
// Change a count there to change the deck; replace an image file (or point "image" at a new one) to restyle a card.
// Card names are "<colour>-<kind>": red, yellow, green, blue or wild, then 0-9, skip, rev, plus2, plus4, skipall,
// discall, roulette, wild, wplus4, wplus6 or wplus10.
type DeckFile = { aspect?: number[]; back: string; cards: { card: string; count: number; image: string }[] };
const COLOR_KEYS = ["red", "yellow", "green", "blue"];
const KINDS = new Set(["skip", "rev", "+2", "+4", "wild", "w+4", "w+6", "w+10", "wr+4", "skip2", "t+2", "swap", "skipall", "discall", "roulette"]);
/** File-safe name for a card: "red-7", "blue-plus2", "wild-wplus4". */
export const cardKey = (c: Card) => `${c.c === -1 ? "wild" : COLOR_KEYS[c.c]}-${String(c.k).replace("+", "plus")}`;
function parseCard(name: string): Card | null {
  const [col, raw] = name.split(/-(.+)/);
  const c = col === "wild" ? -1 : COLOR_KEYS.indexOf(col);
  const kind = raw?.replace("plus", "+");
  if (c < -1 || !kind) return null;
  if (/^\d$/.test(kind)) return { c, k: Number(kind) };
  return KINDS.has(kind) ? { c, k: kind as Kind } : null;
}
type Deck = { cards: Card[]; images: Map<string, string>; back: string; aspect: string };
function fromFile(mode: string, d: DeckFile): Deck {
  const cards: Card[] = [], images = new Map<string, string>();
  for (const e of d.cards) {
    const card = parseCard(e.card);
    if (!card) { console.warn(`last-card/${mode}/deck.json: unknown card "${e.card}"`); continue; }
    for (let i = 0; i < e.count; i++) cards.push(card);
    if (e.image) images.set(cardKey(card), `/cards/last-card/${mode}/${artFile(e.image)}`);
  }
  // Card shape (width/height) for the whole deck, from deck.json "aspect": [5, 7] by default.
  const [aw, ah] = d.aspect?.length === 2 ? d.aspect : [5, 7];
  return { cards, images, back: `/cards/last-card/${mode}/${artFile(d.back)}`, aspect: `${aw}/${ah}` };
}
type FlipMove = Parameters<typeof flipMode.game.apply>[1];
export const DECK_FILES: Record<Exclude<Mode, "flip">, Deck> = {
  classic: fromFile("classic", classicDeck), merciless: fromFile("merciless", mercilessDeck), allwild: fromFile("allwild", allwildDeck),
};
const DECKS = { classic: DECK_FILES.classic.cards, merciless: DECK_FILES.merciless.cards, allwild: DECK_FILES.allwild.cards };
const cardOf = (s: S, id: number) => DECKS[s.mode as Exclude<Mode, "flip">][id];

/* ---------- rules ---------- */

function next(s: S, from: number, steps = 1): number {
  let t = from;
  for (let i = 0; i < steps; i++) {
    do t = (t + s.dir + s.players) % s.players; while (s.out[t] && t !== from);
  }
  return t;
}
const alive = (s: S) => s.out.filter((o) => !o).length;

export function playable(s: S, id: number): boolean {
  if (s.mode === null || s.winner !== null || s.roulette != null) return false;
  const card = cardOf(s, id);
  if (s.drew !== null && id !== s.drew) return false;
  if (s.penalty > 0) return drawOf(card.k) >= s.stackMin;
  const top = cardOf(s, s.discard[s.discard.length - 1]);
  return card.c === -1 || card.c === s.color || card.k === top.k;
}

/** Draws n cards for player p, reshuffling the discard pile into the pile when needed. Mutates the copy. */
function drawCards(s: S, p: number, n: number): number[] {
  const got: number[] = [];
  for (let i = 0; i < n; i++) {
    if (!s.pile.length) {
      if (s.discard.length <= 1) break;
      const top = s.discard[s.discard.length - 1];
      [s.pile, s.rng] = shuffle(s.discard.slice(0, -1), s.rng);
      s.discard = [top];
    }
    got.push(s.pile.pop()!);
  }
  s.hands[p] = [...s.hands[p], ...got];
  return got;
}

/** Merciless: knock out anyone holding too many cards; their cards go to the bottom of the pile. */
function mercy(s: S) {
  if (s.mode !== "merciless") return;
  s.hands.forEach((h, p) => {
    if (!s.out[p] && h.length >= OUT_AT) { s.out = s.out.map((o, i) => o || i === p); s.pile = [...h, ...s.pile]; s.hands[p] = []; s.log = `Player ${p + 1} is out with ${h.length} cards`; }
  });
  if (alive(s) === 1) s.winner = s.out.findIndex((o) => !o);
}

function clone(s: S): S {
  return { ...s, hands: s.hands.map((h) => [...h]), pile: [...s.pile], discard: [...s.discard], out: [...s.out] };
}

export const game: TurnGame<S, M> = {
  id: "last-card",
  minPlayers: 2,
  maxPlayers: 8,
  init: (players, seed) => ({
    players, mode: null, rng: seed | 0, hands: Array.from({ length: players }, () => []), pile: [], discard: [],
    color: 0, turn: 0, dir: 1, penalty: 0, stackMin: 0, drew: null, out: Array(players).fill(false), winner: null, log: "",
  }),
  current: (s) => (s.mode === "flip" ? flipMode.game.current(s.flip!) : s.turn),
  outcome: (s) => (s.mode === "flip" ? flipMode.game.outcome(s.flip!) : s.winner !== null ? { winner: s.winner } : null),

  apply(prev, m) {
    if (prev.winner !== null) return prev;
    if (prev.mode === "flip") {
      if ("setup" in m) return prev;
      const f = flipMode.game.apply(prev.flip!, m as FlipMove);
      return f === prev.flip ? prev : { ...prev, flip: f, turn: flipMode.game.current(f) };
    }
    if ("setup" in m) {
      if (prev.mode !== null) return prev;
      if (m.setup === "flip") {
        const f = flipMode.game.init(prev.players, prev.rng);
        return { ...prev, mode: "flip", flip: f, turn: flipMode.game.current(f) };
      }
      const s = clone({ ...prev, mode: m.setup });
      const deck = DECKS[m.setup];
      [s.pile, s.rng] = shuffle(deck.map((_, i) => i), s.rng);
      for (let p = 0; p < s.players; p++) s.hands[p] = s.pile.splice(-7);
      // Flip until a plain number card starts the discard pile.
      const first = s.pile.findLastIndex((id) => typeof deck[id].k === "number" || deck[id].k === "wild");
      s.discard = s.pile.splice(first, 1);
      s.color = Math.max(0, deck[s.discard[0]].c);
      s.log = "Cards dealt";
      return s;
    }
    if (prev.mode === null || "setup" in m) return prev;
    const s = clone(prev);
    const me = s.turn;

    // Catch: the player whose turn it is points out that the last player didn't call their last card. It doesn't use up the turn.
    if ("catch" in m) {
      if (s.vulnerable == null || s.vulnerable === me) return prev;
      const v = s.vulnerable;
      drawCards(s, v, 2);
      s.vulnerable = null;
      s.log = `Player ${me + 1} caught Player ${v + 1}: +2 for not calling last card`;
      mercy(s);
      return s;
    }
    s.vulnerable = null; // any other move ends the chance to catch

    // Colour roulette: the victim names a colour and draws until it turns up, then loses their turn.
    if ((s.roulette != null) !== ("roulette" in m)) return prev;
    if ("roulette" in m) {
      if (s.roulette !== me) return prev;
      s.color = Math.max(0, Math.min(3, m.roulette));
      let got: number[], n = 0;
      do { got = drawCards(s, me, 1); n += got.length; } while (got.length && cardOf(s, got[0]).c !== s.color);
      s.roulette = null;
      s.log = `Player ${me + 1} named ${COLOR_NAMES[s.color].toLowerCase()} and drew ${n}`;
      mercy(s);
      if (s.winner === null) s.turn = next(s, me);
      return s;
    }

    if ("pass" in m) {
      if (s.drew === null) return prev;
      s.drew = null; s.turn = next(s, me); s.log = `Player ${me + 1} passed`;
      return s;
    }

    if ("draw" in m) {
      if (s.drew !== null) return prev;
      if (s.penalty > 0) {
        const n = drawCards(s, me, s.penalty).length;
        s.log = `Player ${me + 1} took ${n}`;
        s.penalty = 0; s.stackMin = 0; s.turn = next(s, me);
        mercy(s);
        if (s.out[s.turn]) s.turn = next(s, s.turn);
        return s;
      }
      // Classic draws one; Merciless keeps drawing until something can be played.
      let got: number[] = [], total = 0;
      do { got = drawCards(s, me, 1); total += got.length; }
      while (s.mode === "merciless" && got.length && !playable({ ...s, drew: null }, got[0]));
      s.log = `Player ${me + 1} drew ${total}`;
      mercy(s);
      if (s.out[me]) { s.turn = next(s, me); return s; }
      if (got.length && playable({ ...s, drew: null }, got[0])) s.drew = got[0];
      else s.turn = next(s, me);
      return s;
    }

    // Play a card.
    if (!s.hands[me].includes(m.play) || !playable(s, m.play)) return prev;
    const card = cardOf(s, m.play);
    s.hands[me] = s.hands[me].filter((id) => id !== m.play);
    s.discard.push(m.play);
    s.drew = null;
    s.color = card.c >= 0 ? card.c : Math.max(0, Math.min(3, m.color ?? 0));
    s.log = `Player ${me + 1} played ${label(card.k)}`;
    let steps = 1;
    const dn = drawOf(card.k);
    // Wild reverse +4: turn play around first, so the player who now comes next takes the draw.
    if (card.k === "wr+4") s.dir = (s.dir * -1) as 1 | -1;
    if (card.k === "skip") steps = 2;
    else if (card.k === "rev") { s.dir = (s.dir * -1) as 1 | -1; if (alive(s) === 2) steps = 0; }
    else if (card.k === "skipall") steps = 0;
    // Skip two: the next two players miss a turn (with two players, you simply go again).
    else if (card.k === "skip2") steps = alive(s) === 2 ? 0 : 3;
    else if (card.k === "discall") {
      const same = s.hands[me].filter((id) => cardOf(s, id).c === card.c);
      s.hands[me] = s.hands[me].filter((id) => !same.includes(id));
      s.discard = [...s.discard.slice(0, -1), ...same, m.play];
    } else if (card.k === "roulette") {
      // The next player names the colour (a separate move), so hand them the turn.
      if (s.hands[me].length) { s.roulette = next(s, me); s.turn = s.roulette; mercy(s); return s; }
    } else if (dn) {
      if (s.mode !== "merciless") { drawCards(s, next(s, me), dn); steps = 2; }
      else { s.penalty += dn; s.stackMin = dn; }
    }
    if (!s.hands[me].length) { s.winner = me; return s; }
    if (s.hands[me].length === 1) {
      if ((m as { last?: boolean }).last) s.log = `Player ${me + 1}: last card!`;
      else s.vulnerable = me;
    }
    // The chosen player for a 7, Targeted Draw 2 or Forced Swap; otherwise whoever holds the fewest cards.
    const pickTarget = () => {
      const others = s.hands.map((_, p) => p).filter((p) => p !== me && !s.out[p]);
      const want = (m as { target?: number }).target ?? -1;
      return others.includes(want) ? want : others.reduce((a, b) => (s.hands[b].length < s.hands[a].length ? b : a));
    };
    if (card.k === "t+2") {
      const t = pickTarget();
      drawCards(s, t, 2);
      s.log = `Player ${me + 1} made Player ${t + 1} draw 2`;
    } else if (card.k === "swap") {
      const t = pickTarget();
      [s.hands[me], s.hands[t]] = [s.hands[t], s.hands[me]];
      s.vulnerable = null;
      s.log = `Player ${me + 1} swapped hands with Player ${t + 1}`;
    }
    // Merciless 7–0 rule: a 7 swaps your hand with a player you pick; a 0 passes every hand along in the direction of play.
    if (s.mode === "merciless" && card.k === 7) {
      const t = pickTarget();
      [s.hands[me], s.hands[t]] = [s.hands[t], s.hands[me]];
      s.log = `Player ${me + 1} swapped hands with Player ${t + 1}`;
    } else if (s.mode === "merciless" && card.k === 0) {
      const before = s.hands.map((h) => h);
      s.hands.forEach((_, p) => { if (!s.out[p]) s.hands[next(s, p)] = before[p]; });
      s.log = `Player ${me + 1} played a 0: everyone passed their hand on`;
    }
    mercy(s);
    if (s.winner !== null) return s;
    s.turn = steps === 0 ? me : next(s, me, steps);
    return s;
  },

  ai(s) {
    if (s.mode === null) return { setup: (["classic", "merciless", "allwild", "flip"] as const)[Math.floor(Math.random() * 4)] };
    if (s.mode === "flip") return flipMode.game.ai(s.flip!);
    const hand = s.hands[s.turn];
    if (s.vulnerable != null && s.vulnerable !== s.turn) return { catch: true };
    if (s.roulette != null) {
      // Name the colour you hold most of, so whatever you draw is likely useful.
      const c = [0, 1, 2, 3].map((k) => hand.filter((id) => cardOf(s, id).c === k).length);
      return { roulette: c.indexOf(Math.max(...c)) };
    }
    const ok = hand.filter((id) => playable(s, id));
    if (!ok.length) return s.drew !== null ? { pass: true } : { draw: true };
    const counts = [0, 1, 2, 3].map((c) => hand.filter((id) => cardOf(s, id).c === c).length);
    const best = counts.indexOf(Math.max(...counts));
    const nextSmall = s.hands[next(s, s.turn)].length <= 3;
    const score = (id: number) => {
      const { c, k } = cardOf(s, id);
      let v = typeof k === "number" ? k : 10;
      if (c === -1) v = nextSmall ? 40 : -5; // keep wilds unless someone is close to winning
      if (drawOf(k) && nextSmall) v += 30;
      if (k === "discall") v += counts[c] * 6;
      if (c === best) v += 3;
      return v;
    };
    const pick = ok.reduce((a, b) => (score(b) > score(a) ? b : a));
    // A 7 swaps with whoever holds the fewest cards.
    const target = s.hands.map((_, p) => p).filter((p) => p !== s.turn && !s.out[p]).reduce((a, b) => (a < 0 || s.hands[b].length < s.hands[a].length ? b : a), -1 as number);
    // The computer remembers to call its last card nine times in ten.
    const last = hand.length === 2 && Math.random() < 0.9;
    return { play: pick, color: best, ...(target >= 0 ? { target } : {}), ...(last ? { last } : {}) };
  },
  aiDelay: (s) => (s.mode === "flip" ? flipMode.game.aiDelay?.(s.flip!) ?? 900 : 900),
};

/* ---------- view ---------- */

/** Which mode's deck.json images cards use. "drawn" forces the built-in drawing (used to export the defaults). */
export const ArtDeck = createContext<string>("classic");
/** Every distinct card in a mode's deck, in deck order. */
export function cardFaces(mode: Exclude<Mode, "flip">): Card[] {
  const seen = new Set<string>();
  return DECKS[mode].filter((c) => !seen.has(cardKey(c)) && !!seen.add(cardKey(c)));
}
export type { Card };

export const CARD_COLORS = [PLAYER.red, PLAYER.amber, PLAYER.green, PLAYER.blue];
const COLOR_NAMES = ["Red", "Yellow", "Green", "Blue"];
function label(k: Kind) {
  return ({ skip: "Skip", rev: "Reverse", wild: "Wild", skipall: "Skip all", discall: "Discard all", roulette: "Roulette", "wr+4": "Wild reverse +4", skip2: "Skip two", "t+2": "Targeted +2", swap: "Forced swap" } as Record<string, string>)[k as string] ?? String(k).replace("w", "Wild ");
}
const GLYPH: Partial<Record<string, string>> = { skip2: "keyboard_double_arrow_right", swap: "swap_horiz", skip: "block", rev: "sync_alt", skipall: "fast_forward", discall: "layers_clear", roulette: "casino", wild: "palette" };

function Face({ k, small }: { k: Kind; small?: boolean }) {
  const icon = typeof k === "string" ? GLYPH[k] : undefined;
  // Sized against the card width (--cw), so faces stay legible at every card size.
  if (icon) return (
    <span aria-hidden className="material-symbols-rounded select-none leading-none block"
      style={{ fontSize: small ? "calc(var(--cw) * 0.17)" : "calc(var(--cw) * 0.42)", fontVariationSettings: "'FILL' 1, 'wght' 400, 'GRAD' 0, 'opsz' 24" }}>{icon}</span>
  );
  const txt = typeof k === "number" ? String(k) : k === "wr+4" ? "⇄+4" : k === "t+2" ? "◎+2" : k.replace("w", "");
  return <span className={small ? "text-[calc(var(--cw)*0.16)] font-bold leading-none" : "text-[calc(var(--cw)*0.38)] font-bold tracking-tight leading-none"}>{txt}</span>;
}

const GOLD = "#d9a441";
/** The card back: deep charcoal, a fine gold frame, a guilloché rosette and the Trixia mark in a medallion. */
/** The Trixia card back, drawn to the deck's card shape: `h` is the height when the width is 100. */
export function CardBack({ h = 140 }: { h?: number }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox={`0 0 100 ${h}`} preserveAspectRatio="xMidYMid slice" className="absolute inset-0 w-full h-full" aria-hidden>
      <defs>
        <radialGradient id={`bg${id}`} cx="50%" cy="50%" r="75%">
          <stop offset="0" stopColor="#262b33" /><stop offset="0.6" stopColor="#181b20" /><stop offset="1" stopColor="#0e1013" />
        </radialGradient>
        <pattern id={`hatch${id}`} width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <path d="M0 0V3" stroke="white" strokeWidth="0.35" opacity="0.05" />
        </pattern>
        <linearGradient id={`leaf${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f6dfa0" /><stop offset="0.5" stopColor="#d9a441" /><stop offset="1" stopColor="#a87426" />
        </linearGradient>
        <radialGradient id={`glow${id}`} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor={GOLD} stopOpacity="0.22" /><stop offset="1" stopColor={GOLD} stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="100" height={h} fill={`url(#bg${id})`} />
      <rect width="100" height={h} fill={`url(#hatch${id})`} />
      {/* Double frame with diamond corners. */}
      <rect x="4" y="4" width="92" height={h - 8} rx="5" fill="none" stroke={GOLD} strokeOpacity="0.6" strokeWidth="0.6" />
      <rect x="6.6" y="6.6" width="86.8" height={h - 13.2} rx="3.4" fill="none" stroke={GOLD} strokeOpacity="0.28" strokeWidth="0.3" />
      {[[6.6, 6.6], [93.4, 6.6], [6.6, h - 6.6], [93.4, h - 6.6]].map(([x, y], i) => (
        <rect key={i} x={x - 1.3} y={y - 1.3} width="2.6" height="2.6" transform={`rotate(45 ${x} ${y})`} fill={GOLD} opacity="0.85" />
      ))}
      <g transform={`translate(0 ${h / 2 - 70})`}>
      {/* Guilloché rosette behind the medallion. */}
      <circle cx="50" cy="70" r="40" fill={`url(#glow${id})`} />
      <g fill="none" stroke={GOLD} strokeWidth="0.22" opacity="0.32">
        {[...Array(12)].map((_, i) => <ellipse key={i} cx="50" cy="70" rx="36" ry="13" transform={`rotate(${i * 15} 50 70)`} />)}
      </g>
      <g fill="none" stroke={GOLD} strokeWidth="0.18" opacity="0.18">
        {[...Array(24)].map((_, i) => <ellipse key={i} cx="50" cy="70" rx="24" ry="7" transform={`rotate(${i * 7.5} 50 70)`} />)}
      </g>
      {/* Medallion: the Trixia mark in gold leaf, the name set in an italic serif, and CAFÉ in spaced capitals. */}
      <circle cx="50" cy="70" r="19" fill="#111317" stroke={`url(#leaf${id})`} strokeWidth="0.9" />
      <circle cx="50" cy="70" r="16.9" fill="none" stroke={GOLD} strokeOpacity="0.35" strokeWidth="0.25" />
      <g transform="translate(45.2 55.4) scale(0.4)">
        <rect x="2" y="2" width="9" height="9" rx="2" fill={`url(#leaf${id})`} />
        <rect x="13" y="2" width="9" height="9" rx="4.5" fill="none" stroke={`url(#leaf${id})`} strokeWidth="2" />
        <rect x="2" y="13" width="9" height="9" rx="4.5" fill="none" stroke={`url(#leaf${id})`} strokeWidth="2" />
        <rect x="13" y="13" width="9" height="9" rx="2" fill="#3b82f6" stroke={`url(#leaf${id})`} strokeWidth="1" />
      </g>
      <text x="50" y="74.6" textAnchor="middle" fontFamily="Georgia, 'Times New Roman', serif" fontStyle="italic" fontSize="8.6" fill={`url(#leaf${id})`}>Trixia</text>
      <path d="M41 77.6H47.4M52.6 77.6H59" stroke={GOLD} strokeOpacity="0.6" strokeWidth="0.25" />
      <rect x="49.3" y="76.9" width="1.4" height="1.4" transform="rotate(45 50 77.6)" fill={GOLD} />
      <text x="50.5" y="81.6" textAnchor="middle" fontFamily="var(--font-geist-sans), sans-serif" fontWeight="500" fontSize="2.3" letterSpacing="1.1" fill="#e6d3a3">CAFÉ</text>
      </g>
    </svg>
  );
}

/** Card height for a width of 100, from the deck's aspect ("5/7" → 140). */
export const deckHeight = (deck?: Deck) => { const [w, h] = (deck?.aspect ?? "5/7").split("/").map(Number); return (100 * h) / w; };

export function CardView({ card, onClick, lift, dim, className = "", style }: { card?: Card; onClick?: () => void; lift?: boolean; dim?: boolean; className?: string; style?: React.CSSProperties }) {
  const base = "relative w-[var(--cw)] aspect-[var(--ca,5/7)] rounded-[10px] shrink-0 select-none shadow-[0_2px_6px_rgb(0_0_0/0.35)] transition-transform duration-150";
  const mode = useContext(ArtDeck);
  const deck = DECK_FILES[mode as Exclude<Mode, "flip">];
  const art = deck && (card ? deck.images.get(cardKey(card)) : deck.back);
  const [broken, setBroken] = useState<string | null>(null);
  if (art && broken !== art) {
    const Tag = onClick ? "button" : "div";
    return (
      <Tag {...(onClick ? { type: "button" as const, onClick } : {})} aria-label={card ? label(card.k) : "Card back"}
        className={`${base} overflow-hidden bg-[#1f2328] ${lift ? "-translate-y-3 hover:-translate-y-4 cursor-pointer" : ""} ${dim ? "brightness-[0.55]" : ""} ${className}`} style={style}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={art} alt="" draggable={false} onError={() => setBroken(art)}
          ref={(el) => { if (el?.complete && !el.naturalWidth) setBroken(art); }} className="absolute inset-0 w-full h-full object-cover" />
      </Tag>
    );
  }
  if (!card) return (
    <div className={`${base} overflow-hidden ${className}`} style={style}><CardBack h={deckHeight(deck)} /></div>
  );
  const wild = card.c === -1;
  // A plain element unless it can be clicked, so cards can sit inside other buttons.
  const Tag = onClick ? "button" : "div";
  return (
    <Tag {...(onClick ? { type: "button" as const, onClick } : {})}
      className={`${base} border-2 border-white text-white ${lift ? "-translate-y-3 hover:-translate-y-4 cursor-pointer" : ""} ${dim ? "brightness-[0.55]" : ""} ${className}`}
      style={{ background: wild ? "#1f2328" : CARD_COLORS[card.c], ...style }}>
      <div className={`absolute inset-[12%] rounded-full flex items-center justify-center ${wild ? "" : "bg-white/20"}`}
        style={wild ? { background: `conic-gradient(${CARD_COLORS[0]} 0 25%, ${CARD_COLORS[1]} 0 50%, ${CARD_COLORS[2]} 0 75%, ${CARD_COLORS[3]} 0)` } : undefined}>
        <span className="drop-shadow-[0_1px_1px_rgb(0_0_0/0.35)]"><Face k={card.k} /></span>
      </div>
      <span className="absolute top-[5%] left-[9%]"><Face k={card.k} small /></span>
      <span className="absolute bottom-[5%] right-[9%] rotate-180"><Face k={card.k} small /></span>
    </Tag>
  );
}

function Setup({ canPick, onMove }: { canPick: boolean; onMove: (m: M) => void }) {
  const modes: [Mode, string, string][] = [
    ["classic", "Classic", "Match colour or number. Skip, reverse, +2 and wild +4."],
    ["merciless", "Merciless", "168 cards. Draw cards stack, wild reverse +4, +6 and +10, skip everyone, discard a colour, colour roulette. Hold 25 cards and you're out."],
    ["flip", "Flip", "Two-sided cards. A Flip card turns every card over to the harsh dark side: draw 5, skip everyone, wild until a colour."],
    ["allwild", "All Wild", "Every card is wild: you can always play. Skips, reverses, +2, +4 and skip all."],
  ];
  return (
    <div className="flex flex-col items-center gap-4 w-[min(100cqw,760px)]">
      <p className="text-muted text-sm">{canPick ? "Pick a mode" : "Waiting for the first player to pick a mode…"}</p>
      <div className="grid sm:grid-cols-2 gap-3 w-full">
        {modes.map(([id, name, blurb], i) => (
          <button key={id} disabled={!canPick} onClick={() => onMove({ setup: id })}
            className="text-left rounded-xl border border-line p-4 flex flex-col gap-3 hover:border-line-strong hover:bg-white/[0.03] transition-colors disabled:opacity-60 fade-up" style={{ animationDelay: `${i * 60}ms` }}>
            <ArtDeck.Provider value={id}><div className="flex [--cw:44px]" style={{ ["--ca" as string]: DECK_FILES[id as Exclude<Mode, "flip">]?.aspect ?? "5/7" }}>
              {(id === "classic" ? [{ c: 0, k: 7 }, { c: 3, k: "rev" }, { c: -1, k: "w+4" }] : id === "flip" ? [{ c: 1, k: "rev" }, { c: -1, k: "wild" }, { c: 3, k: "skipall" }] : id === "allwild" ? [{ c: -1, k: "skip" }, { c: -1, k: "+2" }, { c: -1, k: "rev" }] : [{ c: 2, k: "+4" }, { c: -1, k: "w+6" }, { c: -1, k: "w+10" }] as Card[]).map((c, j) => (
                <CardView key={j} card={c as Card} className={j ? "-ml-3" : ""} style={{ rotate: `${(j - 1) * 8}deg` }} />
              ))}
            </div></ArtDeck.Provider>
            <div><div className="font-medium">{name}</div><div className="text-sm text-muted mt-0.5">{blurb}</div></div>
          </button>
        ))}
      </div>
    </div>
  );
}

export function Board({ state: s, onMove, disabled, mySeats, names }: BoardProps<S, M>) {
  const [choosing, setChoosing] = useState<number | null>(null);
  const [swapping, setSwapping] = useState<number | null>(null); // a 7, Forced Swap or Targeted +2 waiting for its target
  const [calling, setCalling] = useState(false); // "Last card!" pressed before playing your second-to-last card
  const [revealed, setRevealed] = useState<number | null>(null);
  // Cards new in your hand since the last render (drawn or dealt), for the draw animation.
  const [seen, setSeen] = useState<{ viewer: number; key: string; fresh: number[] }>({ viewer: -1, key: "", fresh: [] });
  if (s.mode === null) return <Setup canPick={!disabled && mySeats.includes(s.turn)} onMove={onMove} />;
  if (s.mode === "flip") return <flipMode.Board state={s.flip!} onMove={onMove} disabled={disabled} mySeats={mySeats} names={names} players={s.players} />;

  // Whose hand to show: yours; on a shared device, whoever's turn it is (after they tap to reveal).
  const shared = mySeats.length > 1;
  const viewer = shared ? s.turn : mySeats[0] ?? 0;
  const hidden = shared && revealed !== s.turn && s.winner === null;
  const myTurn = !disabled && s.turn === viewer;
  const hand = s.hands[viewer] ?? [];
  const nameOf = (p: number) => names?.[p] ?? `Player ${p + 1}`;
  const top = s.discard.slice(-4);
  // Cards that arrived in your hand since the last turn (drawn or dealt) get the draw animation.
  if (seen.viewer !== viewer || seen.key !== hand.join()) {
    const before = seen.viewer === viewer ? seen.key.split(",").map(Number) : [];
    setSeen({ viewer, key: hand.join(), fresh: hand.filter((id) => !before.includes(id)) });
  }
  const fresh = seen.fresh;

  const playCard = (id: number) => {
    const others = [...Array(s.players).keys()].filter((p) => p !== viewer && !s.out[p]);
    if (cardOf(s, id).c === -1 && s.mode !== "allwild" && cardOf(s, id).k !== "roulette") setChoosing(id);
    else if (((s.mode === "merciless" && cardOf(s, id).k === 7) || cardOf(s, id).k === "swap") && others.length > 1 && hand.length > 1) setSwapping(id);
    else if (cardOf(s, id).k === "t+2" && others.length > 1) setSwapping(id);
    else { onMove({ play: id, ...(calling ? { last: true } : {}) }); setCalling(false); }
  };

  // Opponents in seating order starting after the viewer.
  const others = [...Array(s.players).keys()].map((i) => (viewer + 1 + i) % s.players).filter((p) => p !== viewer);

  return (
    <ArtDeck.Provider value={s.mode ?? "classic"}>
    <div className="flex flex-col items-center gap-6 w-[min(100cqw,960px)] [--cw:clamp(46px,min(14cqw,14cqh),128px)]" style={{ ["--ca" as string]: DECK_FILES[s.mode as Exclude<Mode, "flip">]?.aspect ?? "5/7" }}>
      {/* A round table: you sit at the bottom, everyone else around the far side in turn order (the next seat is on your left). */}
      <div className="relative w-full h-[clamp(220px,min(60cqw,50cqh),540px)]">
        <div className="absolute left-[4%] right-[4%] top-[14%] -bottom-[4%] rounded-[50%] border border-white/[0.06] bg-[radial-gradient(ellipse_at_center,rgb(255_255_255/0.035),transparent_70%)]" />
        {others.map((p, i) => {
          const a = Math.PI * (1 - (i + 1) / (others.length + 1));
          return (
          <div key={p} className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1 transition-opacity ${s.out[p] ? "opacity-35" : ""}`}
            style={{ left: `${50 + 45 * Math.cos(a)}%`, top: `${70 - 62 * Math.sin(a)}%` }}>
            <div className={`flex p-1 rounded-xl transition-shadow ${s.turn === p ? "shadow-[0_0_0_2px_rgb(59_130_246/0.7)]" : ""} [--cw:clamp(26px,3.8cqw,40px)]`}>
              {[...Array(Math.min(s.hands[p].length, 8))].map((_, j) => <CardView key={j} className={`anim-draw ${j ? "-ml-[calc(var(--cw)*0.78)]" : ""}`} style={{ animationDelay: `${Math.min(j, 7) * 40}ms` }} />)}
            </div>
            <div className={`text-xs sm:text-sm leading-tight whitespace-nowrap flex flex-col items-center ${s.turn === p ? "text-fg" : "text-muted"}`}>
              <span className="flex items-center gap-1.5">{s.turn === p && <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />}{nameOf(p)}</span>
              <span className="text-faint">{s.out[p] ? "out" : `${s.hands[p].length} card${s.hands[p].length === 1 ? "" : "s"}`}</span>
            </div>
          </div>
          );
        })}

      <div className="absolute left-1/2 top-[70%] -translate-x-1/2 -translate-y-1/2 flex items-center gap-6 sm:gap-10">
        {/* Draw pile: a few backs offset into a neat stack; the top one lifts on hover. */}
        <button onClick={() => onMove({ draw: true })} disabled={!myTurn || s.drew !== null || hidden} title="Draw" className="relative w-[var(--cw)] aspect-[var(--ca,5/7)] disabled:cursor-default group">
          {[...Array(Math.min(3, Math.max(1, Math.ceil(s.pile.length / 20))))].map((_, j, all) => (
            <div key={j} className="absolute inset-0" style={{ transform: `translate(${(all.length - 1 - j) * -3}px, ${(all.length - 1 - j) * -3}px)` }}>
              <CardView className={j === all.length - 1 ? "group-enabled:group-hover:-translate-y-1.5" : ""} />
            </div>
          ))}
          <span className="absolute -bottom-6 inset-x-0 text-center text-sm text-faint tabular-nums">{s.pile.length}</span>
        </button>
        {/* Discard pile: the last few cards scattered on top of each other, the newest sliding in. */}
        <div className="relative w-[var(--cw)] aspect-[var(--ca,5/7)]">
          {top.map((id, j) => {
            const rot = ((id * 37) % 17) - 8, dx = ((id * 53) % 9) - 4, dy = ((id * 29) % 7) - 3;
            const newest = j === top.length - 1;
            return (
              <div key={id} className={`absolute inset-0 ${newest ? "anim-discard" : ""}`}
                style={{ transform: `translate(${dx}px, ${dy}px) rotate(${rot}deg)`, filter: newest ? undefined : `brightness(${0.7 + 0.1 * j})` }}>
                <CardView card={cardOf(s, id)} />
              </div>
            );
          })}
        </div>
        <div className="flex flex-col items-center gap-2 text-xs text-muted">
          {s.mode !== "allwild" && <span key={`c${s.color}`} className="w-10 h-10 rounded-full border-2 border-white transition-colors anim-land" style={{ background: CARD_COLORS[s.color] }} title={COLOR_NAMES[s.color]} />}
          <span key={`d${s.dir}`} className="anim-land"><Icon name={s.dir === 1 ? "rotate_right" : "rotate_left"} size={28} /></span>
          {s.penalty > 0 && <span className="px-2.5 py-1 rounded-full bg-red-500/15 text-red-300 text-sm font-semibold anim-land" key={`p${s.penalty}`}>+{s.penalty}</span>}
        </div>
      </div>
      </div>

      <div key={s.log} className="text-base text-muted h-6 fade-up">{s.log.replace(/Player (\d)/g, (_, n) => nameOf(Number(n) - 1))}</div>

      {hidden ? (
        <button onClick={() => setRevealed(s.turn)} className="btn-primary"><Icon name="visibility" size={18} />Show {nameOf(s.turn)}&apos;s hand</button>
      ) : (
        <div className="w-full flex flex-col items-center gap-3">
          <div className="flex justify-center max-w-full overflow-x-auto pt-4 pb-2 px-4">
            {hand.map((id, j) => {
              const ok = myTurn && playable(s, id);
              const k = fresh.indexOf(id);
              return (
                <CardView key={id} card={cardOf(s, id)} lift={ok} dim={myTurn && !ok} onClick={ok ? () => playCard(id) : undefined}
                  className={`${k >= 0 ? "anim-draw" : ""} ${j ? "-ml-[calc(var(--cw)*0.42)]" : ""}`} style={k >= 0 ? { animationDelay: `${Math.min(k, 10) * 70}ms` } : undefined} />
              );
            })}
          </div>
          <div className="flex gap-2 h-9">
            {myTurn && s.vulnerable != null && s.vulnerable !== viewer && <button onClick={() => onMove({ catch: true })} className="btn-primary anim-land"><Icon name="front_hand" size={18} />Catch {nameOf(s.vulnerable)}: +2</button>}
            {myTurn && hand.length === 2 && hand.some((id) => playable(s, id)) && (
              <button onClick={() => setCalling(!calling)} className={`${calling ? "btn-primary" : "btn-secondary"} anim-land`} aria-pressed={calling}>
                <Icon name="campaign" size={18} />{calling ? "Calling last card" : "Last card!"}
              </button>
            )}
            {myTurn && s.penalty > 0 && <button onClick={() => onMove({ draw: true })} className="btn-secondary">Take +{s.penalty}</button>}
            {myTurn && s.drew !== null && <button onClick={() => onMove({ pass: true })} className="btn-secondary">Keep it and pass</button>}
            {myTurn && s.penalty === 0 && s.drew === null && !hand.some((id) => playable(s, id)) && <button onClick={() => onMove({ draw: true })} className="btn-primary">Draw</button>}
          </div>
        </div>
      )}

      {/* Colour roulette: you were hit, so you name the colour you'll draw until. */}
      {myTurn && s.roulette === viewer && !hidden && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-bg/60 backdrop-blur-[3px] fade-up">
          <div className="rounded-xl border border-line-strong bg-surface p-5 flex flex-col items-center gap-4 max-w-xs text-center">
            <div className="font-medium">Colour roulette</div>
            <p className="text-sm text-muted">Name a colour. You&apos;ll draw until it turns up, then miss your turn.</p>
            <div className="grid grid-cols-2 gap-3">
              {CARD_COLORS.map((c, i) => (
                <button key={c} onClick={() => onMove({ roulette: i })} aria-label={COLOR_NAMES[i]}
                  className="w-16 h-16 rounded-xl border-2 border-white/80 hover:scale-105 transition-transform" style={{ background: c }} />
              ))}
            </div>
          </div>
        </div>
      )}
      {swapping !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-bg/60 backdrop-blur-[3px] fade-up" onClick={() => setSwapping(null)}>
          <div className="rounded-xl border border-line-strong bg-surface p-5 flex flex-col items-center gap-4" onClick={(e) => e.stopPropagation()}>
            <div className="font-medium">{cardOf(s, swapping).k === "t+2" ? "Who draws 2?" : "Swap hands with…"}</div>
            <div className="flex flex-col gap-2 w-56">
              {[...Array(s.players).keys()].filter((p) => p !== viewer && !s.out[p]).map((p) => (
                <button key={p} onClick={() => { onMove({ play: swapping, target: p, ...(calling ? { last: true } : {}) }); setSwapping(null); setCalling(false); }}
                  className="h-11 px-4 rounded-lg border border-line hover:border-line-strong hover:bg-white/5 flex items-center justify-between">
                  <span>{nameOf(p)}</span><span className="text-sm text-muted tabular-nums">{s.hands[p].length} cards</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
      {choosing !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-bg/60 backdrop-blur-[3px] fade-up" onClick={() => setChoosing(null)}>
          <div className="rounded-xl border border-line-strong bg-surface p-5 flex flex-col items-center gap-4" onClick={(e) => e.stopPropagation()}>
            <div className="font-medium">Pick a colour</div>
            <div className="grid grid-cols-2 gap-3">
              {CARD_COLORS.map((c, i) => (
                <button key={c} onClick={() => { onMove({ play: choosing, color: i }); setChoosing(null); }} aria-label={COLOR_NAMES[i]}
                  className="w-16 h-16 rounded-xl border-2 border-white/80 hover:scale-105 transition-transform" style={{ background: c }} />
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
    </ArtDeck.Provider>
  );
}
