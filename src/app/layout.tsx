import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import { Header } from "@/components/Header";
import "./globals.css";

const geist = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Trixia: classic games with friends", template: "%s · Trixia" },
  description: "Free, open-source board games and puzzles. Play against the computer or friends with a room code. No ads, no sign-up.",
};

export const viewport: Viewport = { themeColor: "#020617" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geist.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-slate-950 text-slate-100 font-sans">
        <Header />
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 py-8">{children}</main>
        <footer className="text-center text-xs text-slate-500 py-6">
          Trixia is open source · <a className="underline" href="https://github.com/TheTahsinShahriar/trixia">GitHub</a>
        </footer>
      </body>
    </html>
  );
}
