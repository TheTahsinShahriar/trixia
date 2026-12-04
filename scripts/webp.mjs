// Runs before `next build`: makes a small WebP next to every PNG artwork in public/cards and public/assets.
// The repo keeps the full-size PNGs (the masters you edit); the deployed site serves these WebPs instead.
// They're build output, so they're gitignored. Cards are scaled to 400px wide, about 2x their largest on-screen size.
import { readdir, stat } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";

const WIDTH = 400;
let made = 0;
async function walk(dir) {
  for (const e of await readdir(dir, { withFileTypes: true }).catch(() => [])) {
    const p = join(dir, e.name);
    if (e.isDirectory()) { await walk(p); continue; }
    if (!e.name.endsWith(".png")) continue;
    const out = p.slice(0, -4) + ".webp";
    const [src, dst] = await Promise.all([stat(p), stat(out).catch(() => null)]);
    if (dst && dst.mtimeMs >= src.mtimeMs) continue;
    await sharp(p).resize({ width: WIDTH, withoutEnlargement: true }).webp({ quality: 85, alphaQuality: 90 }).toFile(out);
    made++;
  }
}
await walk("public/cards");
await walk("public/assets");
console.log(`webp: ${made} made`);
