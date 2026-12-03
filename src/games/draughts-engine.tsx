"use client";
import { useLayoutEffect, useRef, useState } from "react";
import type { BoardProps, Outcome, TurnGame } from "@/lib/types";

// Piece encoding: 0 empty, 1 = seat0 man, 2 = seat0 king, 3 = seat1 man, 4 = seat1 king.
type S = { n: number; b: number[]; turn: number; quiet: number; last?: number[]; taken?: { sq: number; p: number; hop: number }[] };
type M = number[]; // path of squares; first = origin

type Rules = { id: string; n: number; rows: number; flying: boolean; menCaptureBack: boolean; maxCapture: boolean };

const owner = (p: number) => (p === 0 ? -1 : p <= 2 ? 0 : 1);
const isKing = (p: number) => p === 2 || p === 4;

export function makeDraughts(r: Rules) {
  const N = r.n;
  const dirsFor = (p: number, capture: boolean) => {
    const all = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
    if (isKing(p) || (capture && r.menCaptureBack)) return all;
    const fwd = owner(p) === 0 ? -1 : 1; // seat0 moves up
    return all.filter(([dy]) => dy === fwd);
  };
  const inb = (x: number, y: number) => x >= 0 && y >= 0 && x < N && y < N;

  function captures(b: number[], from: number, p: number, taken: number[]): M[] {
    const x = from % N, y = Math.floor(from / N);
    const res: M[] = [];
    for (const [dy, dx] of dirsFor(p, true)) {
      let cx = x + dx, cy = y + dy;
      if (r.flying && isKing(p)) while (inb(cx, cy) && b[cy * N + cx] === 0) { cx += dx; cy += dy; }
      if (!inb(cx, cy)) continue;
      const mid = cy * N + cx;
      if (owner(b[mid]) !== 1 - owner(p) || taken.includes(mid)) continue;
      let lx = cx + dx, ly = cy + dy;
      while (inb(lx, ly) && b[ly * N + lx] === 0) {
        const land = ly * N + lx;
        const nb = b.slice();
        nb[from] = 0; nb[land] = p;
        const further = captures(nb, land, p, [...taken, mid]);
        if (further.length) for (const f of further) res.push([from, ...f]);
        else res.push([from, land]);
        if (!(r.flying && isKing(p))) break;
        lx += dx; ly += dy;
      }
    }
    return res;
  }

  function legal(s: S): M[] {
    let caps: M[] = [];
    const simple: M[] = [];
    s.b.forEach((p, i) => {
      if (owner(p) !== s.turn) return;
      caps = caps.concat(captures(s.b, i, p, []));
      const x = i % N, y = Math.floor(i / N);
      for (const [dy, dx] of dirsFor(p, false)) {
        let cx = x + dx, cy = y + dy;
        while (inb(cx, cy) && s.b[cy * N + cx] === 0) {
          simple.push([i, cy * N + cx]);
          if (!(r.flying && isKing(p))) break;
          cx += dx; cy += dy;
        }
      }
    });
    if (caps.length) {
      if (!r.maxCapture) return caps;
      const max = Math.max(...caps.map((c) => c.length));
      return caps.filter((c) => c.length === max);
    }
    return simple;
  }

  function apply(s: S, m: M): S {
    const b = s.b.slice();
    const p = b[m[0]];
    let captured = false;
    const taken: { sq: number; p: number; hop: number }[] = [];
    for (let k = 0; k < m.length - 1; k++) {
      const a = m[k], c = m[k + 1];
      const ax = a % N, ay = Math.floor(a / N), cx = c % N, cy = Math.floor(c / N);
      const dx = Math.sign(cx - ax), dy = Math.sign(cy - ay);
      for (let x = ax + dx, y = ay + dy; x !== cx; x += dx, y += dy)
        if (b[y * N + x]) { taken.push({ sq: y * N + x, p: b[y * N + x], hop: k }); b[y * N + x] = 0; captured = true; }
    }
    b[m[0]] = 0;
    const end = m[m.length - 1], ey = Math.floor(end / N);
    let np = p;
    if (p === 1 && ey === 0) np = 2;
    if (p === 3 && ey === N - 1) np = 4;
    b[end] = np;
    return { n: N, b, turn: 1 - s.turn, quiet: captured || !isKing(p) ? 0 : s.quiet + 1, last: m, taken };
  }

  function outcome(s: S): Outcome {
    if (legal(s).length === 0) return { winner: 1 - s.turn };
    if (s.quiet >= 50) return { winner: null, draw: true };
    return null;
  }

  const evaluate = (s: S, me: number) =>
    s.b.reduce((t, p) => t + (p === 0 ? 0 : (owner(p) === me ? 1 : -1) * (isKing(p) ? 3 : 1)), 0);

  function search(s: S, d: number, a: number, bt: number, me: number): number {
    const moves = legal(s);
    if (!moves.length) return s.turn === me ? -1000 - d : 1000 + d;
    if (d === 0) return evaluate(s, me);
    const max = s.turn === me;
    let best = max ? -Infinity : Infinity;
    for (const m of moves) {
      const v = search(apply(s, m), d - 1, a, bt, me);
      if (max) { best = Math.max(best, v); a = Math.max(a, v); } else { best = Math.min(best, v); bt = Math.min(bt, v); }
      if (bt <= a) break;
    }
    return best;
  }

  const game: TurnGame<S, M> = {
    id: r.id,
    minPlayers: 2,
    maxPlayers: 2,
    init() {
      const b = Array(N * N).fill(0);
      for (let y = 0; y < N; y++)
        for (let x = 0; x < N; x++)
          if ((x + y) % 2 === 1) {
            if (y < r.rows) b[y * N + x] = 3;
            if (y >= N - r.rows) b[y * N + x] = 1;
          }
      return { n: N, b, turn: 0, quiet: 0 };
    },
    current: (s) => s.turn,
    apply,
    outcome,
    ai(s) {
      const moves = legal(s);
      let best = moves[0], bv = -Infinity;
      const depth = N > 8 ? 3 : 5;
      for (const m of moves) {
        const v = search(apply(s, m), depth, -Infinity, Infinity, s.turn) + Math.random() * 0.5;
        if (v > bv) [best, bv] = [m, v];
      }
      return best;
    },
  };

  function Board({ state, onMove, disabled, mySeats }: BoardProps<S, M>) {
    const [path, setPath] = useState<number[]>([]);
    const moves = disabled ? [] : legal(state);
    const candidates = moves.filter((m) => path.every((sq, i) => m[i] === sq));
    const flip = mySeats.length === 1 && mySeats[0] === 1;
    const click = (i: number) => {
      if (disabled) return;
      if (owner(state.b[i]) === state.turn && moves.some((m) => m[0] === i)) return setPath([i]);
      const next = [...path, i];
      const ok = moves.filter((m) => next.every((sq, k) => m[k] === sq));
      if (!ok.length) return;
      const done = ok.find((m) => m.length === next.length);
      if (done && ok.length === 1) { setPath([]); onMove(done); } else setPath(next);
    };
    const targets = new Set(candidates.map((m) => (path.length ? m[path.length] : m[0])));
    const cells = [...Array(N * N).keys()];
    // Move animation: the moved piece travels hop by hop along its path (Web Animations API),
    // and each captured piece pops out as it is jumped.
    const HOP_MS = 170;
    const moving = useRef<HTMLSpanElement>(null);
    const lastKey = state.last?.join("-") ?? "";
    useLayoutEffect(() => {
      const l = state.last, el = moving.current;
      if (!l || !el) return;
      const f = flip ? -1 : 1, end = l[l.length - 1];
      const offset = (sq: number) => `translate(${((sq % N) - (end % N)) * f * 100}%, ${(Math.floor(sq / N) - Math.floor(end / N)) * f * 100}%)`;
      el.animate(l.map((sq, k) => ({ transform: offset(sq), offset: k / (l.length - 1) })), { duration: HOP_MS * (l.length - 1), easing: "cubic-bezier(.3,.7,.3,1)" });
    }, [lastKey]); // eslint-disable-line react-hooks/exhaustive-deps
    const ghosts = new Map((state.taken ?? []).map((t) => [t.sq, t]));

    const pieceClass = (p: number) => `w-[78%] aspect-square rounded-full border-[3px] flex items-center justify-center text-sm font-bold shadow-md ${
      owner(p) === 0 ? "bg-[#f4f4f5] border-[#d4d4d8] text-[#3b82f6]" : "bg-[#18181b] border-[#3f3f46] text-amber-400"}`;

    return (
      <div className="grid rounded-lg overflow-hidden border border-line-strong w-[min(100cqw,calc(100cqh-64px),640px)] aspect-square" style={{ gridTemplateColumns: `repeat(${N}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${N}, minmax(0, 1fr))` }}>
        {(flip ? cells.reverse() : cells).map((i) => {
          const dark = ((i % N) + Math.floor(i / N)) % 2 === 1;
          const p = state.b[i];
          return (
            <button key={i} onClick={() => click(i)} className={`relative flex items-center justify-center ${dark ? "bg-[#3d4650]" : "bg-[#dfe3e6]"}`}>
              {p !== 0 && (
                <span ref={state.last && state.last[state.last.length - 1] === i ? moving : undefined} key={lastKey}
                  className={`absolute inset-0 flex items-center justify-center ${state.last && state.last[state.last.length - 1] === i ? "z-10" : ""}`}>
                  <span className={`${pieceClass(p)} ${path[path.length - 1] === i ? "ring-2 ring-[#3b82f6] ring-offset-2 ring-offset-[#3d4650]" : ""}`}>{isKing(p) ? "♛" : ""}</span>
                </span>
              )}
              {p === 0 && ghosts.has(i) && (
                <span key={`g${lastKey}`} className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <span className={`${pieceClass(ghosts.get(i)!.p)} anim-pop-out`} style={{ animationDelay: `${(ghosts.get(i)!.hop + 0.5) * HOP_MS}ms` }}>{isKing(ghosts.get(i)!.p) ? "♛" : ""}</span>
                </span>
              )}
              {targets.has(i) && <span className="absolute w-1/3 h-1/3 rounded-full bg-[#3b82f6]/70 pointer-events-none" />}
            </button>
          );
        })}
      </div>
    );
  }
  return { game, Board };
}
