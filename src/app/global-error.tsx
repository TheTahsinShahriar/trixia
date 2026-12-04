"use client";
// Last-resort error page: replaces the whole document, so it carries its own styles (global CSS doesn't load here).
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100dvh", display: "grid", placeItems: "center", background: "#0a0a0a", color: "#ededed", fontFamily: "system-ui, sans-serif", textAlign: "center", padding: 24 }}>
        <title>Something went wrong · Trixia Café</title>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 20, maxWidth: 420 }}>
          <div style={{ fontSize: 56 }} aria-hidden>🎲</div>
          <h1 style={{ margin: 0, fontSize: 28, fontWeight: 600, letterSpacing: "-0.03em" }}>The café tripped over</h1>
          <p style={{ margin: 0, color: "#a1a1a1", lineHeight: 1.5 }}>Something broke while loading Trixia Café. Your saved games are safe on this device.</p>
          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={() => retry()} style={{ height: 40, padding: "0 18px", borderRadius: 8, border: 0, background: "#ededed", color: "#0a0a0a", fontWeight: 500, cursor: "pointer" }}>Try again</button>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a full reload is the point after a crash */}
            <a href="/" style={{ height: 40, padding: "0 18px", borderRadius: 8, border: "1px solid #2e2e2e", color: "#ededed", display: "inline-flex", alignItems: "center", textDecoration: "none" }}>Home</a>
          </div>
        </div>
      </body>
    </html>
  );
}
