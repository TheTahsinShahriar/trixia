"use client";
import { useEffect, useState } from "react";
import { PlayingCard } from "@/components/PlayingCard";
import { Icon } from "@/components/Icon";
import { play } from "@/lib/sound";

// Klondike solitaire, draw one. Tap a card and it moves to the best place it can go:
// a foundation first, otherwise a column. Tap the stock to turn a card; tap it empty to start over the waste.
type Col = { id: number; up: boolean }[];
type St = { stock: number[]; waste: number[]; found: number[][]; cols: Col[]; moves: number };

const suit = (id: number) => Math.floor(id / 13), rank = (id: number) => id % 13;
const red = (id: number) => suit(id) === 1 || suit(id) === 2;

function deal(): St {
  const d = [...Array(52).keys()];
  for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
  const cols: Col[] = [];
  for (let c = 0; c < 7; c++) cols.push(d.splice(0, c + 1).map((id, k) => ({ id, up: k === c })));
  return { stock: d, waste: [], found: [[], [], [], []], cols, moves: 0 };
}

const fitsFound = (s: St, id: number) => s.found[suit(id)].length === rank(id);
const fitsCol = (col: Col, id: number) => {
  const top = col[col.length - 1];
  return top ? top.up && red(top.id) !== red(id) && rank(top.id) === rank(id) + 1 : rank(id) === 12;
};
const flipTops = (cols: Col[]) => cols.map((c) => (c.length && !c[c.length - 1].up ? [...c.slice(0, -1), { ...c[c.length - 1], up: true }] : c));

/** Move the card at `from` (and anything on top of it in a column) to wherever it fits best. */
function autoMove(s: St, from: { pile: "waste" } | { pile: "found"; f: number } | { pile: "col"; c: number; k: number }): St | null {
  let run: number[];
  if (from.pile === "waste") run = s.waste.slice(-1);
  else if (from.pile === "found") run = s.found[from.f].slice(-1);
  else run = s.cols[from.c].slice(from.k).map((x) => x.id);
  if (!run.length) return null;
  const head = run[0];
  const without = (t: St): St => {
    if (from.pile === "waste") return { ...t, waste: t.waste.slice(0, -1) };
    if (from.pile === "found") return { ...t, found: t.found.map((f, i) => (i === from.f ? f.slice(0, -1) : f)) };
    return { ...t, cols: t.cols.map((c, i) => (i === from.c ? c.slice(0, from.k) : c)) };
  };
  if (run.length === 1 && from.pile !== "found" && fitsFound(s, head)) {
    const t = without(s);
    return { ...t, found: t.found.map((f, i) => (i === suit(head) ? [...f, head] : f)), cols: flipTops(t.cols), moves: s.moves + 1 };
  }
  // Prefer a column that already has cards, so kings don't hop between empty columns.
  const order = [...s.cols.keys()].filter((c) => from.pile !== "col" || c !== from.c).sort((a, b) => Number(!s.cols[a].length) - Number(!s.cols[b].length));
  for (const c of order) {
    if (!fitsCol(s.cols[c], head)) continue;
    if (!s.cols[c].length && from.pile === "col" && from.k === 0) continue; // pointless: king from one empty column to another
    const t = without(s);
    return { ...t, cols: flipTops(t.cols.map((col, i) => (i === c ? [...col, ...run.map((id) => ({ id, up: true }))] : col))), moves: s.moves + 1 };
  }
  return null;
}

export default function Solitaire({ onWin }: { onWin: () => void }) {
  const [hist, setHist] = useState<St[]>(() => [deal()]);
  const [shake, setShake] = useState<number | null>(null);
  const s = hist[hist.length - 1];
  const won = s.found.every((f) => f.length === 13);
  const canFinish = !won && !s.stock.length && !s.waste.length && s.cols.every((c) => c.every((x) => x.up));

  const push = (t: St | null, key?: number) => {
    if (!t) { if (key !== undefined) { setShake(key); setTimeout(() => setShake(null), 300); } play("error", 0.25); return; }
    setHist([...hist.slice(-200), t]);
    play("place", 0.4);
    if (t.found.every((f) => f.length === 13)) { onWin(); play("win", 0.5); }
  };
  const turn = () => {
    if (s.stock.length) push({ ...s, stock: s.stock.slice(0, -1), waste: [...s.waste, s.stock[s.stock.length - 1]], moves: s.moves + 1 });
    else if (s.waste.length) push({ ...s, stock: [...s.waste].reverse(), waste: [], moves: s.moves + 1 });
  };

  // Finish: play every card up to the foundations, one at a time.
  const [finishing, setFinishing] = useState(false);
  useEffect(() => {
    if (!finishing || won) return;
    const id = setTimeout(() => {
      for (let c = 0; c < 7; c++) {
        const col = s.cols[c];
        if (col.length && fitsFound(s, col[col.length - 1].id)) { push(autoMove(s, { pile: "col", c, k: col.length - 1 })); return; }
      }
      setFinishing(false);
    }, 90);
    return () => clearTimeout(id);
  });

  return (
    <div className="flex flex-col gap-4 w-[min(100cqw,760px)] [--cw:min(calc((100cqw-48px)/7),96px)] select-none">
      <div className="flex items-center justify-between text-sm">
        <span className="text-muted tabular-nums">{s.moves} moves</span>
        <div className="flex gap-2">
          {canFinish && <button onClick={() => setFinishing(true)} className="btn-primary"><Icon name="done_all" size={18} />Finish</button>}
          <button onClick={() => hist.length > 1 && setHist(hist.slice(0, -1))} disabled={hist.length < 2} className="btn-secondary"><Icon name="undo" size={18} />Undo</button>
          <button onClick={() => { setHist([deal()]); setFinishing(false); }} className="btn-secondary"><Icon name="refresh" size={18} />New deal</button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-[6px]">
        <button onClick={turn} aria-label="Stock" className="relative w-[var(--cw)] aspect-[5/7] rounded-[8px] border border-dashed border-line-strong flex items-center justify-center">
          {s.stock.length ? <PlayingCard className="absolute inset-0" /> : <Icon name="replay" className="text-faint" />}
          {s.stock.length > 0 && <span className="absolute -bottom-5 text-[11px] text-faint tabular-nums">{s.stock.length}</span>}
        </button>
        <div className="relative w-[var(--cw)] aspect-[5/7]">
          {s.waste.slice(-3).map((id, j, arr) => (
            <PlayingCard key={id} id={id} onClick={j === arr.length - 1 ? () => push(autoMove(s, { pile: "waste" }), id) : undefined} lift={j === arr.length - 1}
              className={`!absolute top-0 ${j === arr.length - 1 ? "anim-land" : ""} ${shake === id ? "anim-shake" : ""}`} style={{ left: `calc(var(--cw) * ${0.16 * j})` }} />
          ))}
        </div>
        <div />
        {s.found.map((f, i) => (
          <div key={i} className="relative w-[var(--cw)] aspect-[5/7] rounded-[8px] border border-line flex items-center justify-center text-faint text-[calc(var(--cw)*0.4)]">
            {["♠", "♥", "♦", "♣"][i]}
            {f.length > 0 && <PlayingCard key={f[f.length - 1]} id={f[f.length - 1]} onClick={() => push(autoMove(s, { pile: "found", f: i }), f[f.length - 1])} className="!absolute inset-0 anim-land" />}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-[6px] min-h-[calc(var(--cw)*3)]">
        {s.cols.map((col, c) => (
          <div key={c} className="relative flex flex-col items-center">
            {!col.length && <div className="w-[var(--cw)] aspect-[5/7] rounded-[8px] border border-line" />}
            {col.map((x, k) => (
              <PlayingCard key={x.id} id={x.up ? x.id : undefined} lift={x.up}
                onClick={x.up ? () => push(autoMove(s, { pile: "col", c, k }), x.id) : undefined}
                className={`${k ? (col[k - 1].up ? "-mt-[calc(var(--cw)*1.08)]" : "-mt-[calc(var(--cw)*1.22)]") : ""} ${shake === x.id ? "anim-shake" : ""}`} />
            ))}
          </div>
        ))}
      </div>
      {won && <p className="text-emerald-400 text-sm text-center anim-land">Solved in {s.moves} moves</p>}
    </div>
  );
}
