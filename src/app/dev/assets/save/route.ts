import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";

// Dev server only: saves game artwork from Maintenance into public/assets/<set>/<key>.png and keeps
// public/assets/<set>/manifest.json up to date. In a production build this route answers 404.
const ROOT = join(process.cwd(), "public", "assets");
const NAME = /^[a-zA-Z0-9-]+$/;
const off = () => new Response("Not found", { status: 404 });
const bad = () => new Response("Bad request", { status: 400 });

async function manifest(set: string): Promise<Record<string, number>> {
  try { return JSON.parse(await readFile(join(ROOT, set, "manifest.json"), "utf8")); } catch { return {}; }
}
const writeManifest = (set: string, m: Record<string, number>) => writeFile(join(ROOT, set, "manifest.json"), JSON.stringify(m, null, 2) + "\n");

export async function POST(req: Request) {
  if (process.env.NODE_ENV !== "development") return off();
  const form = await req.formData();
  const set = String(form.get("set")), key = String(form.get("key")), file = form.get("file");
  if (!NAME.test(set) || !NAME.test(key) || !(file instanceof Blob)) return bad();
  await mkdir(join(ROOT, set), { recursive: true });
  await writeFile(join(ROOT, set, `${key}.png`), Buffer.from(await file.arrayBuffer()));
  const m = await manifest(set);
  m[key] = Date.now();
  await writeManifest(set, m);
  return Response.json(m);
}

export async function DELETE(req: Request) {
  if (process.env.NODE_ENV !== "development") return off();
  const { set, key } = await req.json();
  if (!NAME.test(set) || !NAME.test(key)) return bad();
  await unlink(join(ROOT, set, `${key}.png`)).catch(() => {});
  const m = await manifest(set);
  delete m[key];
  await mkdir(join(ROOT, set), { recursive: true });
  await writeManifest(set, m);
  return Response.json(m);
}
