import { Suspense } from "react";
import type { Metadata } from "next";
import { RoomFromUrl } from "./RoomClient";

export async function generateMetadata({ params }: PageProps<"/room/[code]">): Promise<Metadata> {
  const code = (await params).code.toUpperCase();
  return {
    title: `Join room ${code}`,
    description: "You're invited to play on Trixia Café. Tap the link, pick a name, you're in. No sign-up.",
    // Rooms are private and short-lived: keep them out of search results.
    robots: { index: false, follow: false },
    openGraph: { title: `Join my room · ${code}`, description: "Tap the link, pick a name, you're in. No sign-up." },
    twitter: { card: "summary_large_image", title: `Join my room · ${code}` },
  };
}

export default function Page() {
  return (
    <Suspense fallback={<p className="text-center text-muted mt-24 text-sm">Joining room…</p>}>
      <RoomFromUrl />
    </Suspense>
  );
}
