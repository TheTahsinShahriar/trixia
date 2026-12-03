"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { loadProfile } from "@/lib/profile";
import { saveSeat } from "@/lib/room";

export function JoinRoom({ game }: { game?: string }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const create = async () => {
    setBusy(true); setErr("");
    try {
      const r = await fetch("/api/rooms", { method: "POST", body: JSON.stringify({ name: loadProfile().nickname || "Host" }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      saveSeat(j.code, j.token);
      router.push(`/room/${j.code}${game ? `?game=${game}` : ""}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Something went wrong"); setBusy(false);
    }
  };
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="flex flex-wrap justify-center gap-2">
        <button onClick={create} disabled={busy} className="px-5 py-3 rounded-xl bg-sky-500 hover:bg-sky-400 font-bold disabled:opacity-50">{busy ? "Creating…" : "Create online room"}</button>
        <form onSubmit={(e) => { e.preventDefault(); if (code.trim()) router.push(`/room/${code.trim().toUpperCase()}`); }} className="flex">
          <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={5} placeholder="CODE" className="w-28 px-4 py-3 rounded-l-xl bg-white/10 font-mono tracking-widest outline-none focus:ring-2 ring-sky-400" />
          <button className="px-4 py-3 rounded-r-xl bg-white/15 hover:bg-white/20 font-bold">Join</button>
        </form>
      </div>
      {err && <p className="text-rose-400 text-sm">{err}</p>}
    </div>
  );
}
