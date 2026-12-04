"use client";
import { useRef, useState, type ReactNode } from "react";
import { Icon } from "@/components/Icon";
import { useAssetSet, setManifest } from "@/lib/assets";
import { PlayingCard, cardArtKey } from "@/components/PlayingCard";
import { FlipCard, FLIP_FACES } from "@/games/flip";
import { Die, LUDO_KEYS } from "@/games/ludo";
import { PIECE_KEYS } from "@/games/chess";
import { CARD, Cropper, SheetSplitter, centreCrop, loadImage, render, type Size } from "../AssetTools";

// Generic artwork editor for every game's replaceable pieces (dev server only).
// Each set lists its pieces with the built-in drawing as a preview; drop an image on one to crop and save it.
type Item = { key: string; preview: ReactNode };
type AssetSet = { id: string; name: string; desc: string; size: Size; items: Item[] };

const GLYPHS: Record<string, string> = { K: "♚", Q: "♛", R: "♜", B: "♝", N: "♞", P: "♟" };
const TOKEN_COLORS: Record<string, string> = { red: "#dc5350", green: "#3a9f6f", yellow: "#e9a93c", blue: "#4b6fd6" };

export const SETS: AssetSet[] = [
  {
    id: "flip-cards", name: "Flip cards", desc: "Both sides of every card in Last Card's Flip mode.", size: CARD,
    items: FLIP_FACES.map(({ key, face, side }) => ({ key, preview: <FlipCard face={face} side={side} /> })),
  },
  {
    id: "playing-cards", name: "Playing cards", desc: "The standard deck: Crazy Eights, Go Fish, Hearts, Spades, Gin Rummy and Cribbage.", size: CARD,
    items: [undefined, ...Array.from({ length: 52 }, (_, i) => i)].map((id) => ({ key: cardArtKey(id), preview: <PlayingCard id={id} /> })),
  },
  {
    id: "chess-pieces", name: "Chess pieces", desc: "Square images, ideally with a transparent background.", size: [512, 512],
    items: PIECE_KEYS.map((k) => ({ key: k, preview: (
      <span className={`w-full h-full flex items-center justify-center text-[56px] leading-none rounded-lg ${k[0] === "w" ? "bg-[#c6ced7] text-white [-webkit-text-stroke:1.5px_#1f2328]" : "bg-[#7d8b99] text-[#1f2328]"}`}>{GLYPHS[k[1]]}</span>
    ) })),
  },
  {
    id: "ludo", name: "Ludo", desc: "Tokens, die faces and the board. Tokens and dice look best with a transparent background.", size: [512, 512],
    items: LUDO_KEYS.map((k) => ({ key: k, preview:
      k.startsWith("die-") ? <Die value={Number(k.slice(4))} rolling={false} color="#8b939c" size="w-full h-full" />
      : k.startsWith("token-") ? <span className="w-full h-full flex items-center justify-center"><span className="w-1/2 h-1/2 rounded-full border-4 border-white" style={{ background: TOKEN_COLORS[k.slice(6)] }} /></span>
      : <span className="w-full h-full rounded-lg bg-[#efede7] flex items-center justify-center text-[#1f2328] text-xs">Board</span>,
    })),
  },
];

async function save(set: string, key: string, blob: Blob) {
  const f = new FormData();
  f.set("set", set); f.set("key", key); f.set("file", blob, `${key}.png`);
  const r = await fetch("/dev/assets/save", { method: "POST", body: f });
  if (r.ok) setManifest(set, await r.json());
  return r.ok;
}
async function remove(set: string, key: string) {
  const r = await fetch("/dev/assets/save", { method: "DELETE", body: JSON.stringify({ set, key }) });
  if (r.ok) setManifest(set, await r.json());
}

/** `only`: show just one set with no tabs (the Last Card editor embeds the Flip cards this way). */
export function AssetEditor({ only }: { only?: string } = {}) {
  const [setId, setSetId] = useState(only ?? SETS.find((s) => s.id !== "flip-cards")!.id);
  const set = SETS.find((s) => s.id === setId)!;
  const art = useAssetSet(set.id);
  const [crop, setCrop] = useState<{ key: string; img: HTMLImageElement } | null>(null);
  const [sheet, setSheet] = useState<HTMLImageElement | null>(null);
  const [note, setNote] = useState("");
  const [over, setOver] = useState<string | null>(null);
  const pick = useRef<HTMLInputElement>(null), pickSheet = useRef<HTMLInputElement>(null), target = useRef<string | null>(null);
  const keys = new Set(set.items.map((i) => i.key.toLowerCase()));
  const [w, h] = set.size, tileW = 96;

  // Files named after a piece ("AS.png", "light-red-7.png", "wK.png") are centre-cropped and saved.
  const bulk = async (files: File[]) => {
    let ok = 0;
    const skipped: string[] = [];
    for (const f of files) {
      const name = f.name.replace(/\.[^.]+$/, "");
      const key = set.items.find((i) => i.key.toLowerCase() === name.toLowerCase())?.key;
      if (!key || !keys.has(key.toLowerCase())) { skipped.push(f.name); continue; }
      const img = await loadImage(f);
      if (await save(set.id, key, await render(img, centreCrop(img.width, img.height, 0, 0, set.size), set.size))) ok++;
    }
    setNote(`Saved ${ok}${skipped.length ? `. Not a piece name: ${skipped.join(", ")}` : ""}`);
  };

  return (
    <div className={`flex flex-col gap-6 ${only ? "" : "max-w-6xl mx-auto px-6 py-10"}`}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => { e.preventDefault(); const fs = [...e.dataTransfer.files].filter((f) => f.type.startsWith("image/")); if (fs.length) bulk(fs); }}>
      <div className={only ? "hidden" : ""}>
        <h1 className="text-2xl font-semibold tracking-tight">Game artwork</h1>
        <p className="text-muted text-sm mt-1 max-w-2xl">
          {set.desc} Drop an image on a piece to crop and save it, or drop a batch anywhere with files named after the pieces. Saved to{" "}
          <code className="text-fg">public/assets/{set.id}</code> at {w}×{h}; commit to ship. Anything without an image keeps its built-in look.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className={`flex flex-wrap rounded-lg border border-line overflow-hidden ${only ? "hidden" : ""}`}>
          {SETS.filter((s) => s.id !== "flip-cards").map((s) => (
            <button key={s.id} onClick={() => setSetId(s.id)} className={`h-9 px-3.5 text-sm ${s.id === setId ? "bg-white text-black" : "text-muted hover:bg-white/5"}`}>{s.name}</button>
          ))}
        </div>
        <button className="btn-secondary" onClick={() => pickSheet.current?.click()}><Icon name="grid_on" size={18} />Split a sheet</button>
        {note && <span key={note} className="text-sm text-muted fade-up">{note}</span>}
      </div>

      <input ref={pick} type="file" accept="image/*" hidden onChange={async (e) => {
        const f = e.target.files?.[0]; e.target.value = "";
        if (f && target.current) setCrop({ key: target.current, img: await loadImage(f) });
      }} />
      <input ref={pickSheet} type="file" accept="image/*" hidden onChange={async (e) => {
        const f = e.target.files?.[0]; e.target.value = "";
        if (f) setSheet(await loadImage(f));
      }} />

      <div className="grid grid-cols-[repeat(auto-fill,minmax(110px,1fr))] gap-x-3 gap-y-5" style={{ ["--cw" as string]: `${tileW}px` }}>
        {set.items.map((it) => (
          <div key={it.key} className="flex flex-col items-center gap-1.5 group">
            <button onClick={() => { target.current = it.key; pick.current?.click(); }}
              onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); setOver(it.key); }} onDragLeave={() => setOver(null)}
              onDrop={async (e) => {
                e.preventDefault(); e.stopPropagation(); setOver(null);
                const file = [...e.dataTransfer.files].find((x) => x.type.startsWith("image/"));
                if (file) setCrop({ key: it.key, img: await loadImage(file) });
              }}
              className={`relative flex items-center justify-center rounded-[12px] transition-transform ${over === it.key ? "scale-105 ring-2 ring-sky-400" : "hover:-translate-y-1"}`}
              style={{ width: tileW, height: (tileW * h) / w }}>
              {art[it.key]
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={art[it.key]} alt="" className="w-full h-full object-contain rounded-[10px]" />
                : it.preview}
              <span className="absolute inset-0 rounded-[10px] bg-black/55 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"><Icon name="upload" /></span>
            </button>
            <code className="text-[11px] text-faint">{it.key}</code>
            {art[it.key] && <button onClick={() => remove(set.id, it.key)} className="text-[11px] text-faint hover:text-fg opacity-0 group-hover:opacity-100 transition-opacity">Use built-in</button>}
          </div>
        ))}
      </div>

      {crop && <Cropper img={crop.img} title={crop.key} size={set.size} onCancel={() => setCrop(null)}
        onSave={async (b) => { await save(set.id, crop.key, b); setNote(`Saved ${crop.key}`); setCrop(null); }} />}
      {sheet && <SheetSplitter img={sheet} faces={set.items} size={set.size} onCancel={() => setSheet(null)}
        onDone={async (pairs) => { setSheet(null); for (const [k, b] of pairs) await save(set.id, k, b); setNote(`Saved ${pairs.length} from the sheet`); }} />}
    </div>
  );
}
