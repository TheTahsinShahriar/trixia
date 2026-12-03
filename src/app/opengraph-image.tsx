import { ImageResponse } from "next/og";
import { OgCard, OG_SIZE, ogFonts } from "@/lib/og";
import { GAMES } from "@/games/registry";

export const alt = "Trixia Café: your place, your people, your games";
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image() {
  const count = GAMES.length;
  return new ImageResponse(
    <OgCard title="Your place. Your people. Your games." subtitle={`${count} board games, card games and puzzles. Play the computer, pass and play, or share a room code with friends.`} />,
    { ...size, fonts: await ogFonts() },
  );
}
