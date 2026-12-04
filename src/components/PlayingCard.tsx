"use client";
import { useAsset } from "@/lib/assets";

// A standard playing card (card id 0–51: rank = id % 13, suit = id / 13), drawn to match the app's flat style.
export const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
export const RANK_NAMES = ["Aces", "Twos", "Threes", "Fours", "Fives", "Sixes", "Sevens", "Eights", "Nines", "Tens", "Jacks", "Queens", "Kings"];
const SUITS = ["♠", "♥", "♦", "♣"];
const RED = "#d23f3c", INK = "#1f2328";
const SUIT_KEYS = ["S", "H", "D", "C"];
/** Artwork name: "AS", "10H", "KD", or "back". */
export const cardArtKey = (id?: number) => (id === undefined ? "back" : RANKS[id % 13] + SUIT_KEYS[Math.floor(id / 13)]);

export const rankOf = (id: number) => id % 13;

export function PlayingCard({ id, onClick, lift, dim, selected, className = "", style }: {
  id?: number; onClick?: () => void; lift?: boolean; dim?: boolean; selected?: boolean; className?: string; style?: React.CSSProperties;
}) {
  const base = "relative w-[var(--cw)] aspect-[5/7] rounded-[8px] shrink-0 select-none shadow-[0_2px_6px_rgb(0_0_0/0.35)] transition-transform duration-150";
  const art = useAsset("playing-cards", cardArtKey(id));
  if (art) {
    const Tag = onClick ? "button" : "div";
    return (
      <Tag {...(onClick ? { type: "button" as const, onClick } : {})}
        className={`${base} overflow-hidden ${lift ? "hover:-translate-y-2 cursor-pointer" : ""} ${selected ? "-translate-y-3 ring-2 ring-[#4b6fd6]" : ""} ${dim ? "brightness-[0.6]" : ""} ${className}`} style={style}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={art} alt="" draggable={false} className="absolute inset-0 w-full h-full object-cover" />
      </Tag>
    );
  }
  if (id === undefined) return (
    <div className={`${base} bg-[#1f2328] border-2 border-white/90 ${className}`} style={style}>
      <div className="absolute inset-[4px] rounded-[5px] bg-[repeating-linear-gradient(45deg,#2b3138_0_4px,#252a30_4px_8px)]" />
    </div>
  );
  const rank = RANKS[id % 13], suit = SUITS[Math.floor(id / 13)], color = Math.floor(id / 13) % 3 ? RED : INK;
  const Tag = onClick ? "button" : "div";
  return (
    <Tag {...(onClick ? { type: "button" as const, onClick } : {})}
      className={`${base} bg-[#f7f6f2] border border-[#d6d2c8] ${lift ? "hover:-translate-y-2 cursor-pointer" : ""} ${selected ? "-translate-y-3 ring-2 ring-[#4b6fd6]" : ""} ${dim ? "brightness-[0.6]" : ""} ${className}`}
      style={{ color, ...style }}>
      <span className="absolute top-[5%] left-[8%] flex flex-col items-center leading-none font-semibold text-[calc(var(--cw)*0.2)]">{rank}<span className="text-[calc(var(--cw)*0.17)]">{suit}</span></span>
      <span className="absolute inset-0 flex items-center justify-center text-[calc(var(--cw)*0.42)]">{suit}</span>
      <span className="absolute bottom-[5%] right-[8%] flex flex-col items-center leading-none font-semibold text-[calc(var(--cw)*0.2)] rotate-180">{rank}<span className="text-[calc(var(--cw)*0.17)]">{suit}</span></span>
    </Tag>
  );
}
