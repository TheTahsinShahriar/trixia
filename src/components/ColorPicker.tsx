"use client";
import { SEAT_COLORS, SEAT_NAMES } from "@/lib/palette";
import { Icon } from "./Icon";

const SEATS = SEAT_COLORS.map((hex, i) => ({ name: SEAT_NAMES[i], hex }));

/** Players choose a colour in seat order. `taken[p]` is player p's colour index, or -1 if not chosen yet. */
export function ColorPicker({ taken, picking, canPick, names, onPick, palette = SEATS }: {
  taken: number[]; picking: number; canPick: boolean; names?: string[]; onPick: (color: number) => void; palette?: { name: string; hex: string }[];
}) {
  const who = (p: number) => names?.[p] ?? `Player ${p + 1}`;
  const owner = (c: number) => taken.indexOf(c);
  return (
    <div className="flex flex-col items-center gap-6 w-[min(100cqw,520px)] py-4">
      <div className="text-center">
        <h2 className="text-xl font-semibold tracking-tight">{canPick ? `${who(picking)}, pick a colour` : `${who(picking)} is picking a colour…`}</h2>
        <p className="text-sm text-muted mt-1">Each player gets their own colour</p>
      </div>
      <div className={`grid gap-3 sm:gap-5 w-full ${palette.length > 4 ? "grid-cols-3 sm:grid-cols-6" : "grid-cols-4"}`}>
        {palette.map(({ hex: col }, c) => {
          const by = owner(c);
          const free = by < 0;
          return (
            <button key={c} disabled={!canPick || !free} onClick={() => onPick(c)} aria-label={`${palette[c].name}${free ? "" : `, taken by ${who(by)}`}`}
              className="group flex flex-col items-center gap-2 disabled:cursor-default fade-up" style={{ animationDelay: `${c * 50}ms` }}>
              <span className={`relative w-full aspect-square rounded-full border-[3px] border-white flex items-center justify-center transition-all duration-200 shadow-[0_4px_14px_rgb(0_0_0/0.35)]
                ${free ? (canPick ? "group-hover:scale-105 group-hover:shadow-[0_6px_20px_rgb(0_0_0/0.45)]" : "") : "scale-90 opacity-35 saturate-50"}`}
                style={{ background: col }}>
                {!free && <span className="anim-land"><Icon name="check" size={28} className={col === "#e6e8eb" ? "text-black" : "text-white"} /></span>}
              </span>
              <span className={`text-sm ${free ? "text-fg" : "text-faint"}`}>{palette[c].name}</span>
              <span className="text-xs text-muted h-4 truncate max-w-full">{free ? "" : who(by)}</span>
            </button>
          );
        })}
      </div>
      <div className="flex gap-2 flex-wrap justify-center">
        {taken.map((c, p) => (
          <span key={p} className={`h-8 pl-1.5 pr-3 rounded-full border text-sm flex items-center gap-2 transition-colors ${p === picking ? "border-line-strong text-fg" : "border-line text-muted"}`}>
            <span className={`w-5 h-5 rounded-full border-2 ${c >= 0 ? "border-white" : "border-dashed border-faint"}`} style={c >= 0 ? { background: palette[c]?.hex } : undefined} />
            {who(p)}
          </span>
        ))}
      </div>
    </div>
  );
}
