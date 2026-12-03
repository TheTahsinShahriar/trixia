"use client";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { GAMES, gameMeta } from "@/games/registry";
import { VERSUS } from "@/games/versus";
import { MatchView } from "@/components/MatchView";
import { loadProfile } from "@/lib/profile";
import { loadSeat, saveSeat } from "@/lib/room";

type Room = { members: string[]; game: string | null; match: number; seats: number };
type MoveRow = { idx: number; seat: number; data: unknown };

const POLL_MS = 1000;

export function RoomFromUrl() {
  const { code } = useParams<{ code: string }>();
  const game = useSearchParams().get("game") ?? undefined;
  return <RoomClient code={code.toUpperCase()} initialGame={game} />;
}

export function RoomClient({ code, initialGame }: { code: string; initialGame?: string }) {
  const [token, setToken] = useState<string | null>(null);
  const [seat, setSeat] = useState<number | null>(null);
  const [room, setRoom] = useState<Room | null>(null);
  const [moves, setMoves] = useState<MoveRow[]>([]);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const matchRef = useRef(-1);
  const movesRef = useRef<MoveRow[]>([]);
  const autoStarted = useRef(false);

  // Join (or rejoin with the stored token).
  useEffect(() => {
    (async () => {
      const r = await fetch(`/api/rooms/${code}`, { method: "POST", body: JSON.stringify({ action: "join", token: loadSeat(code), name: loadProfile().nickname || "Guest" }) });
      const j = await r.json();
      if (!r.ok) return setError(j.error);
      saveSeat(code, j.token);
      setToken(j.token);
      setSeat(j.seat);
    })();
  }, [code]);

  const poll = useCallback(async () => {
    const since = movesRef.current.length ? movesRef.current[movesRef.current.length - 1].idx : -1;
    const r = await fetch(`/api/rooms/${code}?since=${since}`, { cache: "no-store" });
    const j = await r.json();
    if (!r.ok) return setError(j.error);
    if (j.room.match !== matchRef.current) {
      // New match started: refetch the full move list.
      matchRef.current = j.room.match;
      movesRef.current = [];
      if (since !== -1) { setRoom(j.room); setMoves([]); return; }
    }
    setRoom(j.room);
    if (j.moves.length) {
      const known = new Set(movesRef.current.map((m) => m.idx));
      movesRef.current = [...movesRef.current, ...j.moves.filter((m: MoveRow) => !known.has(m.idx))].sort((a, b) => a.idx - b.idx);
      setMoves(movesRef.current);
    }
  }, [code]);

  useEffect(() => {
    if (!token) return;
    poll();
    const t = setInterval(() => { if (!document.hidden) poll(); }, POLL_MS);
    return () => clearInterval(t);
  }, [token, poll]);

  const start = useCallback(async (game: string, seats: number) => {
    await fetch(`/api/rooms/${code}`, { method: "POST", body: JSON.stringify({ action: "start", token, game, seats }) });
    poll();
  }, [code, token, poll]);

  // Host arriving from a game page starts that game automatically once a friend joins.
  useEffect(() => {
    if (autoStarted.current || seat !== 0 || !room || room.game || !initialGame || room.members.length < 2) return;
    autoStarted.current = true;
    start(initialGame, Math.min(room.members.length, gameMeta(initialGame)?.players?.[1] ?? 2));
  }, [room, seat, initialGame, start]);

  const g = room?.game ? VERSUS[room.game] : null;
  const state = useMemo(() => {
    if (!g || !room) return null;
    return moves.reduce((s, m) => g.game.apply(s, m.data), g.game.init(room.seats));
  }, [g, room, moves]);

  const send = async (data: unknown) => {
    if (!room) return;
    const idx = movesRef.current.length;
    const optimistic = { idx, seat: seat!, data };
    movesRef.current = [...movesRef.current, optimistic];
    setMoves(movesRef.current);
    const r = await fetch(`/api/rooms/${code}`, { method: "POST", body: JSON.stringify({ action: "move", token, match: room.match, idx, data }) });
    if (!r.ok) {
      // Someone else moved first or the match changed: resync.
      movesRef.current = movesRef.current.filter((m) => m !== optimistic);
      setMoves(movesRef.current);
      poll();
    }
  };

  const link = typeof window !== "undefined" ? `${location.origin}/room/${code}` : "";
  const share = async () => {
    if (navigator.share) { try { await navigator.share({ title: "Join my Trixia room", url: link }); return; } catch { /* fall back to copy */ } }
    await navigator.clipboard.writeText(link);
    setCopied(true); setTimeout(() => setCopied(false), 1500);
  };

  if (error) return (
    <div className="flex flex-col items-center gap-4 mt-16">
      <p className="text-rose-400">{error}</p>
      <Link href="/" className="underline">Back to games</Link>
    </div>
  );
  if (!room || seat === null) return <p className="text-center text-slate-400 mt-16">Joining room {code}…</p>;

  const isHost = seat === 0;
  const playing = seat < room.seats;
  const meta = room.game ? gameMeta(room.game) : null;

  return (
    <div className="grid lg:grid-cols-[260px_1fr] gap-8">
      <aside className="flex flex-col gap-4">
        <div className="rounded-2xl bg-white/5 border border-white/10 p-4 flex flex-col gap-3">
          <div className="text-xs uppercase tracking-widest text-slate-400">Room code</div>
          <div className="font-mono text-3xl font-black tracking-[0.3em]">{code}</div>
          <button onClick={share} className="px-3 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-sm font-bold">{copied ? "Link copied!" : "Invite friends"}</button>
          <p className="text-xs text-slate-500">Private: only people with the code can join. Rooms expire after 2 hours of inactivity.</p>
        </div>
        <div className="rounded-2xl bg-white/5 border border-white/10 p-4">
          <div className="text-xs uppercase tracking-widest text-slate-400 mb-2">Players</div>
          <ul className="flex flex-col gap-1">
            {room.members.map((m, i) => (
              <li key={i} className="flex items-center gap-2 text-sm">
                <span className={`w-2 h-2 rounded-full ${i < room.seats || !room.game ? "bg-emerald-400" : "bg-slate-500"}`} />
                {m}{i === seat && " (you)"}{i === 0 && " 👑"}
                {room.game && i >= room.seats && <span className="text-slate-500 text-xs">watching</span>}
              </li>
            ))}
          </ul>
        </div>
        {isHost && (
          <div className="rounded-2xl bg-white/5 border border-white/10 p-4">
            <div className="text-xs uppercase tracking-widest text-slate-400 mb-2">{room.game ? "Switch game" : "Pick a game"}</div>
            <div className="grid grid-cols-2 gap-2">
              {GAMES.filter((x) => x.kind === "versus").map((x) => {
                const seats = Math.min(room.members.length, x.players![1]);
                return (
                  <button key={x.id} disabled={room.members.length < 2} onClick={() => start(x.id, seats)}
                    className={`px-2 py-2 rounded-lg text-xs text-left disabled:opacity-40 ${room.game === x.id ? "bg-sky-500/30" : "bg-white/5 hover:bg-white/10"}`}>
                    {x.emoji} {x.name}
                  </button>
                );
              })}
            </div>
            {room.members.length < 2 && <p className="text-xs text-slate-500 mt-2">Waiting for a friend to join…</p>}
          </div>
        )}
      </aside>

      <section className="flex flex-col items-center">
        {g && state && meta ? (
          <>
            <h1 className="text-2xl font-black mb-4">{meta.emoji} {meta.name}</h1>
            <MatchView key={room.match} g={g} state={state} players={room.seats} mySeats={playing ? [seat] : []}
              names={room.members.slice(0, room.seats)} onMove={send}
              onRematch={isHost ? () => start(room.game!, room.seats) : undefined} />
          </>
        ) : (
          <div className="text-center text-slate-400 mt-16 flex flex-col gap-2">
            <div className="text-5xl">🎮</div>
            {room.members.length < 2 ? <p>Share the code <b className="font-mono text-white">{code}</b> with a friend to get started.</p>
              : isHost ? <p>Pick a game on the left to start.</p> : <p>Waiting for the host to pick a game…</p>}
          </div>
        )}
      </section>
    </div>
  );
}
