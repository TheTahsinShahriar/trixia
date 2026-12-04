// Exports the built-in Last Card designs as PNG files next to each mode's deck.json (public/cards/last-card/<mode>).
// Needs the dev server running (npm run dev) and Google Chrome. Usage: node scripts/export-cards.mjs [port] [--force]
// Existing images are kept unless you pass --force, so your own artwork is never overwritten.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const port = process.argv.find((a) => /^\d+$/.test(a)) ?? "3000";
const force = process.argv.includes("--force");
const chrome = [
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
].find(existsSync);
if (!chrome) throw new Error("Google Chrome not found");

for (const mode of ["classic", "merciless", "allwild"]) {
  const dir = join("public/cards/last-card", mode);
  const deck = JSON.parse(readFileSync(join(dir, "deck.json"), "utf8"));
  const jobs = [["back", deck.back], ...deck.cards.map((c) => [c.card, c.image])];
  for (const [key, image] of jobs) {
    const out = join(process.cwd(), dir, image);
    if (!force && existsSync(out)) continue;
    execFileSync(chrome, [
      "--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1",
      "--default-background-color=00000000", "--window-size=600,840", "--virtual-time-budget=20000",
      `--screenshot=${out}`, `http://localhost:${port}/dev/cards/render?mode=${mode}&key=${key}`,
    ], { stdio: "ignore" });
    console.log(`${mode}/${image}`);
  }
}
