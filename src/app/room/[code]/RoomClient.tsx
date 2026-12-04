"use client";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { GROUPS, gameMeta, gamesIn } from "@/games/registry";
import { VERSUS } from "@/games/versus";
import { MatchView } from "@/components/MatchView";
import { GameStage } from "@/components/GameStage";
import { GameIcon } from "@/components/GameIcon";
import { Avatar } from "@/components/Avatar";
import { Icon } from "@/components/Icon";
import { loadProfile, saveProfile } from "@/lib/profile";
import { every } from "@/lib/ticker";
import { Mesh } from "@/lib/mesh";
import { loadSeat, saveSeat } from "@/lib/room";
import { play } from "@/lib/sound";
import { hashSeed } from "@/lib/rng";
import { RoomChat, mentions, type ChatRow } from "@/components/RoomChat";

type Room = { members: string[]; game: string | null; match: number; seats: number; lineup: number[] };
type MoveRow = { idx: number; seat: number; data: unknown };

const POLL_MS = 1000;
/** Games where you line up a shot: the shooter streams their aim and everyone else watches it close to live. */
const LIVE = new Set(["carrom", "mini-golf", "stones", "bowling", "darts", "archery"]);
const AIM_MS = 160, WATCH_MS = 250, DIRECT_MS = 33;

export function RoomFromUrl() {
  const { code } = useParams<{ code: string }>();
  const game = useSearchParams().get("game") ?? undefined;
  return <RoomClient code={code.toUpperCase()} initialGame={game} />;
}

export function RoomClient({ code, initialGame }: { code: string; initialGame?: string }) {
  const [token, setToken] = useState<string | null>(null);
  const [seat, setSeat] = useState<number | null>(null);
  // Host only: members sitting out the next game (everyone else plays, up to the game's limit).
  const [benched, setBenched] = useState<number[]>([]);
  const [room, setRoom] = useState<Room | null>(null);
  const [moves, setMoves] = useState<MoveRow[]>([]);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const matchRef = useRef(-1);
  const movesRef = useRef<MoveRow[]>([]);
  const autoStarted = useRef(false);
  const [notice, setNotice] = useState<{ icon: string; text: string; tone?: string } | null>(null);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toast = useCallback((icon: string, text: string, tone?: string) => {
    setNotice({ icon, text, tone });
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(null), 3500);
  }, []);
  const [chat, setChat] = useState<ChatRow[]>([]);
  const chatRef = useRef(-1);
  const seatRef = useRef<number | null>(null);
  // Hybrid: direct links to the other members (see lib/mesh). Handshakes ride along with each poll.
  const meshRef = useRef<Mesh | null>(null);
  const sigRef = useRef(0);
  const tokenRef = useRef<string | null>(null);
  const pollRef = useRef<() => void>(() => {});
  const [direct, setDirect] = useState<Set<number>>(new Set());
  const [directAim, setDirectAim] = useState<{ from: number; idx: number; data: unknown } | null>(null);
  const [unseen, setUnseen] = useState(0);
  const prevMembers = useRef<string[] | null>(null);

  // First visit to a room: ask for a name. Returning (seat token saved in this browser): rejoin directly.
  const [asking, setAsking] = useState<null | boolean>(null);
  const [name, setName] = useState("");
  const [joining, setJoining] = useState(false);
  const join = useCallback(async (displayName: string) => {
    setJoining(true);
    const r = await fetch(`/api/rooms/${code}`, { method: "POST", body: JSON.stringify({ action: "join", token: loadSeat(code), name: displayName }) });
    const j = await r.json();
    setJoining(false);
    if (!r.ok) return setError(j.error);
    saveSeat(code, j.token);
    setToken(j.token);
    setSeat(j.seat);
    setAsking(false);
  }, [code]);
  useEffect(() => {
    const p = loadProfile();
    if (loadSeat(code)) queueMicrotask(() => { setAsking(false); join(p.nickname || "Guest"); });
    else queueMicrotask(() => { setName(p.nickname); setAsking(true); });
  }, [code, join]);

  const [renaming, setRenaming] = useState(false);
  const rename = async (n: string) => {
    setRenaming(false);
    const clean = n.trim().slice(0, 20);
    if (!clean) return;
    saveProfile({ ...loadProfile(), nickname: clean });
    await fetch(`/api/rooms/${code}`, { method: "POST", body: JSON.stringify({ action: "rename", token, name: clean }) });
    poll();
  };

  const poll = useCallback(async () => {
    const since = movesRef.current.length ? movesRef.current[movesRef.current.length - 1].idx : -1;
    const t = tokenRef.current ? `&t=${tokenRef.current}&sig=${sigRef.current}` : "";
    const r = await fetch(`/api/rooms/${code}?since=${since}&chat=${chatRef.current}${t}`, { cache: "no-store" });
    const j = await r.json();
    if (!r.ok) return setError(j.error);
    for (const sg of (j.signals ?? []) as { id: number; from: number; body: string }[]) {
      sigRef.current = Math.max(sigRef.current, sg.id);
      meshRef.current?.receive(sg.from, sg.body);
    }
    meshRef.current?.sync(j.room.members.length);
    if (j.room.match !== matchRef.current) {
      // New match started: refetch the full move list.
      matchRef.current = j.room.match;
      movesRef.current = [];
      if (since !== -1) { setRoom(j.room); setMoves([]); return; }
    }
    if (prevMembers.current && j.room.members.length > prevMembers.current.length) {
      toast("person_add", `${j.room.members[j.room.members.length - 1]} joined`, "text-emerald-400");
      play("join", 0.5);
    }
    if (j.chat?.length) {
      const first = chatRef.current < 0;
      chatRef.current = j.chat[j.chat.length - 1].id;
      setChat((c) => [...c, ...j.chat.filter((m: ChatRow) => !c.some((x) => x.id === m.id))]);
      const me = seatRef.current, myName = me === null ? "" : j.room.members[me];
      // Older messages on first load stay quiet; new ones from others notify.
      for (const m of first ? [] : (j.chat as ChatRow[]).filter((m) => m.seat !== me)) {
        const who = j.room.members[m.seat] ?? "Someone";
        if (m.kind === "poke" && m.target === me) {
          toast("waving_hand", `${who} poked you`, "text-amber-400");
          play("join", 0.7);
          navigator.vibrate?.([80, 60, 80]);
        } else if (m.kind === "chat" && mentions(m.body, myName)) {
          toast("alternate_email", `${who}: ${m.body}`, "text-amber-400");
          play("join", 0.6);
          navigator.vibrate?.(60);
        } else if (m.kind === "chat") {
          toast("chat_bubble", `${who}: ${m.body}`, "text-blue-400");
          play("click", 0.4);
        } else continue;
        if (document.hidden) setUnseen((n) => n + 1);
      }
    }
    prevMembers.current = j.room.members;
    setRoom(j.room);
    if (j.moves.length) {
      const known = new Set(movesRef.current.map((m) => m.idx));
      movesRef.current = [...movesRef.current, ...j.moves.filter((m: MoveRow) => !known.has(m.idx))].sort((a, b) => a.idx - b.idx);
      setMoves(movesRef.current);
    }
  }, [code, toast]);

  // Unread count in the tab title while the page is in the background.
  useEffect(() => {
    const base = `Room ${code} · Trixia Café`;
    document.title = unseen ? `(${unseen}) ${base}` : base;
    const clear = () => { if (!document.hidden) setUnseen(0); };
    document.addEventListener("visibilitychange", clear);
    return () => document.removeEventListener("visibilitychange", clear);
  }, [unseen, code]);
  useEffect(() => { seatRef.current = seat; }, [seat]);

  const say = async (text: string) => {
    await fetch(`/api/rooms/${code}`, { method: "POST", body: JSON.stringify({ action: "chat", token, text }) });
    poll();
  };
  const poke = async (to: number) => {
    const r = await fetch(`/api/rooms/${code}`, { method: "POST", body: JSON.stringify({ action: "poke", token, to }) });
    if (r.ok) { toast("waving_hand", `Poked ${room?.members[to] ?? "them"}`, "text-amber-400"); poll(); }
    else toast("hourglass_top", (await r.json()).error ?? "Try again in a moment");
  };

  useEffect(() => {
    if (!token) return;
    poll();
    // Keeps polling while the tab is in the background, so turns keep flowing.
    const wake = () => { if (!document.hidden) poll(); };
    document.addEventListener("visibilitychange", wake);
    const stop = every(POLL_MS, poll);
    return () => { stop(); document.removeEventListener("visibilitychange", wake); };
  }, [token, poll]);

  const start = useCallback(async (game: string, lineup: number[]) => {
    await fetch(`/api/rooms/${code}`, { method: "POST", body: JSON.stringify({ action: "start", token, game, lineup }) });
    poll();
  }, [code, token, poll]);

  // Host arriving from a game page starts that game automatically once a friend joins.
  useEffect(() => {
    if (autoStarted.current || seat !== 0 || !room || room.game || !initialGame || room.members.length < 2) return;
    autoStarted.current = true;
    start(initialGame, [...room.members.keys()].slice(0, gameMeta(initialGame)?.players?.[1] ?? 2));
  }, [room, seat, initialGame, start]);

  const g = room?.game ? VERSUS[room.game] : null;
  // Rebuilt only when a move arrives or a match starts, not on every poll: the room object is new each second, and
  // a new state each second would restart shot replays (Carrom, Minigolf…) for whoever is watching.
  const seats = room?.seats, matchNo = room?.match;
  const state = useMemo(() => {
    if (!g || seats === undefined || matchNo === undefined) return null;
    return moves.reduce((s, m) => g.game.apply(s, m.data), g.game.init(seats, hashSeed(`${code}:${matchNo}`)));
  }, [g, seats, matchNo, moves, code]);

  useEffect(() => { pollRef.current = poll; }, [poll]);
  useEffect(() => {
    tokenRef.current = token;
    if (!token || seat === null) return;
    const m = new Mesh(seat,
      (to, body) => { fetch(`/api/rooms/${code}`, { method: "POST", body: JSON.stringify({ action: "signal", token, to, body }) }).catch(() => {}); },
      (from, msg) => {
        const x = msg as { aim?: { idx: number; data: unknown }; moved?: boolean };
        if (x.moved) pollRef.current(); // they just moved: fetch it now rather than at the next poll
        if (x.aim) setDirectAim({ from, idx: x.aim.idx, data: x.aim.data });
      },
      () => setDirect(m.direct));
    meshRef.current = m;
    return () => { m.close(); meshRef.current = null; setDirect(new Set()); };
  }, [token, seat, code]);

  const send = async (data: unknown) => {
    if (!room) return;
    const idx = movesRef.current.length;
    const optimistic = { idx, seat: seat!, data };
    movesRef.current = [...movesRef.current, optimistic];
    setMoves(movesRef.current);
    const r = await fetch(`/api/rooms/${code}`, { method: "POST", body: JSON.stringify({ action: "move", token, match: room.match, idx, data }) });
    if (r.ok) meshRef.current?.broadcast({ moved: true });
    else {
      // Someone else moved first or the match changed: resync.
      movesRef.current = movesRef.current.filter((m) => m !== optimistic);
      setMoves(movesRef.current);
      poll();
    }
  };

  // Live aim. Sending: the latest aim goes out at most every AIM_MS (a trailing send, so the last position always lands).
  // Linked members get it directly about 30 times a second; the server copy only goes out while someone isn't linked.
  const aimOut = useRef<{ data: unknown; timer: ReturnType<typeof setTimeout> | null; fast: ReturnType<typeof setTimeout> | null }>({ data: null, timer: null, fast: null });
  const sendAim = useCallback((data: unknown) => {
    const o = aimOut.current;
    o.data = data;
    if (!room) return;
    if (!o.fast) o.fast = setTimeout(() => { o.fast = null; meshRef.current?.broadcast({ aim: { idx: movesRef.current.length, data: o.data } }); }, DIRECT_MS);
    if (o.timer || (meshRef.current?.direct.size ?? 0) >= room.members.length - 1) return;
    o.timer = setTimeout(() => {
      o.timer = null;
      fetch(`/api/rooms/${code}`, { method: "POST", body: JSON.stringify({ action: "aim", token, match: room.match, idx: movesRef.current.length, data: o.data }) }).catch(() => {});
    }, AIM_MS);
  }, [code, token, room]);
  // Watching: while someone else is lining up a shot, ask for their aim a few times a second.
  const [peerAim, setPeerAim] = useState<unknown>(null);
  const turnSeat = g && state ? g.game.current(state) : -1;
  const watching = !!g && !!state && !!room?.game && LIVE.has(room.game) && !g.game.outcome(state) && turnSeat !== (room?.lineup.indexOf(seat ?? -1) ?? -1);
  const lineupKey = room?.lineup.join(",");
  const shooter = room && turnSeat >= 0 ? room.lineup[turnSeat] : -1;
  const shooterDirect = direct.has(shooter);
  const liveAim = watching && shooterDirect && directAim && directAim.from === shooter && directAim.idx === moves.length ? directAim.data : null;
  useEffect(() => {
    if (!watching || shooterDirect) return;
    let live = true;
    const lineup = (lineupKey ?? "").split(",").map(Number);
    const look = async () => {
      const r = await fetch(`/api/rooms/${code}?aim=1`, { cache: "no-store" }).catch(() => null);
      const j = r?.ok ? await r.json() : null;
      if (!live) return;
      const a = j?.aim as { seat: number; idx: number; data: unknown } | null;
      setPeerAim(a && a.idx === movesRef.current.length && lineup.indexOf(a.seat) === turnSeat ? a.data : null);
    };
    look();
    const stop = every(WATCH_MS, look);
    return () => { live = false; stop(); setPeerAim(null); };
  }, [watching, shooterDirect, turnSeat, lineupKey, code, moves.length]);

  const link = typeof window !== "undefined" ? `${location.origin}/room/${code}` : "";
  const share = async () => {
    if (navigator.share) { try { await navigator.share({ title: "Join my Trixia Café room", url: link }); return; } catch { /* fall back to copy */ } }
    await navigator.clipboard.writeText(link);
    setCopied(true); setTimeout(() => setCopied(false), 1500);
  };

  if (error) return (
    <div className="flex flex-col items-center gap-4 mt-16">
      <p className="text-muted">{error}</p>
      <Link href="/friends" className="btn-secondary">Back</Link>
    </div>
  );
  if (asking) return (
    <form onSubmit={(e) => { e.preventDefault(); const n = name.trim().slice(0, 20); if (!n) return; saveProfile({ ...loadProfile(), nickname: n }); join(n); }}
      className="max-w-sm mx-auto px-6 mt-24 flex flex-col gap-5 fade-up">
      <div>
        <div className="label">Room <span className="font-mono text-fg">{code}</span></div>
        <h1 className="text-3xl font-semibold tracking-tight mt-1">Join the table</h1>
        <p className="text-muted mt-1.5">Pick a name so your friends know who&apos;s who.</p>
      </div>
      <input autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={20} placeholder="Your name"
        className="h-11 px-3.5 rounded-md border border-line-strong bg-transparent outline-none focus:border-white/40" />
      <button className="btn-primary h-11" disabled={!name.trim() || joining}>{joining ? "Joining…" : "Join room"}</button>
    </form>
  );
  if (!room || seat === null) return <p className="text-center text-muted mt-24 text-sm">Joining {code}…</p>;

  const isHost = seat === 0;
  const mySeat = room.lineup.indexOf(seat); // my seat in the game, -1 when watching
  const playing = mySeat >= 0;
  const pickable = [...room.members.keys()].filter((i) => !benched.includes(i));
  const meta = room.game ? gameMeta(room.game) : null;

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6 grid lg:grid-cols-[1fr_280px] gap-4 lg:gap-6 items-start">
      <section className="min-w-0">
        {g && state && meta ? (
          <GameStage inline title={meta.name} rules={{ id: meta.id, name: meta.name }}>
            <MatchView key={room.match} g={g} state={state} players={room.seats} mySeats={playing ? [mySeat] : []}
              names={room.lineup.map((i) => room.members[i])} onMove={send}
              onAim={room.game && LIVE.has(room.game) ? sendAim : undefined} peerAim={liveAim ?? peerAim}
              onRematch={isHost ? () => start(room.game!, room.lineup) : undefined} rematchHint="Waiting for the host…" />
          </GameStage>
        ) : (
          <div className="rounded-xl border border-dashed border-line-strong min-h-[50vh] flex flex-col items-center justify-center text-center gap-3 p-8">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            {room.members.length < 2 ? (
              <><p className="font-medium">Waiting for friends</p><p className="text-sm text-muted">Share the code <span className="font-mono text-fg">{code}</span> to get started.</p></>
            ) : isHost ? (
              <><p className="font-medium">Everyone&apos;s here</p><p className="text-sm text-muted">Pick a game to start.</p></>
            ) : (
              <><p className="font-medium">You&apos;re in</p><p className="text-sm text-muted">Waiting for the host to pick a game.</p></>
            )}
          </div>
        )}
      </section>

      <aside className="rounded-xl border border-line divide-y divide-line">
        <div className="p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="label">Room code</span>
            <span className="flex items-center gap-1.5 text-xs text-muted"><span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />Live</span>
          </div>
          <div className="font-mono text-3xl font-semibold tracking-[0.25em]">{code}</div>
          <button onClick={share} className="btn-primary w-full"><Icon name={copied ? "check" : "person_add"} size={18} />{copied ? "Link copied" : "Invite friends"}</button>
        </div>
        <div>
          <div className="label px-4 pt-4 pb-2">People · {room.members.length}/10</div>
          {isHost && room.members.length > 2 && <p className="px-4 pb-2 text-xs text-faint">Tap someone to have them play or watch the next game.</p>}
          <ul className="pb-2">
            {room.members.map((m, i) => (
              <li key={i} className="flex items-center gap-2.5 px-4 h-9 text-sm">
                <Avatar name={m} size={22} />
                {i === seat && renaming ? (
                  <input autoFocus defaultValue={m} maxLength={20} aria-label="Your name"
                    onBlur={(e) => rename(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape") setRenaming(false); }}
                    className="min-w-0 flex-1 h-7 px-2 -ml-2 rounded border border-line-strong bg-transparent outline-none focus:border-white/40" />
                ) : (
                  <>
                    <span className="truncate">{m}</span>
                    {i === seat && (
                      <button onClick={() => setRenaming(true)} title="Change your name" aria-label="Change your name" className="text-faint hover:text-fg">
                        <Icon name="edit" size={15} />
                      </button>
                    )}
                  </>
                )}
                <span className="ml-auto flex items-center gap-2 text-xs text-faint">
                  {direct.has(i) && <span title="Connected directly: live aim, instant moves" className="text-emerald-400/80 flex"><Icon name="bolt" size={14} fill /></span>}
                  {room.game && !room.lineup.includes(i) && <span className="flex items-center gap-1"><Icon name="visibility" size={14} />watching</span>}
                  {isHost && room.members.length > 2 && (
                    <button onClick={() => setBenched((b) => (b.includes(i) ? b.filter((x) => x !== i) : [...b, i]))} aria-pressed={!benched.includes(i)}
                      title={benched.includes(i) ? "Sits out the next game" : "Plays the next game"}
                      className={`h-6 px-2 rounded-full border text-[11px] transition-colors ${benched.includes(i) ? "border-line text-faint" : "border-emerald-500/40 text-emerald-400 bg-emerald-500/10"}`}>
                      {benched.includes(i) ? "Sits out" : "Plays"}
                    </button>
                  )}
                  {i === 0 && <Icon name="crown" size={16} className="text-amber-400" fill />}
                </span>
              </li>
            ))}
          </ul>
        </div>
        <RoomChat rows={chat} members={room.members} seat={seat} onSend={say} onPoke={poke} />
        {isHost && (
          <div className="p-2">
            <div className="label px-2 pt-2 pb-2">{room.game ? "Switch game" : "Pick a game"}</div>
            <div className="flex flex-col">
              {GROUPS.filter((grp) => grp.id !== "puzzle").map((grp) => (
                <div key={grp.id} className="flex flex-col">
                  <div className="px-2 pt-3 pb-1 text-xs text-faint">{grp.title}</div>
              {gamesIn(grp.id).map((x) => {
                const lineup = pickable.slice(0, x.players![1]); // anyone past the game's limit watches
                const short = pickable.length < Math.max(2, x.players![0]); // e.g. Hearts and Spades need four
                return (
                  <button key={x.id} disabled={short} onClick={() => start(x.id, lineup)} title={short ? `Needs ${x.players![0]} players` : undefined}
                    className={`h-9 px-2 rounded-md flex items-center gap-2.5 text-sm text-left disabled:opacity-40 transition-colors ${room.game === x.id ? "bg-white/[0.07]" : "hover:bg-white/[0.04] text-muted hover:text-fg"}`}>
                    <GameIcon id={x.id} size={17} className="shrink-0 opacity-80" />
                    {x.name}
                    {short && x.players![0] > 2 ? <span className="ml-auto text-xs text-faint">{x.players![0]} players</span>
                      : pickable.length > x.players![1] && <span className="ml-auto text-xs text-faint">{x.players![1]} play</span>}
                  </button>
                );
              })}
                </div>
              ))}
            </div>
          </div>
        )}
        <div className="flex items-center justify-between px-4 h-11">
          <p className="text-xs text-faint">Private · expires after 2h idle</p>
          <Link href="/" className="text-xs text-muted hover:text-fg flex items-center gap-1"><Icon name="logout" size={14} />Leave</Link>
        </div>
        {notice && (
          <div className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-40 h-10 px-4 max-w-[90vw] rounded-full border border-line-strong bg-raised shadow-2xl flex items-center gap-2 text-sm fade-up">
            <Icon name={notice.icon} size={18} className={notice.tone ?? "text-muted"} fill /><span className="truncate">{notice.text}</span>
          </div>
        )}
      </aside>
    </div>
  );
}
