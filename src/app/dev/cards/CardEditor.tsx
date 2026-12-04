"use client";
import { useEffect, useRef, useState } from "react";
import { ArtDeck, CardView, DECK_FILES, cardKey, type Card } from "@/games/lastcard";
import classicDeck from "../../../../public/cards/last-card/classic/deck.json";
import mercilessDeck from "../../../../public/cards/last-card/merciless/deck.json";
import allwildDeck from "../../../../public/cards/last-card/allwild/deck.json";
import { Icon } from "@/components/Icon";

// Card editor (dev server only), working on public/cards/last-card/<mode>/deck.json and its images.
// Drop an image on a card to crop and save it, drop a batch named by card (red-7.png, wild-wplus4.png, back.png…),
// split a sheet of cards generated as one image, or change how many of each card are in the deck.
const W = 600, H = 840; // saved size, 5:7
const MODES = [{ id: "classic", name: "Classic" }, { id: "merciless", name: "Merciless" }, { id: "allwild", name: "All Wild" }] as const;
type ModeId = (typeof MODES)[number]["id"];
const FILES = { classic: classicDeck, merciless: mercilessDeck, allwild: allwildDeck };
type Face = { key: string; card?: Card; count?: number };

function facesOf(mode: ModeId): Face[] {
  const byKey = new Map(DECK_FILES[mode].cards.map((c) => [cardKey(c), c]));
  return [{ key: "back" }, ...FILES[mode].cards.map((e) => ({ key: e.card, card: byKey.get(e.card), count: e.count })).filter((f) => f.card)];
}

const loadImage = (file: Blob) => new Promise<HTMLImageElement>((res, rej) => {
  const img = new Image();
  img.onload = () => res(img); img.onerror = rej;
  img.src = URL.createObjectURL(file);
});

/** Draw part of an image into a 5:7 canvas. `crop` is the source rectangle in image pixels. */
function render(img: CanvasImageSource, crop: { x: number; y: number; w: number; h: number }) {
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  g.drawImage(img, crop.x, crop.y, crop.w, crop.h, 0, 0, W, H);
  return new Promise<Blob>((res) => c.toBlob((b) => res(b!), "image/png"));
}
/** The largest 5:7 rectangle centred in a w×h area. */
function centreCrop(w: number, h: number, x0 = 0, y0 = 0) {
  const cw = Math.min(w, (h * W) / H), ch = (cw * H) / W;
  return { x: x0 + (w - cw) / 2, y: y0 + (h - ch) / 2, w: cw, h: ch };
}

// Each change rewrites deck.json; the dev server then reloads the game code with the new deck.
async function save(mode: string, key: string, blob: Blob) {
  const f = new FormData();
  f.set("mode", mode); f.set("key", key); f.set("file", blob, `${key}.png`);
  return (await fetch("/dev/cards/save", { method: "POST", body: f })).ok;
}
const remove = (mode: string, key: string) => fetch("/dev/cards/save", { method: "DELETE", body: JSON.stringify({ mode, key }) });
const setCount = (mode: string, key: string, count: number) => fetch("/dev/cards/save", { method: "PATCH", body: JSON.stringify({ mode, key, count }) });

/** Pick the framing: drag to move, scroll or use the slider to zoom. The frame is always the card's 5:7 shape. */
function Cropper({ img, title, onSave, onCancel }: { img: HTMLImageElement; title: string; onSave: (b: Blob) => void; onCancel: () => void }) {
  const FW = 300, FH = 420;
  const cover = Math.max(FW / img.width, FH / img.height);
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 }); // offset of the image centre from the frame centre, in frame px
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const scale = cover * zoom, iw = img.width * scale, ih = img.height * scale;
  const clamp = (p: { x: number; y: number }, z = zoom) => {
    const w = img.width * cover * z, h = img.height * cover * z;
    return { x: Math.max(-(w - FW) / 2, Math.min((w - FW) / 2, p.x)), y: Math.max(-(h - FH) / 2, Math.min((h - FH) / 2, p.y)) };
  };
  const setZ = (z: number) => { const nz = Math.max(1, Math.min(4, z)); setZoom(nz); setPos((p) => clamp(p, nz)); };
  const crop = () => {
    const x = (iw / 2 - pos.x - FW / 2) / scale, y = (ih / 2 - pos.y - FH / 2) / scale;
    return { x, y, w: FW / scale, h: FH / scale };
  };
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onCancel(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onCancel]);
  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 fade-up" onClick={onCancel}>
      <div className="bg-bg border border-line-strong rounded-2xl p-5 flex flex-col items-center gap-4" onClick={(e) => e.stopPropagation()}>
        <div className="text-sm font-medium">{title}</div>
        <div className="relative overflow-hidden rounded-[18px] bg-black touch-none cursor-grab active:cursor-grabbing ring-1 ring-line-strong" style={{ width: FW, height: FH }}
          onPointerDown={(e) => { (e.target as Element).setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, px: pos.x, py: pos.y }; }}
          onPointerMove={(e) => { const d = drag.current; if (d) setPos(clamp({ x: d.px + e.clientX - d.x, y: d.py + e.clientY - d.y })); }}
          onPointerUp={() => (drag.current = null)}
          onWheel={(e) => setZ(zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08))}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={img.src} alt="" draggable={false} className="absolute max-w-none pointer-events-none select-none"
            style={{ width: iw, height: ih, left: FW / 2 - iw / 2 + pos.x, top: FH / 2 - ih / 2 + pos.y }} />
        </div>
        <div className="flex items-center gap-3 w-full text-muted">
          <Icon name="zoom_out" size={18} />
          <input type="range" min={1} max={4} step={0.01} value={zoom} onChange={(e) => setZ(Number(e.target.value))} className="flex-1 accent-white" aria-label="Zoom" />
          <Icon name="zoom_in" size={18} />
        </div>
        <div className="text-xs text-faint">{img.width}×{img.height} · drag to move, scroll to zoom</div>
        <div className="flex gap-2">
          <button className="btn-secondary" onClick={onCancel}>Cancel</button>
          <button className="btn-primary" onClick={async () => onSave(await render(img, crop()))}><Icon name="check" size={18} />Save</button>
        </div>
      </div>
    </div>
  );
}

/** Split one image holding a grid of cards into separate cards, saved in order starting at a chosen card. */
function SheetSplitter({ img, faces, onDone, onCancel }: { img: HTMLImageElement; faces: Face[]; onDone: (pairs: [string, Blob][]) => void; onCancel: () => void }) {
  const [rows, setRows] = useState(2), [cols, setCols] = useState(5);
  const [margin, setMargin] = useState(0), [gap, setGap] = useState(0); // percent of the image size
  const [start, setStart] = useState(1);
  const PW = Math.min(640, img.width), ph = (PW * img.height) / img.width;
  const cells = () => {
    const mx = (img.width * margin) / 100, my = (img.height * margin) / 100, gx = (img.width * gap) / 100, gy = (img.height * gap) / 100;
    const cw = (img.width - 2 * mx - gx * (cols - 1)) / cols, ch = (img.height - 2 * my - gy * (rows - 1)) / rows;
    return [...Array(rows * cols)].map((_, i) => ({ x: mx + (i % cols) * (cw + gx), y: my + Math.floor(i / cols) * (ch + gy), w: cw, h: ch }));
  };
  const k = PW / img.width;
  const num = (label: string, v: number, set: (n: number) => void, min: number, max: number, step = 1) => (
    <label className="flex items-center gap-2 text-sm text-muted">{label}
      <input type="number" value={v} min={min} max={max} step={step} onChange={(e) => set(Number(e.target.value))} className="w-16 h-8 px-2 rounded-md bg-white/5 border border-line text-fg" />
    </label>
  );
  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 fade-up" onClick={onCancel}>
      <div className="bg-bg border border-line-strong rounded-2xl p-5 flex flex-col gap-4 max-h-full overflow-auto" onClick={(e) => e.stopPropagation()}>
        <div className="text-sm font-medium">Split a sheet into cards</div>
        <div className="flex flex-wrap gap-4">
          {num("Rows", rows, setRows, 1, 12)}{num("Columns", cols, setCols, 1, 12)}{num("Margin %", margin, setMargin, 0, 20, 0.5)}{num("Gap %", gap, setGap, 0, 20, 0.5)}
          <label className="flex items-center gap-2 text-sm text-muted">Start at
            <select value={start} onChange={(e) => setStart(Number(e.target.value))} className="h-8 px-2 rounded-md bg-white/5 border border-line text-fg">
              {faces.map((f, i) => <option key={f.key} value={i}>{f.key}</option>)}
            </select>
          </label>
        </div>
        <div className="relative self-center" style={{ width: PW, height: ph }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={img.src} alt="" className="w-full h-full" />
          {cells().map((c, i) => {
            const t = centreCrop(c.w, c.h, c.x, c.y), f = faces[start + i];
            return (
              <div key={i} className="absolute border border-sky-400/80" style={{ left: c.x * k, top: c.y * k, width: c.w * k, height: c.h * k }}>
                <div className="absolute border-2 border-white" style={{ left: (t.x - c.x) * k, top: (t.y - c.y) * k, width: t.w * k, height: t.h * k }} />
                <span className="absolute top-0.5 left-0.5 px-1 rounded bg-black/70 text-[10px] text-white">{f?.key ?? "unused"}</span>
              </div>
            );
          })}
        </div>
        <p className="text-xs text-faint">Blue: each cell. White: the 5:7 card cut from its centre. Cards are filled in the order shown in the editor.</p>
        <div className="flex gap-2 justify-end">
          <button className="btn-secondary" onClick={onCancel}>Cancel</button>
          <button className="btn-primary" onClick={async () => {
            const out: [string, Blob][] = [];
            for (const [i, c] of cells().entries()) { const f = faces[start + i]; if (f) out.push([f.key, await render(img, centreCrop(c.w, c.h, c.x, c.y))]); }
            onDone(out);
          }}><Icon name="grid_view" size={18} />Save {Math.min(rows * cols, faces.length - start)} cards</button>
        </div>
      </div>
    </div>
  );
}

export function CardEditor() {
  const [deck, setDeck] = useState<ModeId>("merciless");
  const [bust, setBust] = useState(0); // re-fetch images after a save
  const [crop, setCrop] = useState<{ key: string; img: HTMLImageElement } | null>(null);
  const [sheet, setSheet] = useState<HTMLImageElement | null>(null);
  const [note, setNote] = useState("");
  const [over, setOver] = useState<string | null>(null);
  const faces = facesOf(deck);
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
      if (await save(deck, key, await render(img, centreCrop(img.width, img.height)))) ok++;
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
          {MODES.map((d) => (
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

      <ArtDeck.Provider value={deck}>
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
      </ArtDeck.Provider>

      {crop && <Cropper img={crop.img} title={crop.key} onCancel={() => setCrop(null)}
        onSave={async (b) => { await save(deck, crop.key, b); setNote(`Saved ${crop.key}`); setCrop(null); setBust(Date.now()); }} />}
      {sheet && <SheetSplitter img={sheet} faces={faces} onCancel={() => setSheet(null)}
        onDone={async (pairs) => { setSheet(null); for (const [k, b] of pairs) await save(deck, k, b); setBust(Date.now()); setNote(`Saved ${pairs.length} cards from the sheet`); }} />}
    </div>
  );
}
