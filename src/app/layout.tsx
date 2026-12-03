import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Shell } from "@/components/Shell";
import "./globals.css";

const sans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const mono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

const DESCRIPTION = "Free and open-source board games and puzzles. Play the computer, pass and play, or share a room code and play friends online. No ads, no sign-up.";

export const metadata: Metadata = {
  metadataBase: new URL("https://trixia-cafe.vercel.app"),
  title: { default: "Trixia Café: your place, your people, your games", template: "%s · Trixia Café" },
  description: DESCRIPTION,
  applicationName: "Trixia Café",
  category: "games",
  keywords: ["board games", "online board games", "play with friends", "chess", "ludo", "carrom", "checkers", "snakes and ladders", "card game", "puzzles", "multiplayer", "no sign-up", "open source"],
  alternates: { canonical: "/" },
  appleWebApp: { capable: true, title: "Trixia", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
  openGraph: { type: "website", siteName: "Trixia Café", locale: "en_US", url: "/", title: "Trixia Café", description: DESCRIPTION },
  twitter: { card: "summary_large_image", title: "Trixia Café", description: DESCRIPTION },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = { themeColor: "#0a0a0a", viewportFit: "cover" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable} antialiased`}>
      <head>
        {/* Material Symbols Rounded, weight 400 only, both fill states. */}
        {/* eslint-disable-next-line @next/next/no-page-custom-font, @next/next/google-font-display -- block avoids icon names flashing as text */}
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@20..48,400,0..1,0&display=block" />
      </head>
      <body className="font-sans">
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
