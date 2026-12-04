"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { GROUPS, gameMeta, gamesIn } from "@/games/registry";
import { VERSUS } from "@/games/versus";
import { MatchView } from "@/components/MatchView";
import { GameStage } from "@/components/GameStage";
import { GameIcon } from "@/components/GameIcon";
import { Avatar } from "@/components/Avatar";
import { Icon } from "@/components/Icon";
import { QRScan, QRShow } from "@/components/QR";
import { answer, invite, type Channel } from "@/lib/p2p";
import { loadProfile } from "@/lib/profile";
import { randomSeed } from "@/lib/rng";

// Local multiplayer over Wi-Fi or a hotspot, no internet. The host's phone runs the match: guests send their moves
// to the host, which checks whose turn it is and sends the full move list back to everyone.
type Match = { game: string; seed: number; moves: unknown[] };
type Shared = { names: string[]; match: Match | null };
type Aim = { seat: number; idx: number; data: unknown };
type Msg = { hello: string } | { sync: Shared; you: number } | { move: unknown; at: number } | { aim: Aim };

/** Live aim goes out at most this often (the direct link is quick, so about 30 a second). */
const AIM_MS = 33;

/** Sends the latest value at most every AIM_MS, always ending with the last one. */
function useThrottled(send: (v: unknown) => void) {
  const o = useRef<{ v: unknown; t: ReturnType<typeof setTimeout> | null }>({ v: null, t: null });
  const sendRef = useRef(send);
  useEffect(() => { sendRef.current = send; }, [send]);
  useEffect(() => () => { if (o.current.t) clearTimeout(o.current.t); }, []);
  return useCallback((v: unknown) => {
    o.current.v = v;
    if (!o.current.t) o.current.t = setTimeout(() => { o.current.t = null; sendRef.current(o.current.v); }, AIM_MS);
  }, []);
}

const isCode = (t: string) => t.startsWith("TX1");

export function LocalRoom() {
  const [role, setRole] = useState<null | "host" | "guest">(null);
  // Host and Guest only render after a tap, in the browser, so reading the saved nickname here is safe.
  const name = (fallback: string) => loadProfile().nickname || fallback;
  return role === "host" ? <Host name={name("Host")} /> : role === "guest" ? <Guest name={name("Guest")} /> : (
    <div className="max-w-md mx-auto px-5 py-14 flex flex-col gap-8 fade-up">
      <div className="text-center flex flex-col gap-2">
        <span className="label">No internet needed</span>
        <h1 className="text-4xl font-semibold tracking-[-0.03em]">Play nearby</h1>
        <p className="text-muted">Join the same Wi-Fi, or turn on one phone&apos;s hotspot and connect the others to it. Then one person hosts and everyone else scans in.</p>
      </div>
      <div className="flex flex-col divide-y divide-line border-y border-line">
        <Choice icon="wifi_tethering" title="Host a game" text="Your phone runs the game. Add each friend with a quick QR swap." onClick={() => setRole("host")} />
        <Choice icon="qr_code_scanner" title="Join a game" text="Scan the host's code, then show them yours." onClick={() => setRole("guest")} />
      </div>
    </div>
  );
}

function Choice({ icon, title, text, onClick }: { icon: string; title: string; text: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="group py-5 flex items-center gap-4 text-left">
      <span className="w-11 h-11 rounded-xl bg-white/[0.05] group-hover:bg-white/[0.09] flex items-center justify-center text-muted group-hover:text-fg transition-colors"><Icon name={icon} /></span>
      <span className="flex-1"><span className="block font-medium">{title}</span><span className="block text-sm text-muted">{text}</span></span>
      <Icon name="arrow_forward" className="text-faint group-hover:text-fg group-hover:translate-x-0.5 transition" />
    </button>
  );
}

/** Paste box, for when a camera isn't handy (and for desktops). */
function PasteCode({ onCode }: { onCode: (t: string) => void }) {
  const [v, setV] = useState("");
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (isCode(v.trim())) onCode(v.trim()); }} className="flex gap-2 w-[260px]">
      <input value={v} onChange={(e) => setV(e.target.value)} placeholder="…or paste a code" className="min-w-0 flex-1 h-9 px-3 rounded-md border border-line bg-transparent text-sm outline-none focus:border-white/40" />
      <button className="btn-secondary h-9" disabled={!isCode(v.trim())}>Use</button>
    </form>
  );
}

function CopyCode({ code }: { code: string }) {
  const [ok, setOk] = useState(false);
  return <button onClick={async () => { await navigator.clipboard.writeText(code); setOk(true); setTimeout(() => setOk(false), 1200); }} className="text-xs text-faint hover:text-fg flex items-center gap-1"><Icon name={ok ? "check" : "content_copy"} size={14} />{ok ? "Copied" : "Copy code instead"}</button>;
}

function Board({ shared, me, onMove, aim, onAim }: { shared: Shared; me: number; onMove: (m: unknown) => void; aim: Aim | null; onAim: (a: unknown) => void }) {
  const match = shared.match!;
  const g = VERSUS[match.game], meta = gameMeta(match.game)!;
  const state = useMemo(() => match.moves.reduce((s, m) => g.game.apply(s, m), g.game.init(shared.names.length, match.seed)), [g, match, shared.names.length]);
  // Whoever's turn it is: everyone else watches their aim live.
  const peerAim = aim && aim.seat === g.game.current(state) && aim.idx === match.moves.length ? aim.data : null;
  return (
    <GameStage inline title={<>{meta.name} <span className="text-faint font-normal">· Nearby</span></>} rules={{ id: meta.id, name: meta.name }}>
      <MatchView key={match.seed} g={g} state={state} players={shared.names.length} mySeats={[me]} names={shared.names} onMove={onMove} onAim={onAim} peerAim={peerAim} />
    </GameStage>
  );
}

function Host({ name }: { name: string }) {
  const [names, setNames] = useState<string[]>([name]);
  const [match, setMatch] = useState<Match | null>(null);
  const guests = useRef<(Channel | null)[]>([null]); // index = seat; seat 0 is the host
  const shared = useRef<Shared>({ names: [name], match: null });
  const [pending, setPending] = useState<null | { code: string; accept: (r: string) => Promise<void>; scanning: boolean; error?: string }>(null);

  const [aim, setAim] = useState<Aim | null>(null);
  const broadcast = useCallback(() => guests.current.forEach((c, seat) => c?.send({ sync: shared.current, you: seat })), []);
  const update = useCallback((s: Partial<Shared>) => {
    shared.current = { ...shared.current, ...s };
    setNames(shared.current.names); setMatch(shared.current.match);
    broadcast();
  }, [broadcast]);

  // A move from any seat: accept it only on that seat's turn, then share the new move list.
  const play = useCallback((seat: number, m: unknown) => {
    const cur = shared.current.match;
    if (!cur) return;
    const g = VERSUS[cur.game];
    const state = cur.moves.reduce((s, x) => g.game.apply(s, x), g.game.init(shared.current.names.length, cur.seed));
    if (g.game.outcome(state) || g.game.current(state) !== seat || g.game.apply(state, m) === state) return;
    update({ match: { ...cur, moves: [...cur.moves, m] } });
  }, [update]);

  const addPlayer = async () => {
    setPending(null);
    let seat = -1;
    const inv = await invite({
      onOpen: () => {},
      onClose: () => { if (seat >= 0) { guests.current[seat] = null; update({ names: shared.current.names.map((n, i) => (i === seat ? `${n} (left)` : n)) }); } },
      onMessage: (raw) => {
        const m = raw as Msg;
        if ("hello" in m && seat < 0) {
          seat = shared.current.names.length;
          guests.current[seat] = inv.channel;
          update({ names: [...shared.current.names, String(m.hello).slice(0, 20) || "Guest"] });
          setPending(null);
        } else if ("move" in m && seat >= 0) play(seat, m.move);
        else if ("aim" in m && seat >= 0) {
          // A guest lining up a shot: show it here and pass it on to the other guests.
          const a = { ...m.aim, seat };
          setAim(a);
          guests.current.forEach((c, s) => { if (s !== seat) c?.send({ aim: a }); });
        }
      },
    });
    setPending({ code: inv.code, accept: inv.accept, scanning: false });
  };

  const hostAim = useThrottled((data) => {
    const a = { seat: 0, idx: shared.current.match?.moves.length ?? 0, data };
    guests.current.forEach((c) => c?.send({ aim: a }));
  });

  const start = (game: string) => update({ match: { game, seed: randomSeed(), moves: [] } });

  if (match) return (
    <div className="max-w-6xl mx-auto px-3 sm:px-6 py-4 sm:py-6 flex flex-col gap-3">
      <Board shared={{ names, match }} me={0} onMove={(m) => play(0, m)} aim={aim} onAim={hostAim} />
      <button onClick={() => update({ match: null })} className="self-center btn-secondary"><Icon name="grid_view" size={18} />Pick another game</button>
    </div>
  );

  return (
    <div className="max-w-4xl mx-auto px-5 py-10 grid md:grid-cols-[1fr_1fr] gap-10 fade-up">
      <section className="flex flex-col gap-5">
        <div><span className="label">Hosting nearby</span><h1 className="text-3xl font-semibold tracking-tight mt-1">Players · {names.length}</h1></div>
        <ul className="flex flex-col divide-y divide-line border-y border-line">
          {names.map((n, i) => (
            <li key={i} className="flex items-center gap-3 h-12 fade-up"><Avatar name={n} size={26} /><span className="truncate">{n}</span>
              <span className="ml-auto text-xs text-faint">{i === 0 ? "Host (you)" : "Connected"}</span></li>
          ))}
        </ul>
        {!pending ? (
          <button onClick={addPlayer} className="btn-primary self-start" disabled={names.length >= 10}><Icon name="person_add" size={18} />Add a player</button>
        ) : (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-line p-5 anim-land">
            {!pending.scanning ? (
              <>
                <p className="text-sm text-muted text-center"><b className="text-fg">1.</b> Your friend opens Trixia → Play nearby → Join, and scans this.</p>
                <QRShow text={pending.code} />
                <CopyCode code={pending.code} />
                <button onClick={() => setPending({ ...pending, scanning: true })} className="btn-primary"><Icon name="qr_code_scanner" size={18} />Next: scan their reply</button>
              </>
            ) : (
              <>
                <p className="text-sm text-muted text-center"><b className="text-fg">2.</b> Scan the code on your friend&apos;s phone.</p>
                <QRScan accept={isCode} onCode={(t) => pending.accept(t).catch(() => setPending({ ...pending, error: "That code didn't work. Try again." }))} />
                <PasteCode onCode={(t) => pending.accept(t).catch(() => setPending({ ...pending, error: "That code didn't work." }))} />
                {pending.error && <p className="text-sm text-red-300">{pending.error}</p>}
                <p className="text-xs text-faint">Connecting as soon as it scans…</p>
              </>
            )}
            <button onClick={() => setPending(null)} className="text-sm text-muted hover:text-fg">Cancel</button>
          </div>
        )}
      </section>
      <section>
        <div className="label pb-2">Pick a game</div>
        {GROUPS.filter((grp) => grp.id !== "puzzle").map((grp) => (
          <div key={grp.id} className="flex flex-col">
            <div className="pt-3 pb-1 text-xs text-faint">{grp.title}</div>
            {gamesIn(grp.id).map((x) => {
              const [min, max] = x.players!;
              const ok = names.length >= min && names.length <= max;
              return (
                <button key={x.id} disabled={!ok} onClick={() => start(x.id)}
                  className="h-9 px-2 -mx-2 rounded-md flex items-center gap-2.5 text-sm text-left text-muted hover:text-fg hover:bg-white/[0.04] disabled:opacity-35 disabled:hover:bg-transparent transition-colors">
                  <GameIcon id={x.id} size={17} className="shrink-0 opacity-80" />{x.name}
                  <span className="ml-auto text-xs text-faint">{min === max ? `${min}` : `${min}–${max}`}</span>
                </button>
              );
            })}
          </div>
        ))}
      </section>
    </div>
  );
}

function Guest({ name }: { name: string }) {
  const [step, setStep] = useState<"scan" | "reply" | "wait" | "lost">("scan");
  const [reply, setReply] = useState("");
  const [shared, setShared] = useState<Shared | null>(null);
  const [me, setMe] = useState(0);
  const channel = useRef<Channel | null>(null);
  const [aim, setAim] = useState<Aim | null>(null);
  const movesRef = useRef(0);
  useEffect(() => { movesRef.current = shared?.match?.moves.length ?? 0; }, [shared]);
  const guestAim = useThrottled((data) => channel.current?.send({ aim: { seat: me, idx: movesRef.current, data } }));

  const join = useCallback(async (code: string) => {
    const a = await answer(code, {
      onOpen: () => { setStep("wait"); },
      onClose: () => setStep("lost"),
      onMessage: (raw) => { const m = raw as Msg; if ("sync" in m) { setShared(m.sync); setMe(m.you); } else if ("aim" in m) setAim(m.aim); },
    });
    setReply(a.code); setStep("reply");
    a.ready.then((c) => { channel.current = c; c.send({ hello: name }); });
  }, [name]);

  if (shared?.match && step !== "lost") return (
    <div className="max-w-6xl mx-auto px-3 sm:px-6 py-4 sm:py-6"><Board shared={shared} me={me} onMove={(m) => channel.current?.send({ move: m, at: shared.match!.moves.length })} aim={aim} onAim={guestAim} /></div>
  );

  return (
    <div className="max-w-md mx-auto px-5 py-12 flex flex-col items-center gap-5 text-center fade-up">
      {step === "scan" && <>
        <h1 className="text-3xl font-semibold tracking-tight">Scan the host&apos;s code</h1>
        <p className="text-muted text-sm">Be on the same Wi-Fi or hotspot as the host.</p>
        <QRScan accept={isCode} onCode={(t) => { join(t).catch(() => setStep("scan")); }} />
        <PasteCode onCode={(t) => join(t)} />
      </>}
      {step === "reply" && <>
        <h1 className="text-3xl font-semibold tracking-tight">Show this to the host</h1>
        <p className="text-muted text-sm">They scan it to let you in.</p>
        <QRShow text={reply} />
        <CopyCode code={reply} />
        <p className="text-xs text-faint flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-sky-400 animate-pulse" />Waiting for the host…</p>
      </>}
      {step === "wait" && <>
        <span className="w-12 h-12 rounded-full bg-emerald-500/15 text-emerald-400 flex items-center justify-center anim-land"><Icon name="check" /></span>
        <h1 className="text-3xl font-semibold tracking-tight">You&apos;re in</h1>
        <p className="text-muted text-sm">{shared ? `${shared.names.length} players. ` : ""}Waiting for the host to pick a game.</p>
        {shared && <div className="flex -space-x-2">{shared.names.map((n, i) => <Avatar key={i} name={n} size={30} />)}</div>}
      </>}
      {step === "lost" && <>
        <span className="w-12 h-12 rounded-full bg-red-500/15 text-red-300 flex items-center justify-center"><Icon name="wifi_off" /></span>
        <h1 className="text-3xl font-semibold tracking-tight">Connection lost</h1>
        <p className="text-muted text-sm">Check you&apos;re still on the same network, then join again.</p>
        <button onClick={() => { setShared(null); setStep("scan"); }} className="btn-primary">Join again</button>
      </>}
    </div>
  );
}
