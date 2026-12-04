"use client";
import { useState } from "react";
import type { BoardProps, Outcome, TurnGame } from "@/lib/types";
import { shuffle } from "@/lib/rng";
import { PLAYER } from "@/lib/palette";
import { Icon } from "@/components/Icon";
import { useAsset } from "@/lib/assets";
import { RoundTable } from "@/components/RoundTable";

// Flip: a colour-matching shedding game played with two-sided cards. Every card has a light face and a dark face.
// Everyone plays the side that's showing; a Flip card turns over every hand, the deck and the discard pile.
// The light side is gentle (+1, skip, reverse, wild +2); the dark side is harsh (+5, skip everyone,
// wild draw-until-colour). You always see the other side of your opponents' cards. Empty your hand to win.
type Kind = number | "draw1" | "skip" | "rev" | "flip" | "wild" | "wild2" | "draw5" | "skipall" | "wildcolor";
type Face = { c: number; k: Kind }; // c: colour 0–3 on that side, -1 for wilds
type S = {
  players: number; rng: number; pair: number[]; side: 0 | 1;
  hands: number[][]; pile: number[]; discard: number[]; color: number; turn: number; dir: 1 | -1;
  drew: number | null; winner: number | null; flips: number; log: string;
  /** Went down to one card without calling it: the next player may catch them for 2 cards. */
  vulnerable?: number | null;
};
type M = { play: number; color?: number; last?: boolean } | { catch: true } | { draw: true } | { pass: true };

function faces(side: 0 | 1): Face[] {
  const f: Face[] = [];
  const actions: Kind[] = side === 0 ? ["draw1", "skip", "rev", "flip"] : ["draw5", "skipall", "rev", "flip"];
  for (let c = 0; c < 4; c++) {
    for (let n = 1; n <= 9; n++) f.push({ c, k: n }, { c, k: n });
    for (const k of actions) f.push({ c, k }, { c, k });
  }
  for (const k of (side === 0 ? ["wild", "wild2"] : ["wild", "wildcolor"]) as Kind[]) for (let i = 0; i < 4; i++) f.push({ c: -1, k });
  return f;
}
const LIGHT = faces(0), DARK = faces(1); // 112 each
/** Face of card `id` on a side. Card id = its light face; `pair` maps it to a dark face. */
const faceOf = (s: S, id: number, side: 0 | 1 = s.side): Face => (side === 0 ? LIGHT[id] : DARK[s.pair[id]]);
const top = (s: S) => s.discard[s.discard.length - 1];
const DRAW: Partial<Record<string, number>> = { draw1: 1, wild2: 2, draw5: 5 };

export function playable(s: S, id: number): boolean {
  if (s.winner !== null) return false;
  if (s.drew !== null && id !== s.drew) return false;
  const f = faceOf(s, id), t = faceOf(s, top(s));
  return f.c === -1 || f.c === s.color || f.k === t.k;
}

function next(s: S, from: number, steps = 1) {
  let t = from;
  for (let i = 0; i < steps; i++) t = (t + s.dir + s.players) % s.players;
  return t;
}

/** Draw for player p, reshuffling the discard pile (minus its top) into the deck if needed. Mutates the copy. */
function drawCards(s: S, p: number, n: number): number[] {
  const got: number[] = [];
  for (let i = 0; i < n; i++) {
    if (!s.pile.length) {
      if (s.discard.length <= 1) break;
      [s.pile, s.rng] = shuffle(s.discard.slice(0, -1), s.rng);
      s.discard = [top(s)];
    }
    got.push(s.pile.pop()!);
  }
  s.hands[p] = [...s.hands[p], ...got];
  return got;
}

const clone = (s: S): S => ({ ...s, hands: s.hands.map((h) => [...h]), pile: [...s.pile], discard: [...s.discard] });

export const game: TurnGame<S, M> = {
  id: "flip",
  minPlayers: 2,
  maxPlayers: 8,
  init(players, seed) {
    const [pair, r1] = shuffle([...DARK.keys()], seed | 0); // which dark face is on the back of each light face
    const [deck, rng] = shuffle([...LIGHT.keys()], r1);
    const hands = Array.from({ length: players }, () => deck.splice(-7));
    const first = deck.findLastIndex((id) => typeof LIGHT[id].k === "number");
    const start = deck.splice(first, 1)[0];
    return { players, rng, pair, side: 0, hands, pile: deck, discard: [start], color: LIGHT[start].c, turn: 0, dir: 1, drew: null, winner: null, flips: 0, log: "" };
  },
  current: (s) => s.turn,
  apply(prev, m) {
    if (prev.winner !== null) return prev;
    const s = clone(prev), me = s.turn;
    if ("catch" in m) {
      if (s.vulnerable == null || s.vulnerable === me) return prev;
      const v = s.vulnerable;
      drawCards(s, v, 2);
      s.vulnerable = null;
      s.log = `Player ${me + 1} caught Player ${v + 1}: +2 for not calling last card`;
      return s;
    }
    s.vulnerable = null;
    if ("pass" in m) {
      if (s.drew === null) return prev;
      s.drew = null; s.turn = next(s, me); s.log = `Player ${me + 1} passed`;
      return s;
    }
    if ("draw" in m) {
      if (s.drew !== null) return prev;
      const got = drawCards(s, me, 1);
      s.log = `Player ${me + 1} drew a card`;
      if (got.length && playable({ ...s, drew: null }, got[0])) s.drew = got[0];
      else s.turn = next(s, me);
      return s;
    }
    if (!s.hands[me].includes(m.play) || !playable(s, m.play)) return prev;
    const f = faceOf(s, m.play);
    s.hands[me] = s.hands[me].filter((id) => id !== m.play);
    s.discard.push(m.play);
    s.drew = null;
    s.color = f.c >= 0 ? f.c : Math.max(0, Math.min(3, m.color ?? 0));
    s.log = `Player ${me + 1} played ${label(f.k)}`;
    if (!s.hands[me].length) { s.winner = me; return s; }
    if (s.hands[me].length === 1) { if (m.last) s.log = `Player ${me + 1}: last card!`; else s.vulnerable = me; }
    let steps = 1;
    const victim = next(s, me);
    const n = DRAW[f.k as string];
    if (n) { drawCards(s, victim, n); steps = 2; }
    else if (f.k === "skip") steps = 2;
    else if (f.k === "skipall") steps = 0;
    else if (f.k === "rev") { s.dir = (s.dir * -1) as 1 | -1; if (s.players === 2) steps = 0; }
    else if (f.k === "wildcolor") {
      let got: number[];
      do got = drawCards(s, victim, 1); while (got.length && faceOf(s, got[0]).c !== s.color);
      steps = 2;
    } else if (f.k === "flip") {
      // Everything turns over. The flip card's other face sets the colour (a wild keeps the current one).
      s.side = (1 - s.side) as 0 | 1;
      s.flips++;
      const c = faceOf(s, m.play).c;
      if (c >= 0) s.color = c;
      s.log = `Player ${me + 1} flipped to the ${s.side ? "dark" : "light"} side!`;
    }
    s.turn = steps === 0 ? me : next(s, me, steps);
    return s;
  },
  outcome: (s): Outcome => (s.winner !== null ? { winner: s.winner } : null),
  ai(s) {
    if (s.vulnerable != null && s.vulnerable !== s.turn) return { catch: true };
    const hand = s.hands[s.turn], ok = hand.filter((id) => playable(s, id));
    if (!ok.length) return s.drew !== null ? { pass: true } : { draw: true };
    const counts = [0, 1, 2, 3].map((c) => hand.filter((id) => faceOf(s, id).c === c).length);
    const best = counts.indexOf(Math.max(...counts));
    const nextSmall = s.hands[next(s, s.turn)].length <= 3;
    // How bad the other side of my hand is: flip when it would leave me better off than now.
    const harsh = (side: 0 | 1) => hand.filter((id) => typeof faceOf(s, id, side).k !== "number").length;
    const score = (id: number) => {
      const { c, k } = faceOf(s, id);
      let v = typeof k === "number" ? k : 10;
      if (c === -1) v = nextSmall ? 40 : -5;
      if (DRAW[k as string] || k === "wildcolor" || k === "skipall") v += nextSmall ? 30 : 4;
      if (k === "flip") v += harsh((1 - s.side) as 0 | 1) > harsh(s.side) ? 12 : -8;
      if (c === best) v += 3;
      return v;
    };
    const pick = ok.reduce((a, b) => (score(b) > score(a) ? b : a));
    return { play: pick, color: best, ...(hand.length === 2 && Math.random() < 0.9 ? { last: true } : {}) };
  },
  aiDelay: (s) => (s.log.includes("flipped") ? 1400 : 900),
};

/* ---------- view ---------- */

const LIGHT_COLORS = [PLAYER.red, PLAYER.amber, PLAYER.green, PLAYER.blue];
const DARK_COLORS = ["#e0609d", "#26b5a6", "#ec8a3a", "#a3c93a"];
const COLOR_NAMES = [["Red", "Yellow", "Green", "Blue"], ["Pink", "Teal", "Orange", "Lime"]];
function label(k: Kind) {
  return ({ draw1: "+1", draw5: "+5", wild2: "Wild +2", skip: "Skip", skipall: "Skip everyone", rev: "Reverse", flip: "Flip", wild: "Wild", wildcolor: "Wild draw colour" } as Record<string, string>)[k as string] ?? String(k);
}
const GLYPH: Partial<Record<string, string>> = { skip: "block", skipall: "fast_forward", rev: "sync_alt", flip: "flip", wild: "palette", wildcolor: "colorize" };

function Mark({ k, small }: { k: Kind; small?: boolean }) {
  const icon = typeof k === "string" ? GLYPH[k] : undefined;
  const size = small ? "calc(var(--cw) * 0.16)" : "calc(var(--cw) * 0.4)";
  if (icon) return <span aria-hidden className="material-symbols-rounded leading-none block" style={{ fontSize: size, fontVariationSettings: "'FILL' 1, 'wght' 400" }}>{icon}</span>;
  const txt = typeof k === "number" ? String(k) : k === "draw1" ? "+1" : k === "draw5" ? "+5" : "+2";
  return <span className="font-bold leading-none tracking-tight" style={{ fontSize: small ? "calc(var(--cw) * 0.16)" : "calc(var(--cw) * 0.36)" }}>{txt}</span>;
}

const COLOR_KEYS = [["red", "yellow", "green", "blue"], ["pink", "teal", "orange", "lime"]];
/** Artwork name for a face: "light-red-7", "dark-teal-draw5", "light-wild-wild2". */
export const flipKey = (face: Face, side: 0 | 1) => `${side ? "dark" : "light"}-${face.c === -1 ? "wild" : COLOR_KEYS[side][face.c]}-${face.k}`;
/** Every distinct face on both sides, for the artwork editor. */
export const FLIP_FACES: { key: string; face: Face; side: 0 | 1 }[] = ([0, 1] as const).flatMap((side) => {
  const seen = new Set<string>();
  return (side ? DARK : LIGHT).filter((f) => !seen.has(flipKey(f, side)) && !!seen.add(flipKey(f, side))).map((face) => ({ key: flipKey(face, side), face, side }));
});

/** One face of a card. Light faces are colour cards; dark faces are near-black with coloured ink. */
export function FlipCard({ face, side, onClick, lift, dim, selected, className = "", style }: {
  face: Face; side: 0 | 1; onClick?: () => void; lift?: boolean; dim?: boolean; selected?: boolean; className?: string; style?: React.CSSProperties;
}) {
  const art = useAsset("flip-cards", flipKey(face, side));
  if (art) {
    const Tag = onClick ? "button" : "div";
    return (
      <Tag {...(onClick ? { type: "button" as const, onClick } : {})} aria-label={label(face.k)}
        className={`relative w-[var(--cw)] aspect-[5/7] rounded-[10px] overflow-hidden shrink-0 select-none shadow-[0_2px_6px_rgb(0_0_0/0.35)] transition-transform duration-150
          ${lift ? "-translate-y-3 hover:-translate-y-4 cursor-pointer" : ""} ${selected ? "-translate-y-5 ring-2 ring-white" : ""} ${dim ? "brightness-[0.55]" : ""} ${className}`} style={style}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={art} alt="" draggable={false} className="absolute inset-0 w-full h-full object-cover" />
      </Tag>
    );
  }
  const wild = face.c === -1;
  const col = side === 0 ? LIGHT_COLORS : DARK_COLORS;
  const ink = wild ? "#fff" : side === 0 ? "#fff" : col[face.c];
  const Tag = onClick ? "button" : "div";
  return (
    <Tag {...(onClick ? { type: "button" as const, onClick } : {})}
      className={`relative w-[var(--cw)] aspect-[5/7] rounded-[10px] shrink-0 select-none border-2 shadow-[0_2px_6px_rgb(0_0_0/0.35)] transition-transform duration-150
        ${lift ? "-translate-y-3 hover:-translate-y-4 cursor-pointer" : ""} ${selected ? "-translate-y-5 ring-2 ring-white" : ""} ${dim ? "brightness-[0.55]" : ""} ${className}`}
      style={{ background: side === 0 ? (wild ? "#1f2328" : col[face.c]) : "#15171b", borderColor: side === 0 ? "#fff" : wild ? "#5b636d" : col[face.c], color: ink, ...style }}>
      <div className="absolute inset-[13%] rounded-full flex items-center justify-center"
        style={wild ? { background: `conic-gradient(${col[0]} 0 25%, ${col[1]} 0 50%, ${col[2]} 0 75%, ${col[3]} 0)` } : { background: side === 0 ? "rgb(255 255 255 / 0.2)" : `color-mix(in srgb, ${col[face.c]} 16%, transparent)` }}>
        <span className="drop-shadow-[0_1px_1px_rgb(0_0_0/0.35)]"><Mark k={face.k} /></span>
      </div>
      <span className="absolute top-[5%] left-[9%]"><Mark k={face.k} small /></span>
      <span className="absolute bottom-[5%] right-[9%] rotate-180"><Mark k={face.k} small /></span>
    </Tag>
  );
}

export function Board({ state: s, onMove, disabled, mySeats, names }: BoardProps<S, M>) {
  const [choosing, setChoosing] = useState<number | null>(null);
  const [revealed, setRevealed] = useState<number | null>(null);
  const [calling, setCalling] = useState(false);
  const shared = mySeats.length > 1;
  const viewer = shared ? s.turn : mySeats[0] ?? 0;
  const hidden = shared && revealed !== s.turn && s.winner === null;
  const myTurn = !disabled && s.turn === viewer && s.winner === null;
  const nameOf = (p: number) => names?.[p] ?? `Player ${p + 1}`;
  const other = (1 - s.side) as 0 | 1;
  const others = [...Array(s.players).keys()].map((i) => (viewer + 1 + i) % s.players).filter((p) => p !== viewer);
  const call = calling ? { last: true } : {};
  const play = (id: number) => { if (faceOf(s, id).c === -1) setChoosing(id); else { onMove({ play: id, ...call }); setCalling(false); } };
  const colors = s.side === 0 ? LIGHT_COLORS : DARK_COLORS;

  return (
    // Re-keyed on every flip so the whole table turns over.
    <div key={s.flips} className="flex flex-col items-center gap-5 w-[min(100cqw,800px)] [--cw:clamp(66px,min(21cqw,17cqh),156px)] anim-flip">
      <RoundTable seats={others.map((p) => (
          <div key={p} className="flex flex-col items-center gap-1.5">
            {/* Their cards from behind: you see the other side. */}
            <div className="flex [--cw:clamp(32px,5.4cqw,44px)]">
              {s.hands[p].slice(0, 12).map((id, j) => <FlipCard key={id} face={faceOf(s, id, other)} side={other} className={j ? "-ml-[calc(var(--cw)*0.7)]" : ""} />)}
            </div>
            <div className={`text-sm flex items-center gap-1.5 ${s.turn === p ? "text-fg" : "text-muted"}`}>
              {s.turn === p && <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />}
              <span className="flex flex-col items-center leading-tight text-xs sm:text-sm"><span>{nameOf(p)}</span><span className="text-faint">{s.hands[p].length} card{s.hands[p].length === 1 ? "" : "s"}</span></span>
            </div>
          </div>
        ))}>
        <div className="flex items-center gap-6 sm:gap-10 py-2">
        <button onClick={() => onMove({ draw: true })} disabled={!myTurn || s.drew !== null || hidden} title="Draw" className="relative w-[var(--cw)] aspect-[5/7] disabled:cursor-default group">
          {/* The deck's top card shows its other side. */}
          {s.pile.slice(-3).map((id, j, all) => (
            <div key={id} className="absolute inset-0" style={{ transform: `translate(${(all.length - 1 - j) * -3}px, ${(all.length - 1 - j) * -3}px)` }}>
              <FlipCard face={faceOf(s, id, other)} side={other} className={j === all.length - 1 ? "group-enabled:group-hover:-translate-y-1.5" : ""} />
            </div>
          ))}
          <span className="absolute -bottom-6 inset-x-0 text-center text-xs text-faint tabular-nums">{s.pile.length}</span>
        </button>
        <div className="relative w-[var(--cw)] aspect-[5/7]">
          {s.discard.slice(-4).map((id, j, all) => (
            <div key={id} className={`absolute inset-0 ${j === all.length - 1 ? "anim-discard" : ""}`}
              style={{ transform: `translate(${((id * 53) % 9) - 4}px, ${((id * 29) % 7) - 3}px) rotate(${((id * 37) % 17) - 8}deg)`, filter: j === all.length - 1 ? undefined : `brightness(${0.7 + 0.1 * j})` }}>
              <FlipCard face={faceOf(s, id)} side={s.side} />
            </div>
          ))}
        </div>
        <div className="flex flex-col items-center gap-2 text-xs text-muted">
          <span className="w-7 h-7 rounded-full border-2 border-white transition-colors" style={{ background: colors[s.color] }} title={COLOR_NAMES[s.side][s.color]} />
          <Icon name={s.dir === 1 ? "rotate_right" : "rotate_left"} size={20} />
          <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${s.side ? "bg-white/10 text-fg" : "bg-white text-black"}`}>{s.side ? "Dark" : "Light"}</span>
        </div>
      </div>
      </RoundTable>

      <div className="text-sm text-muted h-5">{s.log.replace(/Player (\d)/g, (_, n) => nameOf(Number(n) - 1))}</div>

      {hidden ? (
        <button onClick={() => setRevealed(s.turn)} className="btn-primary"><Icon name="visibility" size={18} />Show {nameOf(s.turn)}&apos;s hand</button>
      ) : (
        <div className="w-full flex flex-col items-center gap-3">
          <div className="flex justify-center max-w-full overflow-x-auto pt-6 pb-2 px-4">
            {[...s.hands[viewer]].sort((a, b) => faceOf(s, a).c - faceOf(s, b).c || String(faceOf(s, a).k).localeCompare(String(faceOf(s, b).k))).map((id, j) => {
              const ok = myTurn && playable(s, id);
              return <FlipCard key={id} face={faceOf(s, id)} side={s.side} lift={ok} dim={myTurn && !ok} selected={choosing === id}
                onClick={ok ? () => play(id) : undefined} className={`fade-up ${j ? "-ml-[calc(var(--cw)*0.42)]" : ""}`} />;
            })}
          </div>
          <div className="flex gap-2 min-h-9">
            {myTurn && s.vulnerable != null && s.vulnerable !== viewer && <button onClick={() => onMove({ catch: true })} className="btn-primary anim-land"><Icon name="front_hand" size={18} />Catch {nameOf(s.vulnerable)}: +2</button>}
            {myTurn && s.hands[viewer].length === 2 && s.hands[viewer].some((id) => playable(s, id)) && (
              <button onClick={() => setCalling(!calling)} className={`${calling ? "btn-primary" : "btn-secondary"} anim-land`} aria-pressed={calling}>
                <Icon name="campaign" size={18} />{calling ? "Calling last card" : "Last card!"}
              </button>
            )}
          </div>
          <div className="min-h-10 flex flex-wrap items-center justify-center gap-2 text-sm text-muted">
            {choosing !== null ? (
              <>
                <span>Pick a colour</span>
                {colors.map((c, i) => (
                  <button key={i} onClick={() => { onMove({ play: choosing, color: i, ...call }); setChoosing(null); setCalling(false); }} aria-label={COLOR_NAMES[s.side][i]}
                    className="w-10 h-10 rounded-lg border-2 border-white/80 hover:scale-110 transition-transform" style={{ background: c }} />
                ))}
                <button onClick={() => setChoosing(null)} className="ml-1 hover:text-fg">Cancel</button>
              </>
            ) : myTurn && s.drew !== null ? (
              <><span>You drew a playable card.</span><button onClick={() => onMove({ pass: true })} className="btn-secondary">Keep it and pass</button></>
            ) : myTurn ? (s.hands[viewer].some((id) => playable(s, id)) ? "Play a matching card" : <button onClick={() => onMove({ draw: true })} className="btn-primary">Draw a card</button>) : ""}
          </div>
        </div>
      )}
    </div>
  );
}
