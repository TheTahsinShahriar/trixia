"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { GAMES, GROUPS, gamesIn } from "@/games/registry";
import { useProfile } from "@/lib/profile";
import { GameIcon } from "./GameIcon";
import { Avatar } from "./Avatar";
import { Suspense, useEffect } from "react";
import { Logo } from "./Logo";

import { Icon } from "./Icon";

export const levelOf = (xp: number) => Math.floor(Math.sqrt(xp / 50)) + 1;

function Item({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link href={href} aria-current={active ? "page" : undefined}
      className={`relative flex items-center gap-3 h-9 pl-3 pr-2 rounded-lg text-[14px] transition-colors ${active ? "bg-white/[0.06] text-fg" : "text-muted hover:text-fg hover:bg-white/[0.03]"}`}>
      {active && <span className="absolute left-0 top-2 bottom-2 w-[2px] rounded-full bg-fg" />}
      {children}
    </Link>
  );
}

function Group({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      {title && <div className="label px-3 pb-2">{title}</div>}
      {children}
    </div>
  );
}

function Sidebar() {
  const path = usePathname();
  const [p] = useProfile();
  const level = levelOf(p.xp), floor = 50 * (level - 1) ** 2, next = 50 * level ** 2;
  return (
    <aside className="hidden lg:flex fixed inset-y-0 left-0 w-64 flex-col border-r border-line bg-bg z-30">
      <Link href="/" className="h-16 px-6 flex items-center gap-2.5 shrink-0">
        <Logo className="w-[22px] h-[22px]" />
        <span className="font-semibold tracking-tight text-[15px]">Trixia <span className="text-muted font-normal">Café</span></span>
      </Link>
      <nav className="flex-1 overflow-y-auto px-3 pt-2 pb-6 flex flex-col gap-7">
        <Group>
          <Item href="/" active={path === "/"}><Icon name="home" size={20} fill={path === "/"} /> Home</Item>
          <Item href="/online" active={path === "/online" || path.startsWith("/room")}><Icon name="public" size={20} /> Play online</Item>
          <Item href="/profile" active={path === "/profile"}><Icon name="person" size={20} fill={path === "/profile"} /> Profile</Item>
          {/* Developer tools: only exists while running the dev server. */}
          {process.env.NODE_ENV === "development" && <Item href="/dev" active={path.startsWith("/dev")}><Icon name="build" size={20} fill={path.startsWith("/dev")} /> Maintenance</Item>}
        </Group>
        {GROUPS.map((grp) => (
          <Group key={grp.id} title={grp.title}>
            {gamesIn(grp.id).map((g) => (
              <Item key={g.id} href={`/play/${g.id}`} active={path === `/play/${g.id}`}>
                <GameIcon id={g.id} size={18} className="shrink-0" />
                {g.name}
              </Item>
            ))}
          </Group>
        ))}
      </nav>
      <div className="p-3 border-t border-line shrink-0">
        <Link href="/profile" className="flex items-center gap-3 p-2 rounded-lg hover:bg-white/[0.03] transition-colors">
          <Avatar name={p.nickname || "Guest"} size={34} />
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-sm font-medium truncate">{p.nickname || "Guest"}</span>
              <span className="text-xs text-faint shrink-0">Level {level}</span>
            </div>
            <div className="mt-1.5 h-1 rounded-full bg-white/[0.07] overflow-hidden">
              <div className="h-full bg-fg/80 rounded-full transition-all" style={{ width: `${((p.xp - floor) / (next - floor)) * 100}%` }} />
            </div>
          </div>
        </Link>
      </div>
    </aside>
  );
}

function MobileTop() {
  const [p] = useProfile();
  return (
    <header className="lg:hidden sticky top-0 z-30 h-14 px-4 flex items-center border-b border-line bg-bg/80 backdrop-blur-md">
      <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight"><Logo className="w-5 h-5" /> Trixia</Link>
      <span className="ml-auto text-xs text-muted flex items-center gap-1">Level {levelOf(p.xp)} · <Icon name="paid" size={16} className="text-amber-400" fill /> {p.coins}</span>
    </header>
  );
}

function MobileTabs() {
  const path = usePathname();
  const tabs = [
    { href: "/", label: "Home", icon: "home", on: path === "/" },
    { href: "/games", label: "Games", icon: "grid_view", on: path === "/games" || (path.startsWith("/play/") && GAMES.find((g) => path.endsWith(g.id))?.kind === "versus") },
    { href: "/puzzles", label: "Puzzles", icon: "extension", on: path === "/puzzles" || (path.startsWith("/play/") && GAMES.find((g) => path.endsWith(g.id))?.kind === "puzzle") },
    { href: "/online", label: "Online", icon: "public", on: path === "/online" || path.startsWith("/room") },
    { href: "/profile", label: "Profile", icon: "account_circle", on: path === "/profile" },
  ];
  return (
    <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-line bg-bg/90 backdrop-blur-md pb-[env(safe-area-inset-bottom)]">
      <div className="grid grid-cols-5 h-16">
        {tabs.map((t) => (
          <Link key={t.href} href={t.href} className={`flex flex-col items-center justify-center gap-1 text-[11px] transition-colors ${t.on ? "text-fg" : "text-faint"}`}>
            <Icon name={t.icon} fill={t.on} size={24} />
            {t.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}

export function Shell({ children }: { children: React.ReactNode }) {
  // Register the service worker in production only, so dev builds never serve stale pages.
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  return (
    <>
      {/* Nav reads the URL, so it streams in under Suspense. */}
      <Suspense fallback={<aside className="hidden lg:block fixed inset-y-0 left-0 w-64 border-r border-line" />}><Sidebar /></Suspense>
      <MobileTop />
      <div className="lg:pl-64 flex flex-col min-h-screen pb-16 lg:pb-0">
        <main className="flex-1 w-full">{children}</main>
      </div>
      <Suspense><MobileTabs /></Suspense>
    </>
  );
}
