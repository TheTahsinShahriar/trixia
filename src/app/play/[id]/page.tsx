import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { GAMES, gameMeta } from "@/games/registry";
import { PlayClient } from "./PlayClient";

export const generateStaticParams = () => GAMES.map((g) => ({ id: g.id }));

export async function generateMetadata({ params }: PageProps<"/play/[id]">): Promise<Metadata> {
  const g = gameMeta((await params).id);
  return { title: g ? `Play ${g.name} online` : "Game" };
}

export default async function Page({ params }: PageProps<"/play/[id]">) {
  const g = gameMeta((await params).id);
  if (!g) notFound();
  return <PlayClient id={g.id} />;
}
