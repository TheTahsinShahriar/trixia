"use client";
import { useEffect, useRef, useState } from "react";
import { Avatar } from "./Avatar";
import { Icon } from "./Icon";

export type ChatRow = { id: number; seat: number; kind: "chat" | "poke"; body: string; target: number | null };

const QUICK = ["👍", "😂", "😮", "🔥", "GG", "Your turn!"];

/** True when `text` mentions `name` as @name (case-insensitive, whole word). */
export function mentions(text: string, name: string) {
  if (!name) return false;
  const esc = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`@${esc}(?![\\w])`, "i").test(text);
}

function Body({ text, members, me }: { text: string; members: string[]; me: string }) {
  // Highlight @mentions of anyone in the room; mentions of you stand out more.
  const names = [...members].sort((a, b) => b.length - a.length).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (!names.length) return <>{text}</>;
  const parts = text.split(new RegExp(`(@(?:${names.join("|")}))(?![\\w])`, "i"));
  return <>{parts.map((p, i) => i % 2
    ? <span key={i} className={`rounded px-0.5 font-medium ${p.slice(1).toLowerCase() === me.toLowerCase() ? "bg-amber-400/20 text-amber-200" : "text-blue-300"}`}>{p}</span>
    : p)}</>;
}

export function RoomChat({ rows, members, seat, onSend, onPoke }: {
  rows: ChatRow[]; members: string[]; seat: number; onSend: (text: string) => void; onPoke: (to: number) => void;
}) {
  const [text, setText] = useState("");
  const list = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const me = members[seat] ?? "";

  useEffect(() => {
    const el = list.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [rows.length]);

  // @ autocomplete: when the word being typed starts with @, offer matching names.
  const word = /@([^\s@]*)$/.exec(text)?.[1];
  const suggestions = word === undefined ? [] : members.filter((m, i) => i !== seat && m.toLowerCase().startsWith(word.toLowerCase()));
  const complete = (name: string) => { setText(text.replace(/@[^\s@]*$/, `@${name} `)); input.current?.focus(); };

  const submit = (t: string) => { const clean = t.trim(); if (clean) { onSend(clean); setText(""); } };
  const nameOf = (s: number | null) => (s === null ? "someone" : s === seat ? "you" : members[s] ?? `Player ${s + 1}`);

  return (
    <div className="flex flex-col">
      <div className="label px-4 pt-4 pb-2">Chat</div>
      <div ref={list} className="max-h-64 min-h-24 overflow-y-auto px-4 flex flex-col gap-2 text-sm">
        {!rows.length && <p className="text-faint text-xs py-2">Say hi, or type @ to mention someone.</p>}
        {rows.map((r) => r.kind === "poke" ? (
          <div key={r.id} className={`text-xs flex items-center gap-1.5 fade-up ${r.target === seat ? "text-amber-300" : "text-faint"}`}>
            <Icon name="waving_hand" size={14} fill />{r.seat === seat ? "You" : members[r.seat] ?? "Someone"} poked {nameOf(r.target)}
          </div>
        ) : (
          <div key={r.id} className={`flex gap-2 fade-up ${mentions(r.body, me) && r.seat !== seat ? "bg-amber-400/[0.06] -mx-2 px-2 py-1 rounded-md" : ""}`}>
            <Avatar name={members[r.seat] ?? "?"} size={20} />
            <div className="min-w-0">
              <span className="text-xs text-muted">{r.seat === seat ? "You" : members[r.seat] ?? `Player ${r.seat + 1}`}</span>
              <p className="break-words leading-snug"><Body text={r.body} members={members} me={me} /></p>
            </div>
          </div>
        ))}
      </div>
      <div className="flex gap-1 flex-wrap px-4 pt-3">
        {QUICK.map((q) => (
          <button key={q} onClick={() => submit(q)} className="h-7 px-2 rounded-full border border-line text-xs text-muted hover:text-fg hover:bg-white/[0.04] transition-colors">{q}</button>
        ))}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); submit(text); }} className="relative p-3 flex gap-2">
        {suggestions.length > 0 && (
          <div className="absolute bottom-full left-3 right-3 mb-1 rounded-lg border border-line-strong bg-raised shadow-2xl py-1 fade-up">
            {suggestions.map((m) => (
              <button key={m} type="button" onClick={() => complete(m)} className="w-full h-8 px-3 flex items-center gap-2 text-sm hover:bg-white/[0.05]">
                <Avatar name={m} size={18} />{m}
              </button>
            ))}
          </div>
        )}
        <input ref={input} value={text} onChange={(e) => setText(e.target.value)} maxLength={300} placeholder="Message, @ to mention"
          onKeyDown={(e) => { if (e.key === "Tab" && suggestions[0]) { e.preventDefault(); complete(suggestions[0]); } }}
          className="min-w-0 flex-1 h-9 px-3 rounded-md border border-line-strong bg-transparent text-sm outline-none focus:border-white/40" />
        <button disabled={!text.trim()} aria-label="Send" className="h-9 w-9 shrink-0 rounded-md bg-fg text-bg flex items-center justify-center disabled:opacity-30 transition-opacity">
          <Icon name="arrow_upward" size={18} />
        </button>
      </form>
      {members.length > 1 && (
        <div className="px-3 pb-3 -mt-1 flex gap-1 flex-wrap">
          {members.map((m, i) => i !== seat && (
            <button key={i} onClick={() => onPoke(i)} title={`Poke ${m}`} className="h-7 pl-1.5 pr-2.5 rounded-full border border-line text-xs text-muted hover:text-fg hover:bg-white/[0.04] flex items-center gap-1 transition-colors">
              <Icon name="waving_hand" size={14} />Poke {m}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
