import { readFileSync } from "node:fs";
import { join } from "node:path";

// The word games' dictionary: everyday English from SCOWL (the MIT-licensed `wordlist-english` package), up to
// size 50, so obscure entries like EAN don't count. American and British spellings both. Plain letters only.
// Two-letter words are a hand-picked list, since the source includes abbreviations like "cs".
const LEVELS = [10, 20, 35, 40, 50];
const TWO = new Set("ad ah am an as at ax be by do eh go ha he hi ho id if in is it ma me my no of oh ok on or ow ox pa so to uh um up us we ya ye yo".split(" "));

export function GET() {
  const dir = join(process.cwd(), "node_modules/wordlist-english");
  const words = new Set<string>();
  for (const level of LEVELS)
    for (const variant of ["english", "american", "british"])
      for (const w of JSON.parse(readFileSync(join(dir, `${variant}-words-${level}.json`), "utf8")) as string[])
        if (/^[a-z]{3,15}$/.test(w) || TWO.has(w)) words.add(w);
  return new Response([...words].join("\n"), {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=31536000, immutable" },
  });
}
