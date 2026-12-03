"use client";
import { useState } from "react";
import type { BoardProps, Outcome, TurnGame } from "@/lib/types";
import { Icon } from "@/components/Icon";
import { play } from "@/lib/sound";

// Sea Battle: hide a fleet on a 10×10 grid, then take turns firing. Sink every ship to win.
const N = 10;
export const FLEET = [5, 4, 3, 3, 2];
type S = { fleets: (number[][] | null)[]; shots: number[][]; turn: number; last: number | null };
type M = { fleet: number[][] } | { shot: number };

/** Random legal layout: ships in straight lines, not touching each other. */
export function randomFleet(): number[][] {
  for (;;) {
    const taken = new Set<number>(), ships: number[][] = [];
    let ok = true;
    for (const len of FLEET) {
      let placed = false;
      for (let tries = 0; tries < 200 && !placed; tries++) {
        const horiz = Math.random() < 0.5;
        const r = Math.floor(Math.random() * (horiz ? N : N - len + 1)), c = Math.floor(Math.random() * (horiz ? N - len + 1 : N));
        const cells = [...Array(len).keys()].map((k) => (horiz ? r * N + c + k : (r + k) * N + c));
        if (cells.some((i) => taken.has(i))) continue;
        ships.push(cells);
        // Reserve the ship and its surrounding ring so ships never touch.
        for (const i of cells) for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
          const rr = Math.floor(i / N) + dr, cc = (i % N) + dc;
          if (rr >= 0 && cc >= 0 && rr < N && cc < N) taken.add(rr * N + cc);
        }
        placed = true;
      }
      if (!placed) { ok = false; break; }
    }
    if (ok) return ships;
  }
}

function validFleet(f: unknown): f is number[][] {
  if (!Array.isArray(f) || f.length !== FLEET.length) return false;
  const all = f.flat();
  return f.every((ship, k) => Array.isArray(ship) && ship.length === FLEET[k] && ship.every((i) => Number.isInteger(i) && i >= 0 && i < N * N))
    && new Set(all).size === all.length;
}

const sunk = (ship: number[], shots: number[]) => ship.every((i) => shots.includes(i));
const allSunk = (fleet: number[][] | null, shots: number[]) => !!fleet && fleet.every((sh) => sunk(sh, shots));

export const game: TurnGame<S, M> = {
  id: "sea-battle",
  minPlayers: 2,
  maxPlayers: 2,
  init: () => ({ fleets: [null, null], shots: [[], []], turn: 0, last: null }),
  // Placement first (player 1, then player 2), then shots.
  current: (s) => (s.fleets[0] === null ? 0 : s.fleets[1] === null ? 1 : s.turn),
  apply(s, m) {
    const who = game.current(s);
    if ("fleet" in m) {
      if (s.fleets[who] !== null || !validFleet(m.fleet)) return s;
      return { ...s, fleets: s.fleets.map((f, p) => (p === who ? m.fleet : f)) };
    }
    if (s.fleets.includes(null) || game.outcome(s) || s.shots[who].includes(m.shot) || m.shot < 0 || m.shot >= N * N) return s;
    const shots = s.shots.map((x, p) => (p === who ? [...x, m.shot] : x));
    return { ...s, shots, turn: 1 - who, last: m.shot };
  },
  outcome: (s): Outcome => (allSunk(s.fleets[1], s.shots[0]) ? { winner: 0 } : allSunk(s.fleets[0], s.shots[1]) ? { winner: 1 } : null),
  ai(s) {
    const me = game.current(s);
    if (s.fleets[me] === null) return { fleet: randomFleet() };
    const mine = s.shots[me], enemy = s.fleets[1 - me]!;
    const isHit = (i: number) => enemy.some((sh) => sh.includes(i));
    // Target mode: hits on ships not yet sunk; extend along the line if two hits line up.
    const open = mine.filter((i) => isHit(i) && !enemy.some((sh) => sh.includes(i) && sunk(sh, mine)));
    const free = (i: number) => i >= 0 && i < N * N && !mine.includes(i);
    const nb = (i: number) => [i - N, i + N, i % N ? i - 1 : -1, i % N < N - 1 ? i + 1 : -1].filter(free);
    if (open.length) {
      for (const a of open) for (const b of open) {
        if (a === b) continue;
        const d = b - a;
        if ((Math.abs(d) === 1 && Math.floor(a / N) === Math.floor(b / N)) || Math.abs(d) === N) {
          for (const t of [b + d, a - d]) if (free(t) && (Math.abs(d) === N || Math.floor(t / N) === Math.floor(a / N))) return { shot: t };
        }
      }
      const around = open.flatMap(nb);
      if (around.length) return { shot: around[Math.floor(Math.random() * around.length)] };
    }
    // Hunt mode: checkerboard parity finds every ship of length 2+.
    const cands = [...Array(N * N).keys()].filter((i) => free(i) && (Math.floor(i / N) + (i % N)) % 2 === 0);
    const pool = cands.length ? cands : [...Array(N * N).keys()].filter(free);
    return { shot: pool[Math.floor(Math.random() * pool.length)] };
  },
  aiDelay: (s) => (s.fleets.includes(null) ? 300 : 750),
};

function Grid({ fleet, shots, showShips, onShot, label, active, last }: { fleet: number[][] | null; shots: number[]; showShips: boolean; onShot?: (i: number) => void; label: string; active?: boolean; last?: number | null }) {
  const shipAt = (i: number) => fleet?.find((sh) => sh.includes(i));
  return (
    <div className="flex flex-col gap-2 items-center">
      <div className={`text-sm ${active ? "text-fg" : "text-muted"}`}>{label}</div>
      <div className={`grid grid-cols-10 grid-rows-10 gap-[2px] p-[2px] rounded-lg bg-[#16324a] w-[min(44cqw,calc(100cqh-170px),400px)] max-sm:w-[min(88cqw,360px)] aspect-square transition-shadow ${active ? "ring-2 ring-blue-500/60" : ""}`}>
        {[...Array(N * N).keys()].map((i) => {
          const ship = shipAt(i), hit = shots.includes(i);
          const isSunk = ship && sunk(ship, shots);
          const visible = showShips || isSunk;
          return (
            <button key={i} disabled={!onShot || hit} onClick={() => onShot?.(i)}
              className={`relative rounded-[3px] flex items-center justify-center transition-colors ${visible && ship ? (isSunk ? "bg-[#7d4a48]" : "bg-[#7d8b99]") : "bg-[#1f4466]"} ${onShot && !hit ? "hover:bg-[#2c5a84] cursor-crosshair" : ""}`}>
              {hit && (ship
                ? <span key="h" className={`w-[55%] h-[55%] rounded-full bg-[#dc5350] ${i === last ? "anim-land" : ""}`} />
                : <span key="m" className={`w-[26%] h-[26%] rounded-full bg-white/45 ${i === last ? "anim-land" : ""}`} />)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function Board({ state: s, onMove, disabled, mySeats, names }: BoardProps<S, M>) {
  const [draft, setDraft] = useState<number[][]>(() => randomFleet());
  const [revealed, setRevealed] = useState<number | null>(null);
  const placing = game.current(s);
  const shared = mySeats.length > 1;
  const nameOf = (p: number) => names?.[p] ?? `Player ${p + 1}`;
  const over = !!game.outcome(s);

  // Placement: each player arranges their fleet privately.
  if (s.fleets.includes(null)) {
    const mine = mySeats.includes(placing) && !disabled;
    if (!mine) return <p className="text-muted py-20">Waiting for {nameOf(placing)} to place their fleet…</p>;
    if (shared && revealed !== placing) return <button onClick={() => setRevealed(placing)} className="btn-primary my-20"><Icon name="visibility" size={18} />{nameOf(placing)}: place your fleet</button>;
    return (
      <div className="flex flex-col items-center gap-4">
        <p className="text-sm text-muted">{nameOf(placing)}, this is your fleet. Shuffle until you like it.</p>
        <Grid fleet={draft} shots={[]} showShips label="Your waters" />
        <div className="flex gap-2">
          <button onClick={() => setDraft(randomFleet())} className="btn-secondary"><Icon name="shuffle" size={18} />Shuffle</button>
          <button onClick={() => { onMove({ fleet: draft }); setDraft(randomFleet()); setRevealed(null); play("select", 0.5); }} className="btn-primary"><Icon name="check" size={18} />Ready</button>
        </div>
      </div>
    );
  }

  // Battle: your waters (with their shots) and theirs (with yours). On one device, show whoever's turn it is.
  const me = shared ? s.turn : mySeats[0] ?? 0, them = 1 - me;
  const myTurn = !disabled && s.turn === me && !over;
  if (shared && !over && revealed !== s.turn) return <button onClick={() => setRevealed(s.turn)} className="btn-primary my-20"><Icon name="visibility" size={18} />{nameOf(s.turn)}&apos;s turn: show boards</button>;
  return (
    <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
      <Grid fleet={s.fleets[them]} shots={s.shots[me]} showShips={over} label={myTurn ? "Fire at their waters" : `${nameOf(them)}'s waters`} active={myTurn}
        onShot={myTurn ? (i) => onMove({ shot: i }) : undefined} last={s.turn === them ? s.last : null} />
      <Grid fleet={s.fleets[me]} shots={s.shots[them]} showShips label={shared ? `${nameOf(me)}'s waters` : "Your waters"} last={s.turn === me ? s.last : null} />
    </div>
  );
}
