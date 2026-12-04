import { ImageResponse } from "next/og";
import { OgCard, OG_SIZE, ogFonts } from "@/lib/og";
import { GAMES, gameMeta, groupOf } from "@/games/registry";
import { GameIcon } from "@/components/GameIcon";

export const alt = "A game on Trixia Café";
export const size = OG_SIZE;
export const contentType = "image/png";
export const generateStaticParams = () => GAMES.map((g) => ({ id: g.id }));

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const g = gameMeta((await params).id);
  const players = g?.players ? (g.players[0] === g.players[1] ? `${g.players[0]} players` : `${g.players[0]} to ${g.players[1]} players`) : "Puzzle";
  return new ImageResponse(
    <OgCard eyebrow={!g || g.kind === "puzzle" ? "Puzzle" : `${{ strategy: "Strategy game", family: "Family game", sports: "Sports game", card: "Card game", paper: "Pen and paper", dice: "Dice game", puzzle: "Puzzle" }[groupOf(g)]} · ${players}`} title={g?.name ?? "Trixia Café"} subtitle={g?.tagline ?? ""}
      art={g && <div style={{ display: "flex", width: 380, height: 380, borderRadius: 48, background: "#171717", border: "1px solid rgb(255 255 255 / 0.12)", alignItems: "center", justifyContent: "center", color: "#ededed" }}>
        <GameIcon id={g.id} size={230} />
      </div>} />,
    { ...size, fonts: await ogFonts() },
  );
}
