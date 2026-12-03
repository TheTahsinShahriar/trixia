import { ImageResponse } from "next/og";
import { OgCard, OG_SIZE, ogFonts } from "@/lib/og";

export const alt = "You're invited to a game room on Trixia Café";
export const size = OG_SIZE;
export const contentType = "image/png";

// Shared invite links unfurl as "come play" with the room code spelled out in tiles.
export default async function Image({ params }: { params: Promise<{ code: string }> }) {
  const code = (await params).code.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5);
  return new ImageResponse(
    <OgCard eyebrow="You're invited" title="Come play with me" subtitle="Tap the link, pick a name, you're in. No sign-up."
      art={<div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 20 }}>
        <div style={{ display: "flex", fontSize: 24, color: "#a1a1a1" }}>Room code</div>
        <div style={{ display: "flex", gap: 12 }}>
          {code.split("").map((ch, i) => (
            <div key={i} style={{ display: "flex", width: 76, height: 96, borderRadius: 16, background: "#171717", border: "1px solid rgb(255 255 255 / 0.16)", alignItems: "center", justifyContent: "center", fontSize: 56, fontWeight: 600, color: i === code.length - 1 ? "#3b82f6" : "#ededed" }}>{ch}</div>
          ))}
        </div>
      </div>} />,
    { ...size, fonts: await ogFonts() },
  );
}
