"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { GAMES, GROUPS, gamesIn } from "@/games/registry";
import { useProfile } from "@/lib/profile";
import { GameIcon } from "./GameIcon";
import { Avatar } from "./Avatar";
import { Suspense, useEffect, useState } from "react";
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
          <Item href="/friends" active={path === "/friends" || path.startsWith("/room") || path === "/local"}><Icon name="group" size={20} fill={path === "/friends" || path.startsWith("/room") || path === "/local"} /> Friends</Item>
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
    <header className="app-chrome lg:hidden land:hidden sticky top-0 z-30 h-14 px-4 pt-[env(safe-area-inset-top)] box-content flex items-center border-b border-line bg-bg/80 backdrop-blur-md">
      <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight"><Logo className="w-5 h-5" /> Trixia</Link>
      {process.env.NODE_ENV === "development" && <Link href="/dev" aria-label="Maintenance" className="ml-auto mr-1 w-9 h-9 rounded-full flex items-center justify-center text-muted hover:text-fg"><Icon name="build" size={20} /></Link>}
      <Link href="/profile" className={`${process.env.NODE_ENV === "development" ? "" : "ml-auto "}h-9 pl-3 pr-1 rounded-full border border-line flex items-center gap-2 text-xs text-muted hover:text-fg transition-colors`}>
        <span>Lv {levelOf(p.xp)}</span>
        <span className="flex items-center gap-0.5 text-fg tabular-nums"><Icon name="paid" size={15} className="text-amber-400" fill />{p.coins}</span>
        <Avatar name={p.nickname || "Guest"} size={26} />
      </Link>
    </header>
  );
}

function MobileTabs() {
  const path = usePathname();
  const tabs = [
    { href: "/", label: "Home", icon: "home", on: path === "/" },
    { href: "/games", label: "Games", icon: "grid_view", on: path === "/games" || (path.startsWith("/play/") && GAMES.find((g) => path.endsWith(g.id))?.kind === "versus") },
    { href: "/puzzles", label: "Puzzles", icon: "extension", on: path === "/puzzles" || (path.startsWith("/play/") && GAMES.find((g) => path.endsWith(g.id))?.kind === "puzzle") },
    { href: "/friends", label: "Friends", icon: "group", on: path === "/friends" || path.startsWith("/room") || path === "/local" },
    { href: "/profile", label: "Profile", icon: "account_circle", on: path === "/profile" },
  ];
  const at = tabs.findIndex((t) => t.on);
  return (
    // Docked tab bar; the highlight slides to the current section.
    // Docked along the bottom; held sideways, it becomes a rail down the left so games keep their height.
    <nav className="app-chrome lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-line bg-bg/90 backdrop-blur-xl pb-[env(safe-area-inset-bottom)]
      land:inset-x-auto land:top-0 land:left-0 land:w-[calc(76px+env(safe-area-inset-left))] land:pl-[env(safe-area-inset-left)] land:border-t-0 land:border-r land:pb-0 land:flex land:flex-col land:justify-center">
      <div className="relative mx-auto max-w-lg h-16 p-1.5 grid grid-cols-5 land:h-auto land:w-full land:max-w-none land:grid-cols-1 land:grid-rows-5 land:gap-1">
        {at >= 0 && (
          <span aria-hidden style={{ "--i": at } as React.CSSProperties}
            className="absolute top-1.5 bottom-1.5 left-1.5 w-[calc((100%-12px)/5)] translate-x-[calc(var(--i)*100%)] rounded-xl bg-white/[0.08] transition-transform duration-300 ease-[cubic-bezier(.2,.8,.2,1)]
              land:right-1.5 land:bottom-auto land:w-auto land:h-[calc((100%-12px-16px)/5)] land:translate-x-0 land:translate-y-[calc(var(--i)*(100%+4px))]" />
        )}
        {tabs.map((t) => (
          <Link key={t.href} href={t.href} aria-current={t.on ? "page" : undefined}
            className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl text-[10.5px] font-medium transition-[color,transform] active:scale-90 land:h-14 ${t.on ? "text-fg" : "text-faint hover:text-muted"}`}>
            <Icon name={t.icon} fill={t.on} size={22} className="transition-transform" />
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
      <div className="lg:pl-64 flex flex-col min-h-dvh pb-[calc(5rem+env(safe-area-inset-bottom))] lg:pb-0 land:pb-0 land:pl-[calc(76px+env(safe-area-inset-left))] land:pr-[env(safe-area-inset-right)]">
        <main className="flex-1 w-full">{children}</main>
      </div>
      <Suspense><MobileTabs /></Suspense>
      <UpdateBar />
    </>
  );
}

// A new version was deployed while this tab was open. Pull-to-refresh is off (it would end games by accident), so
// offer the update here instead: checked when the app comes back to the front and every few minutes.
function UpdateBar() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    let last = 0;
    const check = async () => {
      if (document.visibilityState !== "visible" || Date.now() - last < 60000) return;
      last = Date.now();
      const r = await fetch("/api/version", { cache: "no-store" }).then((r) => r.json()).catch(() => null);
      if (r?.v && r.v !== process.env.NEXT_PUBLIC_BUILD) setReady(true);
    };
    check();
    const t = setInterval(check, 10 * 60000);
    document.addEventListener("visibilitychange", check);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", check); };
  }, []);
  if (!ready) return null;
  return (
    <div className="fixed z-[60] left-1/2 -translate-x-1/2 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] lg:bottom-6 land:bottom-4 anim-land">
      <div className="flex items-center gap-1 h-11 pl-4 pr-1.5 rounded-full border border-line bg-[#17181b]/95 backdrop-blur-md shadow-lg text-sm whitespace-nowrap">
        <Icon name="system_update" size={18} className="text-emerald-400" />
        <span className="mx-2">New version ready</span>
        <button onClick={() => location.reload()} className="h-8 px-3.5 rounded-full bg-fg text-bg font-medium">Update</button>
        <button onClick={() => setReady(false)} aria-label="Later" className="w-8 h-8 rounded-full flex items-center justify-center text-muted hover:text-fg"><Icon name="close" size={18} /></button>
      </div>
    </div>
  );
}
