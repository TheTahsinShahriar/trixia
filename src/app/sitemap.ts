import type { MetadataRoute } from "next";
import { GAMES } from "@/games/registry";

const BASE = "https://trixia-cafe.vercel.app";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: BASE, changeFrequency: "weekly", priority: 1 },
    ...["/games", "/puzzles", "/friends"].map((p) => ({ url: BASE + p, changeFrequency: "weekly" as const, priority: 0.8 })),
    ...GAMES.map((g) => ({ url: `${BASE}/play/${g.id}`, changeFrequency: "monthly" as const, priority: 0.7 })),
  ];
}
