"use client";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icon";

// Shared image tools for the Maintenance editors: crop to a fixed shape, and split a sheet of pieces.
export type Size = [number, number];
export const CARD: Size = [600, 840];

export const loadImage = (file: Blob) => new Promise<HTMLImageElement>((res, rej) => {
  const img = new Image();
  img.onload = () => res(img); img.onerror = rej;
  img.src = URL.createObjectURL(file);
});

/** Draw part of an image into a 5:7 canvas. `crop` is the source rectangle in image pixels. */
export function render(img: CanvasImageSource, crop: { x: number; y: number; w: number; h: number }, [W, H]: Size = CARD) {
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  g.drawImage(img, crop.x, crop.y, crop.w, crop.h, 0, 0, W, H);
  return new Promise<Blob>((res) => c.toBlob((b) => res(b!), "image/png"));
}
/** The largest W:H rectangle centred in a w×h area. */
export function centreCrop(w: number, h: number, x0 = 0, y0 = 0, [W, H]: Size = CARD) {
  const cw = Math.min(w, (h * W) / H), ch = (cw * H) / W;
  return { x: x0 + (w - cw) / 2, y: y0 + (h - ch) / 2, w: cw, h: ch };
}

/** Pick the framing: drag to move, scroll or use the slider to zoom. The frame is always the card's 5:7 shape. */
/** `onOwnShape`: offered when the image's shape differs from `size`; saves the whole image uncropped. */
/** The image turned a quarter turn (dir 1 = clockwise, -1 = anticlockwise). */
function rotate(img: HTMLImageElement, dir: 1 | -1) {
  const c = document.createElement("canvas");
  c.width = img.height; c.height = img.width;
  const g = c.getContext("2d")!;
  g.translate(c.width / 2, c.height / 2);
  g.rotate((dir * Math.PI) / 2);
  g.drawImage(img, -img.width / 2, -img.height / 2);
  return new Promise<HTMLImageElement>((res) => c.toBlob((b) => loadImage(b!).then(res), "image/png"));
}

export function Cropper({ img: original, title, onSave, onCancel, onOwnShape, size = CARD }: { img: HTMLImageElement; title: string; onSave: (b: Blob) => void; onCancel: () => void; onOwnShape?: (b: Blob, shape: Size) => void; size?: Size }) {
  const [img, setImg] = useState(original);
  const turn = async (dir: 1 | -1) => { setImg(await rotate(img, dir)); setZoom(1); setPos({ x: 0, y: 0 }); };
  const FW = 300, FH = Math.round((300 * size[1]) / size[0]);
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
          <button onClick={() => turn(-1)} aria-label="Rotate left" title="Rotate left" className="w-8 h-8 rounded-md hover:bg-white/10 hover:text-fg flex items-center justify-center"><Icon name="rotate_left" size={18} /></button>
          <button onClick={() => turn(1)} aria-label="Rotate right" title="Rotate right" className="w-8 h-8 rounded-md hover:bg-white/10 hover:text-fg flex items-center justify-center mr-1"><Icon name="rotate_right" size={18} /></button>
          <Icon name="zoom_out" size={18} />
          <input type="range" min={1} max={4} step={0.01} value={zoom} onChange={(e) => setZ(Number(e.target.value))} className="flex-1 accent-white" aria-label="Zoom" />
          <Icon name="zoom_in" size={18} />
        </div>
        <div className="text-xs text-faint">{img.width}×{img.height} · drag to move, scroll to zoom</div>
        <div className="flex gap-2">
          <button className="btn-secondary" onClick={onCancel}>Cancel</button>
          {onOwnShape && Math.abs(img.width / img.height - size[0] / size[1]) > 0.01 && (
            <button className="btn-secondary" title="Every card in this deck takes this shape" onClick={async () => {
              const w = 600, h = Math.round((600 * img.height) / img.width);
              onOwnShape(await render(img, { x: 0, y: 0, w: img.width, h: img.height }, [w, h]), [img.width, img.height]);
            }}><Icon name="aspect_ratio" size={18} />Use this image&apos;s shape for the whole deck</button>
          )}
          <button className="btn-primary" onClick={async () => onSave(await render(img, crop(), size))}><Icon name="check" size={18} />Save</button>
        </div>
      </div>
    </div>
  );
}

/** Split one image holding a grid of cards into separate cards, saved in order starting at a chosen card. */
export function SheetSplitter({ img, faces, onDone, onCancel, size = CARD }: { img: HTMLImageElement; faces: { key: string }[]; onDone: (pairs: [string, Blob][]) => void; onCancel: () => void; size?: Size }) {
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
            const t = centreCrop(c.w, c.h, c.x, c.y, size), f = faces[start + i];
            return (
              <div key={i} className="absolute border border-sky-400/80" style={{ left: c.x * k, top: c.y * k, width: c.w * k, height: c.h * k }}>
                <div className="absolute border-2 border-white" style={{ left: (t.x - c.x) * k, top: (t.y - c.y) * k, width: t.w * k, height: t.h * k }} />
                <span className="absolute top-0.5 left-0.5 px-1 rounded bg-black/70 text-[10px] text-white">{f?.key ?? "unused"}</span>
              </div>
            );
          })}
        </div>
        <p className="text-xs text-faint">Blue: each cell. White: the piece cut from its centre. Cards are filled in the order shown in the editor.</p>
        <div className="flex gap-2 justify-end">
          <button className="btn-secondary" onClick={onCancel}>Cancel</button>
          <button className="btn-primary" onClick={async () => {
            const out: [string, Blob][] = [];
            for (const [i, c] of cells().entries()) { const f = faces[start + i]; if (f) out.push([f.key, await render(img, centreCrop(c.w, c.h, c.x, c.y, size), size)]); }
            onDone(out);
          }}><Icon name="grid_view" size={18} />Save {Math.min(rows * cols, faces.length - start)} cards</button>
        </div>
      </div>
    </div>
  );
}

