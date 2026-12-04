import type { ReactElement, ReactNode } from "react";

/**
 * A round table for card games: you sit at the bottom (your hand goes below this), everyone else sits around
 * the far side in turn order, from your left over the top to your right, with the piles in the middle.
 * `seats` are keyed elements, one per other player, in turn order.
 */
export function RoundTable({ seats, children }: { seats: ReactElement[]; children: ReactNode }) {
  return (
    <div className="relative w-full h-[clamp(220px,min(60cqw,50cqh),540px)]">
      <div className="absolute left-[4%] right-[4%] top-[14%] -bottom-[4%] rounded-[50%] border border-white/[0.06] bg-[radial-gradient(ellipse_at_center,rgb(255_255_255/0.035),transparent_70%)]" />
      {seats.map((seat, i) => {
        const a = Math.PI * (1 - (i + 1) / (seats.length + 1));
        return (
          <div key={seat.key ?? i} className="absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${50 + 45 * Math.cos(a)}%`, top: `${70 - 62 * Math.sin(a)}%` }}>
            {seat}
          </div>
        );
      })}
      <div className="absolute left-1/2 top-[70%] -translate-x-1/2 -translate-y-1/2">{children}</div>
    </div>
  );
}
