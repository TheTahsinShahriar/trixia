import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    // The API is for the app only. Rooms stay crawlable so chat apps can unfurl invite links;
    // their pages carry noindex instead, which keeps them out of search results.
    rules: { userAgent: "*", allow: "/", disallow: ["/api/"] },
    sitemap: "https://trixia-cafe.vercel.app/sitemap.xml",
  };
}
