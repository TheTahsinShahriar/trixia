"use client";
import { useState } from "react";
import { Icon } from "@/components/Icon";
import { play } from "@/lib/sound";

// Code Breaker: find the hidden code of four colours (repeats allowed) in ten guesses.
// After each guess, a solid peg means a right colour in the right place; a ring, a right colour elsewhere.
const COLORS = ["#e5484d", "#f0a63a", "#f4d03f", "#3a9f6f", "#4b8fe0", "#ece8df"];
const NAMES = ["Red", "Orange", "Yellow", "Green", "Blue", "White"];
const LEN = 4, TRIES = 10;

const newCode = () => Array.from({ length: LEN }, () => Math.floor(Math.random() * COLORS.length));
function feedback(g: number[], code: number[]) {
  let exact = 0;
  const a = Array(COLORS.length).fill(0), b = Array(COLORS.length).fill(0);
  g.forEach((x, i) => { if (x === code[i]) exact++; else { a[x]++; b[code[i]]++; } });
  return { exact, near: a.reduce((s, x, i) => s + Math.min(x, b[i]), 0) };
}

function Peg({ c, size = "w-full" }: { c: number | null; size?: string }) {
  return <span className={`${size} aspect-square rounded-full block ${c === null ? "border-2 border-dashed border-line-strong" : "shadow-[inset_0_-3px_0_rgb(0_0_0/0.2)] anim-land"}`} style={c === null ? undefined : { background: COLORS[c] }} />;
}

export default function CodeBreaker({ onWin }: { onWin: () => void }) {
  const [code, setCode] = useState(newCode);
  const [rows, setRows] = useState<number[][]>([]);
  const [cur, setCur] = useState<(number | null)[]>(Array(LEN).fill(null));
  const won = rows.some((r) => r.every((x, i) => x === code[i]));
  const over = won || rows.length === TRIES;

  const pick = (c: number) => {
    if (over) return;
    const k = cur.indexOf(null);
    if (k < 0) return;
    const t = cur.slice(); t[k] = c; setCur(t);
    play("click", 0.25);
  };
  const submit = () => {
    if (cur.includes(null) || over) return;
    const g = cur as number[];
    setRows([...rows, g]); setCur(Array(LEN).fill(null));
    if (g.every((x, i) => x === code[i])) { onWin(); play("win", 0.5); } else play("place", 0.4);
  };
  const restart = () => { setCode(newCode()); setRows([]); setCur(Array(LEN).fill(null)); };

  return (
    <div className="flex flex-col items-center gap-3 w-[min(100cqw,380px)] select-none">
      {/* The secret, revealed at the end. */}
      <div className="flex items-center gap-3 w-full px-3 py-2 rounded-xl bg-white/[0.04]">
        <div className="grid grid-cols-4 gap-2 flex-1">
          {code.map((c, i) => over ? <Peg key={i} c={c} /> : <span key={i} className="aspect-square rounded-full bg-white/10 flex items-center justify-center text-faint"><Icon name="lock" size={16} /></span>)}
        </div>
        <span className="w-12 text-xs text-faint text-center">{over ? (won ? "Cracked" : "Code") : `${TRIES - rows.length} left`}</span>
      </div>

      <div className="flex flex-col gap-1.5 w-full max-h-[calc(100cqh-250px)] overflow-y-auto px-3">
        {rows.map((g, r) => {
          const f = feedback(g, code);
          return (
            <div key={r} className="flex items-center gap-3 fade-up">
              <div className="grid grid-cols-4 gap-2 flex-1">{g.map((c, i) => <Peg key={i} c={c} />)}</div>
              <div className="w-12 grid grid-cols-2 gap-1 p-1" aria-label={`${f.exact} exact, ${f.near} close`}>
                {[...Array(LEN)].map((_, k) => (
                  <span key={k} className={`aspect-square rounded-full ${k < f.exact ? "bg-fg" : k < f.exact + f.near ? "border-2 border-fg" : "bg-white/10"}`} />
                ))}
              </div>
            </div>
          );
        })}
        {!over && (
          <div className="flex items-center gap-3">
            <div className="grid grid-cols-4 gap-2 flex-1">
              {cur.map((c, i) => (
                <button key={`${i}${c}`} onClick={() => { const t = cur.slice(); t[i] = null; setCur(t); }} aria-label={c === null ? "Empty" : `Remove ${NAMES[c]}`}><Peg c={c} /></button>
              ))}
            </div>
            <button onClick={submit} disabled={cur.includes(null)} aria-label="Check guess" className="w-12 h-12 rounded-full bg-fg text-bg flex items-center justify-center disabled:opacity-30 transition-opacity"><Icon name="check" /></button>
          </div>
        )}
      </div>

      {over ? (
        <div className="flex flex-col items-center gap-2 anim-land">
          <span className={`text-sm ${won ? "text-emerald-400" : "text-muted"}`}>{won ? `Cracked in ${rows.length}` : "Out of guesses"}</span>
          <button onClick={restart} className="btn-primary"><Icon name="refresh" size={18} />New code</button>
        </div>
      ) : (
        <div className="grid grid-cols-6 gap-2 w-full px-3 pt-1">
          {COLORS.map((col, c) => (
            <button key={c} onClick={() => pick(c)} aria-label={NAMES[c]} className="aspect-square rounded-full transition-transform hover:scale-110 active:scale-95 shadow-[inset_0_-3px_0_rgb(0_0_0/0.2)]" style={{ background: col }} />
          ))}
        </div>
      )}
    </div>
  );
}
