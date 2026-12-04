import Link from "next/link";
import { Footer } from "@/components/Footer";
import { JoinRoom } from "@/components/JoinRoom";
import { Icon } from "@/components/Icon";

export const metadata = { title: "Play with friends", description: "Create a private room, share the code and play with up to 9 friends. Chat, poke and switch games without re-pairing.", alternates: { canonical: "/friends" } };

const STEPS = [
  ["Create a room", "You get a private 5-letter code. There's no lobby and no public list."],
  ["Share the code", "Friends type it in or open your invite link. Up to 10 people per room."],
  ["Play anything", "The host picks a game, and can switch games without anyone re-pairing."],
];

export default function Page() {
  return (
    <>
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 sm:py-20 flex flex-col items-center text-center gap-8">
      <div className="flex flex-col gap-3">
        <span className="label">Friends</span>
        <h1 className="text-4xl sm:text-5xl font-semibold tracking-[-0.03em]">Play with friends</h1>
        <p className="text-muted max-w-md mx-auto">No accounts. Rooms expire after 2 hours of inactivity, and a refresh keeps your seat.</p>
      </div>
      <div className="w-full max-w-md"><JoinRoom /></div>
      <Link href="/local" className="group flex items-center gap-3 text-sm text-muted hover:text-fg transition-colors">
        <Icon name="wifi_tethering" size={20} />No internet? Play nearby over Wi-Fi or a hotspot
        <Icon name="arrow_forward" size={16} className="group-hover:translate-x-0.5 transition-transform" />
      </Link>
      <ol className="grid sm:grid-cols-3 gap-8 w-full text-left mt-8 pt-8 border-t border-line">
        {STEPS.map(([t, d], i) => (
          <li key={t} className="flex flex-col gap-1.5">
            <span className="font-mono text-xs text-faint">0{i + 1}</span>
            <span className="font-medium">{t}</span>
            <span className="text-sm text-muted">{d}</span>
          </li>
        ))}
      </ol>
    </div>
      <Footer />
    </>
  );
}
