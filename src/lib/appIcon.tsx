// The Trixia mark on a dark tile, drawn with plain divs so next/og can render it to PNG.
export function AppIcon({ size, padded = false }: { size: number; padded?: boolean }) {
  const pad = padded ? size * 0.2 : size * 0.16; // maskable icons need a wider safe zone
  const cell = (size - pad * 2) * 0.44, gap = (size - pad * 2) * 0.12, r = cell * 0.22, ring = Math.max(2, cell * 0.16);
  const box = (x: number, y: number, style: React.CSSProperties) => (
    <div style={{ position: "absolute", left: pad + x * (cell + gap), top: pad + y * (cell + gap), width: cell, height: cell, ...style }} />
  );
  return (
    <div style={{ width: size, height: size, background: "#0a0a0a", position: "relative", display: "flex" }}>
      {box(0, 0, { background: "#ededed", borderRadius: r })}
      {box(1, 0, { border: `${ring}px solid #ededed`, borderRadius: cell })}
      {box(0, 1, { border: `${ring}px solid #ededed`, borderRadius: cell })}
      {box(1, 1, { background: "#3b82f6", borderRadius: r })}
    </div>
  );
}
