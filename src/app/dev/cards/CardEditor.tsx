"use client";
import { useEffect, useRef, useState } from "react";
import { ArtDeck, CardView, DECK_FILES, cardKey, type Card } from "@/games/lastcard";
import classicDeck from "../../../../public/cards/last-card/classic/deck.json";
import mercilessDeck from "../../../../public/cards/last-card/merciless/deck.json";
import allwildDeck from "../../../../public/cards/last-card/allwild/deck.json";
import { Icon } from "@/components/Icon";
import { AssetEditor } from "../assets/AssetEditor";
import { Cropper, SheetSplitter, centreCrop, loadImage, render, type Size } from "../AssetTools";

// Card editor (dev server only), working on public/cards/last-card/<mode>/deck.json and its images.
// Drop an image on a card to crop and save it, drop a batch named by card (red-7.png, wild-wplus4.png, back.png…),
// split a sheet of cards generated as one image, or change how many of each card are in the deck.
const MODES = [{ id: "classic", name: "Classic" }, { id: "merciless", name: "Merciless" }, { id: "allwild", name: "All Wild" }] as const;
type ModeId = (typeof MODES)[number]["id"];
const FILES = { classic: classicDeck, merciless: mercilessDeck, allwild: allwildDeck };
type Face = { key: string; card?: Card; count?: number };

function facesOf(mode: ModeId): Face[] {
  const byKey = new Map(DECK_FILES[mode].cards.map((c) => [cardKey(c), c]));
  return [{ key: "back" }, ...FILES[mode].cards.map((e) => ({ key: e.card, card: byKey.get(e.card), count: e.count })).filter((f) => f.card)];
}

// Each change rewrites deck.json; the dev server then reloads the game code with the new deck.
async function save(mode: string, key: string, blob: Blob, shape?: Size) {
  const f = new FormData();
  f.set("mode", mode); f.set("key", key); f.set("file", blob, `${key}.png`);
  if (shape) f.set("aspect", shape.join(","));
  return (await fetch("/dev/cards/save", { method: "POST", body: f })).ok;
}
const remove = (mode: string, key: string) => fetch("/dev/cards/save", { method: "DELETE", body: JSON.stringify({ mode, key }) });
const setCount = (mode: string, key: string, count: number) => fetch("/dev/cards/save", { method: "PATCH", body: JSON.stringify({ mode, key, count }) });

export function CardEditor() {
  const [deck, setDeck] = useState<ModeId | "flip">("merciless");
  const [bust, setBust] = useState(0); // re-fetch images after a save
  const [crop, setCrop] = useState<{ key: string; img: HTMLImageElement } | null>(null);
  const [sheet, setSheet] = useState<HTMLImageElement | null>(null);
  const [note, setNote] = useState("");
  const [over, setOver] = useState<string | null>(null);
  const faces = deck === "flip" ? [] : facesOf(deck);
  // The deck's card shape (deck.json "aspect"); every image in the deck is cropped to it.
  const [aw, ah] = (deck === "flip" ? "5/7" : DECK_FILES[deck].aspect).split("/").map(Number);
  const size: Size = [600, Math.round((600 * ah) / aw)];
  const keys = new Set(faces.map((f) => f.key));
  const pick = useRef<HTMLInputElement>(null);
  const pickSheet = useRef<HTMLInputElement>(null);
  const target = useRef<string | null>(null);

  // Files named after a card ("red-7.png") are cropped from the centre and saved straight away.
  const bulk = async (files: File[]) => {
    let ok = 0;
    const skipped: string[] = [];
    for (const f of files) {
      const key = f.name.replace(/\.[^.]+$/, "").toLowerCase().replace(/\+/g, "plus");
      if (!keys.has(key)) { skipped.push(f.name); continue; }
      const img = await loadImage(f);
      if (await save(deck, key, await render(img, centreCrop(img.width, img.height, 0, 0, size), size))) ok++;
    }
    setBust(Date.now());
    setNote(`Saved ${ok} card${ok === 1 ? "" : "s"}${skipped.length ? `. Not a card name: ${skipped.join(", ")}` : ""}`);
  };

  return (
    <div className="max-w-6xl mx-auto px-6 py-10 flex flex-col gap-6"
      onDragOver={(e) => { e.preventDefault(); }}
      onDrop={(e) => { e.preventDefault(); const fs = [...e.dataTransfer.files].filter((f) => f.type.startsWith("image/")); if (fs.length) bulk(fs); }}>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Card artwork</h1>
        <p className="text-muted text-sm mt-1 max-w-2xl">
          Last Card. Drop an image on a card to crop and save it, or drop a batch anywhere on the page with files named after the cards
          (<code className="text-fg">red-7.png</code>, <code className="text-fg">wild-wplus4.png</code>, <code className="text-fg">back.png</code>) to centre-crop them all.
          Use − and + to change how many of a card are in the deck. Everything is saved to <code className="text-fg">public/cards/last-card/{deck}</code> (images at 600×840
          and <code className="text-fg">deck.json</code>); commit them to ship. You can also replace the files there by hand. Works on the dev server only.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-lg border border-line overflow-hidden">
          {[...MODES, { id: "flip", name: "Flip" } as const].map((d) => (
            <button key={d.id} onClick={() => setDeck(d.id)}
              className={`h-9 px-3.5 text-sm ${deck === d.id ? "bg-white text-black" : "text-muted hover:bg-white/5"}`}>{d.name}</button>
          ))}
        </div>
        <button className="btn-secondary" onClick={() => pickSheet.current?.click()}><Icon name="grid_on" size={18} />Split a sheet</button>
        {note && <span className="text-sm text-muted fade-up" key={note}>{note}</span>}
      </div>

      <input ref={pick} type="file" accept="image/*" hidden onChange={async (e) => {
        const f = e.target.files?.[0]; e.target.value = "";
        if (f && target.current) setCrop({ key: target.current, img: await loadImage(f) });
      }} />
      <input ref={pickSheet} type="file" accept="image/*" hidden onChange={async (e) => {
        const f = e.target.files?.[0]; e.target.value = "";
        if (f) setSheet(await loadImage(f));
      }} />

      {deck === "flip" ? <AssetEditor only="flip-cards" /> : <ArtDeck.Provider value={deck}><div style={{ ["--ca" as string]: `${aw}/${ah}` }}>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-x-3 gap-y-5 [--cw:96px]">
          {faces.map((f) => {
            return (
              <div key={f.key} className="flex flex-col items-center gap-1.5 group">
                <button onClick={() => { target.current = f.key; pick.current?.click(); }}
                  onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); setOver(f.key); }} onDragLeave={() => setOver(null)}
                  onDrop={async (e) => {
                    e.preventDefault(); e.stopPropagation(); setOver(null);
                    const file = [...e.dataTransfer.files].find((x) => x.type.startsWith("image/"));
                    if (file) setCrop({ key: f.key, img: await loadImage(file) });
                  }}
                  className={`relative rounded-[12px] transition-transform ${over === f.key ? "scale-105 ring-2 ring-sky-400" : "hover:-translate-y-1"}`}>
                  <CardView key={bust} card={f.card} />
                  <span className="absolute inset-0 rounded-[10px] bg-black/55 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"><Icon name="upload" /></span>
                </button>
                <code className="text-[11px] text-faint">{f.key}</code>
                {f.count !== undefined && (
                  <div className="flex items-center gap-1 text-xs">
                    <button onClick={() => setCount(deck, f.key, Math.max(0, f.count! - 1))} aria-label="One fewer" className="w-6 h-6 rounded-md hover:bg-white/10 text-muted"><Icon name="remove" size={14} /></button>
                    <span className="w-6 text-center tabular-nums">×{f.count}</span>
                    <button onClick={() => setCount(deck, f.key, f.count! + 1)} aria-label="One more" className="w-6 h-6 rounded-md hover:bg-white/10 text-muted"><Icon name="add" size={14} /></button>
                  </div>
                )}
                <button onClick={async () => { await remove(deck, f.key); setBust(Date.now()); }} className="text-[11px] text-faint hover:text-fg opacity-0 group-hover:opacity-100 transition-opacity">Use built-in</button>
              </div>
            );
          })}
        </div>
      </div></ArtDeck.Provider>}

      {crop && deck !== "flip" && <Cropper img={crop.img} title={crop.key} size={size} onCancel={() => setCrop(null)}
        onOwnShape={async (b, shape) => { await save(deck, crop.key, b, shape); setNote(`Saved ${crop.key}; the deck now uses its shape`); setCrop(null); setBust(Date.now()); }}
        onSave={async (b) => { await save(deck, crop.key, b); setNote(`Saved ${crop.key}`); setCrop(null); setBust(Date.now()); }} />}
      {sheet && <SheetSplitter img={sheet} faces={faces} size={size} onCancel={() => setSheet(null)}
        onDone={async (pairs) => { setSheet(null); for (const [k, b] of pairs) await save(deck, k, b); setBust(Date.now()); setNote(`Saved ${pairs.length} cards from the sheet`); }} />}
    </div>
  );
}
