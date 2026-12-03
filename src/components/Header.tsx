"use client";
import Link from "next/link";
import { useState } from "react";
import { useProfile } from "@/lib/profile";

export function Header() {
  const [p, save] = useProfile();
  const [editing, setEditing] = useState(false);
  const level = Math.floor(Math.sqrt(p.xp / 50)) + 1;
  return (
    <header className="sticky top-0 z-30 backdrop-blur bg-slate-950/70 border-b border-white/5">
      <div className="max-w-6xl mx-auto px-4 h-16 flex items-center gap-4">
        <Link href="/" className="font-black text-xl tracking-tight">
          <span className="bg-gradient-to-r from-sky-400 to-fuchsia-400 bg-clip-text text-transparent">Trixia</span>
        </Link>
        <div className="ml-auto flex items-center gap-3 text-sm">
          <span title="Coins" className="px-3 py-1 rounded-full bg-amber-500/15 text-amber-300">🪙 {p.coins}</span>
          <span title="Experience" className="px-3 py-1 rounded-full bg-sky-500/15 text-sky-300">Lv {level} · {p.xp} XP</span>
          {editing ? (
            <form onSubmit={(e) => { e.preventDefault(); const n = new FormData(e.currentTarget).get("n"); save({ ...p, nickname: String(n).slice(0, 20) }); setEditing(false); }}>
              <input name="n" autoFocus defaultValue={p.nickname} placeholder="Nickname" onBlur={(e) => e.currentTarget.form?.requestSubmit()} className="w-32 px-3 py-1 rounded-full bg-white/10 outline-none focus:ring-2 ring-sky-400" />
            </form>
          ) : (
            <button onClick={() => setEditing(true)} className="px-3 py-1 rounded-full bg-white/10 hover:bg-white/15">{p.nickname || "Set nickname"}</button>
          )}
        </div>
      </div>
    </header>
  );
}
