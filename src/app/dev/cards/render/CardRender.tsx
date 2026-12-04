"use client";
import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { ArtDeck, CardBack, CardView, DECK_FILES, cardKey, deckHeight } from "@/games/lastcard";

const query = () => location.search;
export function CardRender() {
  const q = useSyncExternalStore(() => () => {}, query, () => "");
  if (process.env.NODE_ENV !== "development" || !q) return null;
  const p = new URLSearchParams(q);
  const deck = DECK_FILES[p.get("mode") as keyof typeof DECK_FILES];
  const key = p.get("key");
  const card = key === "back" ? undefined : deck?.cards.find((c) => cardKey(c) === key);
  if (!deck || (key !== "back" && !card)) return null;
  // Rendered straight into <body> with everything else hidden, on a transparent background, so the PNG has clean corners.
  return createPortal(
    <div id="card-render" className="fixed top-0 left-0 [--cw:150px]" style={{ zoom: 4, ["--ca" as string]: deck.aspect }}>
      <style>{"html,body{background:transparent!important}body>*:not(#card-render){display:none!important}"}</style>
      {card
        ? <ArtDeck.Provider value="drawn"><CardView card={card} className="!shadow-none" /></ArtDeck.Provider>
        // The back drawn to this deck's shape.
        : <div className="relative w-[var(--cw)] aspect-[var(--ca)] rounded-[10px] overflow-hidden"><CardBack h={deckHeight(deck)} /></div>}
    </div>,
    document.body,
  );
}
