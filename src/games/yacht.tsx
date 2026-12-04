"use client";
import { useState } from "react";
import { Icon } from "@/components/Icon";
import type { BoardProps, Outcome, TurnGame } from "@/lib/types";
import { play } from "@/lib/sound";
import { SEAT_COLORS } from "@/lib/palette";
import { Die } from "./ludo";

// Yacht: roll five dice up to three times a turn, keeping any you like, then score one category.
// 13 rounds; 35 bonus points for 63+ in the upper section. Most points wins.
export const CATS = [
  { id: "ones", name: "Ones", upper: 1 }, { id: "twos", name: "Twos", upper: 2 }, { id: "threes", name: "Threes", upper: 3 },
  { id: "fours", name: "Fours", upper: 4 }, { id: "fives", name: "Fives", upper: 5 }, { id: "sixes", name: "Sixes", upper: 6 },
  { id: "three", name: "Three of a kind" }, { id: "four", name: "Four of a kind" }, { id: "full", name: "Full house" },
  { id: "small", name: "Small straight" }, { id: "large", name: "Large straight" }, { id: "yacht", name: "Yacht" }, { id: "chance", name: "Chance" },
] as const;
type Cat = (typeof CATS)[number]["id"];

type S = { players: number; dice: number[]; rolls: number; scores: Partial<Record<Cat, number>>[]; turn: number; round: number };
type M = { roll: number[] } | { score: Cat };

export function scoreFor(cat: Cat, d: number[]): number {
  const counts = [0, 0, 0, 0, 0, 0, 0];
  d.forEach((v) => counts[v]++);
  const sum = d.reduce((a, b) => a + b, 0);
  const has = (n: number) => counts.some((c) => c >= n);
  const run = (len: number) => [1, 2, 3, 4, 5, 6].some((start) => [...Array(len).keys()].every((k) => counts[start + k] > 0));
  const upper = CATS.find((c) => c.id === cat && "upper" in c) as { upper: number } | undefined;
  if (upper) return counts[upper.upper] * upper.upper;
  switch (cat) {
    case "three": return has(3) ? sum : 0;
    case "four": return has(4) ? sum : 0;
    case "full": return counts.includes(3) && counts.includes(2) ? 25 : 0;
    case "small": return run(4) ? 30 : 0;
    case "large": return run(5) ? 40 : 0;
    case "yacht": return has(5) ? 50 : 0;
    default: return sum;
  }
}
const upperSum = (sc: S["scores"][number]) => CATS.filter((c) => "upper" in c).reduce((t, c) => t + (sc[c.id] ?? 0), 0);
export const total = (sc: S["scores"][number]) => Object.values(sc).reduce((a, b) => a + (b ?? 0), 0) + (upperSum(sc) >= 63 ? 35 : 0);

function outcome(s: S): Outcome {
  if (s.round < 13) return null;
  const t = s.scores.map(total), best = Math.max(...t);
  return t.filter((x) => x === best).length > 1 ? { winner: null, draw: true } : { winner: t.indexOf(best) };
}

const rand = () => 1 + Math.floor(Math.random() * 6);

/** Which dice the computer keeps: the biggest matching set, or a straight draw. */
function keepFor(d: number[], open: Cat[]): boolean[] {
  const counts = [0, 0, 0, 0, 0, 0, 0];
  d.forEach((v) => counts[v]++);
  const uniq = [...new Set(d)].sort();
  const straightOpen = open.includes("large") || open.includes("small");
  for (const seq of [[1, 2, 3, 4, 5], [2, 3, 4, 5, 6], [1, 2, 3, 4], [2, 3, 4, 5], [3, 4, 5, 6]]) {
    if (straightOpen && seq.filter((v) => uniq.includes(v)).length >= seq.length - (seq.length === 5 ? 1 : 0) && uniq.length >= 4) {
      const used = new Set<number>();
      return d.map((v) => (seq.includes(v) && !used.has(v) ? (used.add(v), true) : false));
    }
  }
  let bestV = 6;
  for (let v = 6; v >= 1; v--) if (counts[v] > counts[bestV]) bestV = v;
  return d.map((v) => v === bestV);
}

/** Pick the category with the best score, discounting categories that could be worth more later. */
function bestCat(d: number[], open: Cat[]): Cat {
  const potential: Record<string, number> = { yacht: 12, large: 14, small: 10, full: 8, four: 6, three: 4, chance: 6 };
  return open.reduce((a, b) => {
    const val = (c: Cat) => {
      const sc = scoreFor(c, d), up = CATS.find((x) => x.id === c && "upper" in x) as { upper: number } | undefined;
      // Upper boxes: being at or above three-of-a-value keeps the bonus on track.
      const bonus = up ? (sc >= up.upper * 3 ? 8 : -up.upper * 1.2) : 0;
      return sc + bonus - (sc === 0 ? potential[c] ?? up?.upper ?? 0 : 0) - (c === "chance" && sc < 22 ? 8 : 0);
    };
    return val(b) > val(a) ? b : a;
  });
}

export const game: TurnGame<S, M> = {
  id: "yacht",
  minPlayers: 2,
  maxPlayers: 6,
  init: (players) => ({ players, dice: [1, 2, 3, 4, 5], rolls: 0, scores: Array.from({ length: players }, () => ({})), turn: 0, round: 0 }),
  current: (s) => s.turn,
  apply(s, m) {
    if (s.round >= 13) return s;
    if ("roll" in m) {
      if (s.rolls >= 3 || m.roll.length !== 5 || m.roll.some((v) => !(v >= 1 && v <= 6))) return s;
      return { ...s, dice: m.roll.map(Math.floor), rolls: s.rolls + 1 };
    }
    if (s.rolls === 0 || s.scores[s.turn][m.score] !== undefined) return s;
    const scores = s.scores.map((sc, i) => (i === s.turn ? { ...sc, [m.score]: scoreFor(m.score, s.dice) } : sc));
    const turn = (s.turn + 1) % s.players;
    return { ...s, scores, turn, rolls: 0, round: turn === 0 ? s.round + 1 : s.round };
  },
  outcome,
  ai(s) {
    const open = CATS.map((c) => c.id).filter((c) => s.scores[s.turn][c] === undefined);
    if (s.rolls === 0) return { roll: [rand(), rand(), rand(), rand(), rand()] };
    const best = bestCat(s.dice, open);
    const good = scoreFor(best, s.dice) >= ({ yacht: 50, large: 40, small: 30, full: 25 } as Record<string, number>)[best];
    if (s.rolls < 3 && !good) {
      const keep = keepFor(s.dice, open);
      return { roll: s.dice.map((v, i) => (keep[i] ? v : rand())) };
    }
    return { score: best };
  },
  aiDelay: () => 900,
};

export function Board({ state, onMove, disabled, names, players }: BoardProps<S, M>) {
  const [held, setHeld] = useState<boolean[]>([false, false, false, false, false]);
  const [rolling, setRolling] = useState(false);
  const [heldFor, setHeldFor] = useState(state);
  // Holds reset whenever the turn changes hands.
  if (heldFor.turn !== state.turn || heldFor.rolls > state.rolls) { setHeldFor(state); setHeld([false, false, false, false, false]); }
  const canRoll = !disabled && state.rolls < 3 && !rolling;
  const roll = () => {
    setRolling(true);
    play("dice", 0.7);
    const next = state.dice.map((v, i) => (held[i] && state.rolls > 0 ? v : rand()));
    setTimeout(() => { setRolling(false); onMove({ roll: next }); }, 600);
  };
  const who = (p: number) => names?.[p] ?? `Player ${p + 1}`;
  const color = SEAT_COLORS[state.turn % 4];

  return (
    <div className="flex flex-col lg:flex-row items-center lg:items-start gap-6 w-[min(100cqw,980px)]">
      <div className="flex flex-col items-center gap-4 lg:pt-10 shrink-0">
        <div className="flex gap-[clamp(6px,1.6cqw,12px)] pt-3">
          {state.dice.map((v, i) => {
            const kept = held[i] && state.rolls > 0;
            return (
              <button key={i} disabled={disabled || rolling || (state.rolls === 0 ? !canRoll : false)}
                onClick={() => (state.rolls === 0 ? roll() : setHeld((h) => h.map((x, j) => (j === i ? !x : x))))}
                className={`relative transition-transform ${kept ? "-translate-y-3" : "enabled:hover:-translate-y-1"}`} aria-label={`Die ${i + 1}: ${v}${held[i] ? ", kept" : ""}`}>
                <Die value={state.rolls ? v : null} rolling={rolling && !kept} color={kept ? "#e6e8eb" : color} size="w-[clamp(52px,13cqw,72px)] h-[clamp(52px,13cqw,72px)] lg:w-[clamp(52px,6.4cqw,64px)] lg:h-[clamp(52px,6.4cqw,64px)]" />
                {kept && <span className="absolute -bottom-4 inset-x-0 text-center text-[11px] font-medium text-fg/80">Kept</span>}
              </button>
            );
          })}
        </div>
        <p className="text-sm text-muted h-5 mt-1">{disabled ? "" : state.rolls === 0 ? (rolling ? "" : "Tap the dice to roll") : state.rolls < 3 ? "Tap dice to keep them, shake the cup to roll the rest" : "Pick a box"}</p>
        {state.rolls > 0 && (
          <button onClick={roll} disabled={!canRoll} aria-label={`Roll again, ${3 - state.rolls} left`}
            className={`relative grid place-items-center w-16 h-16 rounded-full border-2 border-line bg-surface touch-manipulation transition enabled:hover:scale-105 enabled:active:scale-90 disabled:opacity-35 ${rolling ? "anim-tumble" : ""}`}>
            <Icon name="casino" size={30} />
            <span className="absolute -top-1 -right-1 min-w-6 h-6 px-1 rounded-full bg-fg text-bg text-xs font-semibold grid place-items-center">{Math.max(0, 3 - state.rolls)}</span>
          </button>
        )}
        <p className="text-sm text-muted">Round {Math.min(state.round + 1, 13)} of 13</p>
      </div>

      <div className="flex-1 w-full overflow-x-auto">
        <table className="w-full text-sm sm:text-[15px] border-separate border-spacing-0">
          <thead>
            <tr>
              <th className="text-left font-normal text-muted py-2 pr-3" />
              {[...Array(players).keys()].map((p) => (
                <th key={p} className={`font-medium py-2 px-2 text-center truncate max-w-24 border-b-2 ${p === state.turn ? "text-fg" : "text-muted"}`} style={{ borderColor: p === state.turn ? SEAT_COLORS[p % 4] : "transparent" }}>{who(p)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {CATS.map((c, k) => (
              <tr key={c.id} className={k === 6 ? "[&>td]:border-t [&>td]:border-line-strong" : ""}>
                <td className="py-1 pr-3 text-muted whitespace-nowrap">{c.name}</td>
                {[...Array(players).keys()].map((p) => {
                  const v = state.scores[p][c.id];
                  const mine = p === state.turn && v === undefined && state.rolls > 0;
                  const preview = scoreFor(c.id, state.dice);
                  return (
                    <td key={p} className="px-1 py-0.5 text-center">
                      {v !== undefined ? <span className="font-mono">{v}</span>
                        : mine && !disabled ? (
                          <button onClick={() => onMove({ score: c.id })} className={`w-full h-8 min-w-11 rounded-md font-mono border border-dashed transition-colors ${preview ? "border-white/30 text-fg hover:bg-white/10" : "border-line text-faint hover:bg-white/5"}`}>{preview}</button>
                        ) : mine ? <span className="font-mono text-faint">{preview}</span> : <span className="text-faint">·</span>}
                    </td>
                  );
                })}
              </tr>
            ))}
            <tr className="[&>td]:border-t [&>td]:border-line-strong">
              <td className="py-1.5 pr-3 text-muted">Bonus <span className="text-faint">(63+ above)</span></td>
              {state.scores.map((s, p) => <td key={p} className="text-center font-mono text-muted">{upperSum(s) >= 63 ? 35 : `${upperSum(s)}/63`}</td>)}
            </tr>
            <tr>
              <td className="py-2 pr-3 font-medium">Total</td>
              {state.scores.map((s, p) => <td key={p} className="text-center font-mono font-semibold text-base">{total(s)}</td>)}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
