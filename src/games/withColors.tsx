"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import type { ComponentType } from "react";
import type { BoardProps, TurnGame } from "@/lib/types";
import { PICK } from "@/lib/palette";
import { ColorPicker } from "@/components/ColorPicker";

// Wraps any game with a colour-pick step: players choose a colour (from PICK) in seat order before
// the first move. The inner board gets the chosen colours through the `colors` prop.
type W = { __c: true; picking: number | null; colors: number[]; g: any };
type PickMove = { pickColor: number };
const isPick = (m: unknown): m is PickMove => typeof m === "object" && m !== null && "pickColor" in m;

export function withColors(mod: { game: TurnGame<any, any>; Board: ComponentType<BoardProps<any, any>> }, defaults: number[]) {
  const inner = mod.game;
  // Matches saved before colour picking existed are inner states: wrap them with the old default colours.
  const norm = (s: any): W => (s && s.__c ? s : { __c: true, picking: null, colors: defaults, g: s });

  const game: TurnGame<W, unknown> = {
    id: inner.id,
    minPlayers: inner.minPlayers,
    maxPlayers: inner.maxPlayers,
    init: (players, seed) => ({ __c: true, picking: 0, colors: Array(players).fill(-1), g: inner.init(players, seed) }),
    current: (raw) => { const s = norm(raw); return s.picking ?? inner.current(s.g); },
    apply(raw, m) {
      const s = norm(raw);
      if (isPick(m)) {
        if (s.picking == null || !PICK[m.pickColor] || s.colors.includes(m.pickColor)) return raw;
        const colors = s.colors.map((c, i) => (i === s.picking ? m.pickColor : c));
        return { ...s, colors, picking: s.picking + 1 < colors.length ? s.picking + 1 : null };
      }
      if (s.picking != null) return raw;
      const g = inner.apply(s.g, m);
      return g === s.g ? raw : { ...s, g };
    },
    outcome: (raw) => { const s = norm(raw); return s.picking != null ? null : inner.outcome(s.g); },
    ai(raw) {
      const s = norm(raw);
      if (s.picking == null) return inner.ai(s.g);
      const free = PICK.map((_, i) => i).filter((i) => !s.colors.includes(i));
      return { pickColor: free[Math.floor(Math.random() * free.length)] };
    },
    aiDelay: (raw) => { const s = norm(raw); return s.picking != null ? 350 : inner.aiDelay?.(s.g) ?? 450; },
  };

  function Board(props: BoardProps<W, unknown>) {
    const s = norm(props.state);
    if (s.picking != null)
      return <ColorPicker palette={PICK} taken={s.colors} picking={s.picking} names={props.names}
        canPick={!props.disabled && props.mySeats.includes(s.picking)} onPick={(c) => props.onMove({ pickColor: c })} />;
    const Inner = mod.Board;
    return <Inner {...props} state={s.g} colors={s.colors.map((c) => PICK[c]?.hex)} />;
  }

  return { game, Board };
}

/** Seat name for a wrapped game: the colour that player picked. */
export function pickedName(state: unknown, seat: number): string | undefined {
  const s = state as Partial<W> | undefined;
  return s?.__c && s.colors ? PICK[s.colors[seat]]?.name : undefined;
}
