import { readFile, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

// Dev server only: the /dev/cards editor saves card images and counts into public/cards/last-card/<mode>,
// updating that mode's deck.json. In a production build this route answers 404, so the live site can't write files.
const ROOT = join(process.cwd(), "public", "cards", "last-card");
const MODES = ["classic", "merciless", "allwild"];
const KEY = /^[a-z]+-[a-z0-9]+$/;
type DeckFile = { aspect?: number[]; back: string; cards: { card: string; count: number; image: string }[] };

const off = () => new Response("Not found", { status: 404 });
const bad = () => new Response("Bad request", { status: 400 });
const deckPath = (mode: string) => join(ROOT, mode, "deck.json");
const readDeck = async (mode: string): Promise<DeckFile> => JSON.parse(await readFile(deckPath(mode), "utf8"));
// One card per line, so the file stays easy to read and edit by hand.
const writeDeck = (mode: string, d: DeckFile) => writeFile(deckPath(mode),
  `{\n${d.aspect ? `  "aspect": [${d.aspect.join(", ")}],\n` : ""}  "back": ${JSON.stringify(d.back)},\n  "cards": [\n${d.cards.map((c) => `    {"card": ${JSON.stringify(c.card)}, "count": ${c.count}, "image": ${JSON.stringify(c.image)}}`).join(",\n")}\n  ]\n}\n`);

/** Save an image: form fields mode, key (a card name or "back") and file (PNG). */
export async function POST(req: Request) {
  if (process.env.NODE_ENV !== "development") return off();
  const form = await req.formData();
  const mode = String(form.get("mode")), key = String(form.get("key")), file = form.get("file");
  if (!MODES.includes(mode) || !(key === "back" || KEY.test(key)) || !(file instanceof Blob)) return bad();
  const d = await readDeck(mode);
  const entry = d.cards.find((c) => c.card === key);
  if (key !== "back" && !entry) return bad();
  const name = `${key}.png`;
  await writeFile(join(ROOT, mode, name), Buffer.from(await file.arrayBuffer()));
  if (key === "back") d.back = name; else entry!.image = name;
  // A new card shape for the whole deck (from "Use this image's shape"), stored reduced, e.g. [2, 3].
  const aspect = String(form.get("aspect") ?? "").split(",").map(Number);
  if (aspect.length === 2 && aspect.every((n) => Number.isInteger(n) && n > 0)) {
    const g = (a: number, b: number): number => (b ? g(b, a % b) : a), k = g(aspect[0], aspect[1]);
    d.aspect = [aspect[0] / k, aspect[1] / k];
  }
  await writeDeck(mode, d);
  return Response.json({ ok: true });
}

/** Change how many copies of a card are in the deck: JSON { mode, key, count }. */
export async function PATCH(req: Request) {
  if (process.env.NODE_ENV !== "development") return off();
  const { mode, key, count } = await req.json();
  if (!MODES.includes(mode) || !KEY.test(key) || !Number.isInteger(count) || count < 0 || count > 50) return bad();
  const d = await readDeck(mode);
  const entry = d.cards.find((c) => c.card === key);
  if (!entry) return bad();
  entry.count = count;
  await writeDeck(mode, d);
  return Response.json({ ok: true });
}

/** Replace a card's image with a fresh render of the built-in drawing at the deck's current shape: JSON { mode, key }. */
export async function DELETE(req: Request) {
  if (process.env.NODE_ENV !== "development") return off();
  const { mode, key } = await req.json();
  if (!MODES.includes(mode) || !(key === "back" || KEY.test(key))) return bad();
  const d = await readDeck(mode);
  const image = key === "back" ? d.back : d.cards.find((c) => c.card === key)?.image;
  if (image) await unlink(join(ROOT, mode, image)).catch(() => {});
  const port = new URL(req.url).port || "3000";
  // If the render fails, the game still falls back to drawing the card itself.
  await promisify(execFile)(process.execPath, ["scripts/export-cards.mjs", port, `--only=${mode}:${key}`], { cwd: process.cwd(), timeout: 60_000 }).catch(() => {});
  return Response.json({ ok: true });
}
