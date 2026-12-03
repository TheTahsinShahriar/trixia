import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { GAMES, gameMeta } from "@/games/registry";
import { PlayClient } from "./PlayClient";

export const generateStaticParams = () => GAMES.map((g) => ({ id: g.id }));

export async function generateMetadata({ params }: PageProps<"/play/[id]">): Promise<Metadata> {
  const g = gameMeta((await params).id);
  if (!g) return { title: "Game" };
  const how = g.kind === "puzzle" ? "Free in your browser, no sign-up." : "Against the computer, on one device, or online with friends. Free, no sign-up.";
  const description = `${g.name}: ${g.tagline}. ${how}`;
  return {
    title: `Play ${g.name} online`,
    description,
    alternates: { canonical: `/play/${g.id}` },
    openGraph: { title: `${g.name} · Trixia Café`, description, url: `/play/${g.id}` },
    twitter: { card: "summary_large_image", title: `${g.name} · Trixia Café`, description },
  };
}

// The game id is URL data, so it's read inside Suspense: the page shell stays shared and navigations stay instant.
async function Game({ params }: { params: PageProps<"/play/[id]">["params"] }) {
  const g = gameMeta((await params).id);
  if (!g) notFound();
  return <PlayClient id={g.id} />;
}

export default function Page({ params }: PageProps<"/play/[id]">) {
  return (
    <Suspense fallback={<div className="max-w-6xl mx-auto px-3 sm:px-6 py-4 sm:py-6"><div className="h-5 w-40 rounded bg-white/[0.04]" /></div>}>
      <Game params={params} />
    </Suspense>
  );
}
