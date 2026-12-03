import { AppIcon } from "./appIcon";

// Link-preview card (1200×630) in the app's look: near-black, quiet grid, one accent.
export const OG_SIZE = { width: 1200, height: 630 };
export const SITE = "trixia-cafe.vercel.app";

export function OgCard({ eyebrow, title, subtitle, art }: { eyebrow?: string; title: string; subtitle: string; art?: React.ReactNode }) {
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", background: "#0a0a0a", color: "#ededed", fontFamily: "Geist", position: "relative" }}>
      {/* Faint grid, fading out to the left */}
      <div style={{ position: "absolute", inset: 0, display: "flex",
        backgroundImage: "linear-gradient(rgb(255 255 255 / 0.05) 1px, transparent 1px), linear-gradient(90deg, rgb(255 255 255 / 0.05) 1px, transparent 1px)",
        backgroundSize: "48px 48px" }} />
      <div style={{ position: "absolute", inset: 0, display: "flex", background: "linear-gradient(90deg, #0a0a0a 35%, rgb(10 10 10 / 0.6) 70%, rgb(10 10 10 / 0.2))" }} />
      <div style={{ position: "relative", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "64px 72px", flex: 1 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div style={{ display: "flex", borderRadius: 14, overflow: "hidden" }}><AppIcon size={56} /></div>
          <div style={{ display: "flex", fontSize: 30, fontWeight: 600, letterSpacing: -0.5 }}>Trixia<span style={{ color: "#a1a1a1", fontWeight: 400, marginLeft: 8 }}>Café</span></div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", maxWidth: art ? 640 : 900 }}>
          {eyebrow && <div style={{ display: "flex", fontSize: 26, color: "#3b82f6", marginBottom: 14 }}>{eyebrow}</div>}
          <div style={{ display: "flex", fontSize: title.length > 18 ? 76 : 92, fontWeight: 600, letterSpacing: -3, lineHeight: 1.02 }}>{title}</div>
          <div style={{ display: "flex", fontSize: 32, color: "#a1a1a1", marginTop: 22, lineHeight: 1.3 }}>{subtitle}</div>
        </div>
        <div style={{ display: "flex", fontSize: 24, color: "#6b6b6b" }}>{SITE} · Free, open source, no sign-up</div>
      </div>
      {art && <div style={{ position: "absolute", right: 70, top: 0, bottom: 0, display: "flex", alignItems: "center" }}>{art}</div>}
    </div>
  );
}

let fonts: Promise<{ name: string; data: ArrayBuffer; weight: 400 | 600; style: "normal" }[] | undefined> | null = null;

/** Geist at both weights for the cards. next/og ships Geist Regular only, so SemiBold comes from Google Fonts. */
export function ogFonts() {
  fonts ??= (async () => {
    try {
      const load = async (weight: 400 | 600) => {
        // Without a browser user agent, the CSS API serves TrueType, which next/og can read.
        const css = await (await fetch(`https://fonts.googleapis.com/css2?family=Geist:wght@${weight}`)).text();
        const url = /src: url\((.+?)\) format\('(?:truetype|opentype)'\)/.exec(css)?.[1];
        if (!url) throw new Error("no font url");
        return { name: "Geist", data: await (await fetch(url)).arrayBuffer(), weight, style: "normal" as const };
      };
      return await Promise.all([load(400), load(600)]);
    } catch {
      fonts = null;
      return undefined; // fall back to next/og's built-in font
    }
  })();
  return fonts;
}
