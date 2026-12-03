"use client";
import { useState } from "react";
import type { BoardProps, Outcome, TurnGame } from "@/lib/types";
import { shuffle } from "@/lib/rng";
import { Icon } from "@/components/Icon";

// Dominoes, the draw game: match an open end of the line. Can't play? Draw from the boneyard; if it's empty, pass.
// First to empty their hand wins; if everyone is stuck, the lowest pip count wins.
export const TILES: [number, number][] = [];
for (let a = 0; a <= 6; a++) for (let b = a; b <= 6; b++) TILES.push([a, b]);

type Placed = { id: number; l: number; r: number };
type S = { players: number; rng: number; hands: number[][]; bone: number[]; line: Placed[]; turn: number; passes: number; winner: number | null; draw: boolean; log: string };
type M = { play: number; side: "L" | "R" } | { draw: true } | { pass: true };

const ends = (s: S) => (s.line.length ? [s.line[0].l, s.line[s.line.length - 1].r] : null);
export function fits(s: S, id: number): ("L" | "R")[] {
  const e = ends(s), [a, b] = TILES[id];
  if (!e) return ["R"];
  const out: ("L" | "R")[] = [];
  if (a === e[0] || b === e[0]) out.push("L");
  if (a === e[1] || b === e[1]) out.push("R");
  return out;
}
const pips = (h: number[]) => h.reduce((t, id) => t + TILES[id][0] + TILES[id][1], 0);
const canPlay = (s: S) => s.hands[s.turn].some((id) => fits(s, id).length);

export const game: TurnGame<S, M> = {
  id: "dominoes",
  minPlayers: 2,
  maxPlayers: 4,
  init(players, seed) {
    const [deck, rng] = shuffle(TILES.map((_, i) => i), seed | 0);
    const per = players === 2 ? 7 : 5;
    return { players, rng, hands: Array.from({ length: players }, (_, p) => deck.slice(p * per, p * per + per)), bone: deck.slice(players * per), line: [], turn: 0, passes: 0, winner: null, draw: false, log: "" };
  },
  current: (s) => s.turn,
  apply(s, m) {
    if (s.winner !== null || s.draw) return s;
    const me = s.turn, next = (me + 1) % s.players;
    if ("draw" in m) {
      if (canPlay(s) || !s.bone.length) return s;
      const hands = s.hands.map((h, p) => (p === me ? [...h, s.bone[0]] : h));
      return { ...s, hands, bone: s.bone.slice(1), log: `Player ${me + 1} drew a tile` };
    }
    if ("pass" in m) {
      if (canPlay(s) || s.bone.length) return s;
      const passes = s.passes + 1;
      if (passes >= s.players) {
        // Blocked: lowest pip count wins.
        const counts = s.hands.map(pips), low = Math.min(...counts);
        const tied = counts.filter((c) => c === low).length > 1;
        return { ...s, passes, winner: tied ? null : counts.indexOf(low), draw: tied, log: "Blocked: lowest pips wins" };
      }
      return { ...s, passes, turn: next, log: `Player ${me + 1} passed` };
    }
    if (!s.hands[me].includes(m.play) || !fits(s, m.play).includes(m.side)) return s;
    const [a, b] = TILES[m.play], e = ends(s);
    let piece: Placed;
    if (!e) piece = { id: m.play, l: a, r: b };
    else if (m.side === "L") piece = b === e[0] ? { id: m.play, l: a, r: b } : { id: m.play, l: b, r: a };
    else piece = a === e[1] ? { id: m.play, l: a, r: b } : { id: m.play, l: b, r: a };
    const line = m.side === "L" ? [piece, ...s.line] : [...s.line, piece];
    const hands = s.hands.map((h, p) => (p === me ? h.filter((id) => id !== m.play) : h));
    const done = !hands[me].length;
    return { ...s, line, hands, passes: 0, turn: done ? me : next, winner: done ? me : null, log: `Player ${me + 1} played ${a}|${b}` };
  },
  outcome: (s): Outcome => (s.draw ? { winner: null, draw: true } : s.winner !== null ? { winner: s.winner } : null),
  ai(s) {
    const options = s.hands[s.turn].flatMap((id) => fits(s, id).map((side) => ({ id, side })));
    if (!options.length) return s.bone.length ? { draw: true } : { pass: true };
    // Dump heavy tiles and doubles first.
    const best = options.reduce((x, y) => { const v = (o: { id: number }) => TILES[o.id][0] + TILES[o.id][1] + (TILES[o.id][0] === TILES[o.id][1] ? 4 : 0); return v(y) > v(x) ? y : x; });
    return { play: best.id, side: best.side };
  },
  aiDelay: () => 800,
};

const DOT: Record<number, [number, number][]> = {
  0: [], 1: [[50, 50]], 2: [[28, 28], [72, 72]], 3: [[28, 28], [50, 50], [72, 72]], 4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]], 6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]],
};
function Half({ n }: { n: number }) {
  return <svg viewBox="0 0 100 100" className="w-full h-full">{DOT[n].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="9" fill="#1f2328" />)}</svg>;
}

/** A domino tile. `vertical` stacks the halves (doubles sit across the line). */
export function Tile({ a, b, vertical, onClick, lift, dim, className = "" }: { a: number; b: number; vertical?: boolean; onClick?: () => void; lift?: boolean; dim?: boolean; className?: string }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag {...(onClick ? { type: "button" as const, onClick } : {})}
      className={`shrink-0 flex ${vertical ? "flex-col w-[var(--dw)] h-[calc(var(--dw)*2)]" : "w-[calc(var(--dw)*2)] h-[var(--dw)]"} rounded-[6px] bg-[#ece8df] border border-[#c9c2b3] shadow-[0_2px_4px_rgb(0_0_0/0.4)] transition-transform duration-150
        ${lift ? "-translate-y-2 hover:-translate-y-3 cursor-pointer ring-2 ring-white/70" : ""} ${dim ? "brightness-[0.55]" : ""} ${className}`}>
      <div className="flex-1 p-[6%]"><Half n={a} /></div>
      <div className={vertical ? "h-px mx-[12%] bg-[#b6ad9c]" : "w-px my-[12%] bg-[#b6ad9c]"} />
      <div className="flex-1 p-[6%]"><Half n={b} /></div>
    </Tag>
  );
}

export function Board({ state: s, onMove, disabled, mySeats, names }: BoardProps<S, M>) {
  const [sel, setSel] = useState<number | null>(null);
  const [revealed, setRevealed] = useState<number | null>(null);
  const shared = mySeats.length > 1;
  const viewer = shared ? s.turn : mySeats[0] ?? 0;
  const hidden = shared && revealed !== s.turn && s.winner === null && !s.draw;
  const myTurn = !disabled && s.turn === viewer;
  const nameOf = (p: number) => names?.[p] ?? `Player ${p + 1}`;
  const playable = myTurn ? s.hands[viewer].filter((id) => fits(s, id).length) : [];
  const choose = (id: number) => {
    const sides = fits(s, id);
    if (sides.length === 1 || (s.line.length && ends(s)![0] === ends(s)![1])) { onMove({ play: id, side: sides[0] }); setSel(null); }
    else setSel(id);
  };

  return (
    <div className="flex flex-col items-center gap-5 w-[min(100cqw,820px)] [--dw:clamp(30px,6.2cqw,54px)]">
      <div className="flex flex-wrap justify-center gap-x-8 gap-y-2 text-sm">
        {[...Array(s.players).keys()].filter((p) => p !== viewer).map((p) => (
          <span key={p} className={`flex items-center gap-2 ${s.turn === p ? "text-fg" : "text-muted"}`}>
            {s.turn === p && <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />}{nameOf(p)} · {s.hands[p].length} tiles
          </span>
        ))}
        <span className="text-faint">Boneyard {s.bone.length}</span>
      </div>

      {/* The line of play wraps across rows; doubles stand across it. */}
      <div className="min-h-32 w-full rounded-xl bg-[#1f4a35] border border-line-strong p-4 flex flex-wrap items-center justify-center gap-1 content-center">
        {!s.line.length && <span className="text-sm text-white/60">Play any tile to start</span>}
        {sel !== null && <button onClick={() => { onMove({ play: sel, side: "L" }); setSel(null); }} className="h-9 px-3 rounded-md bg-white/15 text-sm text-white hover:bg-white/25 flex items-center gap-1"><Icon name="west" size={16} />Here</button>}
        {s.line.map((t, i) => (
          <Tile key={t.id} a={t.l} b={t.r} vertical={t.l === t.r} className={i === 0 || i === s.line.length - 1 ? "fade-up" : ""} />
        ))}
        {sel !== null && <button onClick={() => { onMove({ play: sel, side: "R" }); setSel(null); }} className="h-9 px-3 rounded-md bg-white/15 text-sm text-white hover:bg-white/25 flex items-center gap-1">Here<Icon name="east" size={16} /></button>}
      </div>
      <div className="text-sm text-muted h-5">{s.log.replace(/Player (\d)/g, (_, n) => nameOf(Number(n) - 1))}</div>

      {hidden ? (
        <button onClick={() => setRevealed(s.turn)} className="btn-primary"><Icon name="visibility" size={18} />Show {nameOf(s.turn)}&apos;s tiles</button>
      ) : (
        <div className="flex flex-col items-center gap-3">
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            {s.hands[viewer].map((id) => {
              const ok = playable.includes(id);
              return <Tile key={id} a={TILES[id][0]} b={TILES[id][1]} vertical lift={ok} dim={myTurn && !ok} onClick={ok ? () => choose(id) : undefined} className={sel === id ? "ring-amber-400" : ""} />;
            })}
          </div>
          <div className="h-9">
            {myTurn && !playable.length && (s.bone.length
              ? <button onClick={() => onMove({ draw: true })} className="btn-primary">Draw a tile</button>
              : <button onClick={() => onMove({ pass: true })} className="btn-secondary">Pass</button>)}
            {sel !== null && <span className="text-sm text-muted">Pick which end</span>}
          </div>
        </div>
      )}
    </div>
  );
}
