"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { loadProfile, saveProfile } from "@/lib/profile";
import { lastRoom, saveSeat } from "@/lib/room";
import { Icon } from "./Icon";

export function JoinRoom({ game, compact }: { game?: string; compact?: boolean }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [askName, setAskName] = useState<null | (() => void)>(null);
  const [name, setName] = useState("");
  const [recent, setRecent] = useState<string | null>(null);
  useEffect(() => { queueMicrotask(() => setRecent(lastRoom())); }, []);

  // Online play shows your name to friends, so ask for one first (once).
  const withName = (then: () => void) => (loadProfile().nickname ? then() : setAskName(() => then));

  const create = () => withName(async () => {
    setBusy(true); setErr("");
    try {
      const r = await fetch("/api/rooms", { method: "POST", body: JSON.stringify({ name: loadProfile().nickname }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      saveSeat(j.code, j.token);
      router.push(`/room/${j.code}${game ? `?game=${game}` : ""}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't create a room. Try again."); setBusy(false);
    }
  });
  const join = () => { const c = code.trim(); if (c.length === 5) withName(() => router.push(`/room/${c}`)); else setErr("Room codes are 5 characters."); };

  if (askName) return (
    <form className="flex flex-col items-center gap-3 w-full fade-up" onSubmit={(e) => { e.preventDefault(); if (!name.trim()) return; saveProfile({ ...loadProfile(), nickname: name.trim().slice(0, 20) }); const f = askName; setAskName(null); f(); }}>
      <label className="text-sm text-muted">What should friends call you?</label>
      <div className="flex gap-2 w-full justify-center">
        <input autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={20} placeholder="Nickname"
          className="h-10 px-3 rounded-md border border-line-strong bg-transparent text-sm outline-none focus:border-white/40 min-w-0 flex-1 max-w-56" />
        <button className="btn-primary" disabled={!name.trim()}>Continue</button>
      </div>
    </form>
  );

  return (
    <div className="flex flex-col items-center gap-3 w-full">
      <div className={`flex ${compact ? "flex-col" : "flex-col sm:flex-row"} items-stretch gap-2 w-full justify-center`}>
        <button onClick={create} disabled={busy} className="btn-primary"><Icon name="add" size={18} />{busy ? "Creating room…" : "Create a room"}</button>
        <form onSubmit={(e) => { e.preventDefault(); join(); }}
          className="flex h-10 rounded-md border border-line-strong overflow-hidden focus-within:border-white/40 transition-colors">
          <input value={code} onChange={(e) => { setErr(""); setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "")); }} maxLength={5} placeholder="Room code" aria-label="Room code"
            className={`${compact ? "flex-1 min-w-0" : "w-32"} px-3 bg-transparent font-mono text-sm tracking-[0.2em] outline-none placeholder:text-faint placeholder:font-sans placeholder:tracking-normal`} />
          <button className="px-4 border-l border-line-strong text-sm font-medium hover:bg-white/5">Join</button>
        </form>
      </div>
      {recent && !game && (
        <Link href={`/room/${recent}`} className="text-sm text-muted hover:text-fg flex items-center gap-1.5">
          <Icon name="history" size={16} /> Rejoin room <span className="font-mono text-fg">{recent}</span>
        </Link>
      )}
      {err && <p className="text-red-400 text-sm">{err}</p>}
    </div>
  );
}
