import { readFileSync } from "node:fs";
import { join } from "node:path";

// The word game's dictionary (the MIT-licensed `word-list` package), trimmed to playable words:
// 2 to 15 plain letters. Read synchronously, so it's prerendered at build and served as a static file.
export function GET() {
  const words = readFileSync(join(process.cwd(), "node_modules/word-list/words.txt"), "utf8")
    .split("\n")
    .filter((w) => /^[a-z]{2,15}$/.test(w));
  return new Response(words.join("\n"), {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=31536000, immutable" },
  });
}
