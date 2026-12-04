"use client";
import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";
import { useMuted } from "@/lib/sound";
import { RulesSheet } from "./HowToPlay";
import { Fit } from "./Fit";

/** Framed play area with a fullscreen toggle (button or the F key) and, given `rules`, a How to play sheet. */
/** On phones and tablets the stage takes over the whole screen while you play, like an app; `onBack` leaves it. */
export function GameStage({ title, toolbar, children, rules, onBack, inline }: { title: React.ReactNode; toolbar?: React.ReactNode; children: React.ReactNode; rules?: { id: string; name: string }; onBack?: () => void; inline?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [full, setFull] = useState(false);
  const [muted, toggleMute] = useMuted();
  const [help, setHelp] = useState(false);
  useEffect(() => {
    if (!help) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setHelp(false); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [help]);
  // While a game is on screen (inline ones too), a downward swipe mustn't pull-to-refresh and lose the match.
  useEffect(() => {
    const html = document.documentElement;
    html.classList.add("in-game");
    return () => html.classList.remove("in-game");
  }, []);
  // Immersive on small screens: lock the page behind the stage while it covers the viewport.
  useEffect(() => {
    if (inline) return;
    const mq = window.matchMedia("(max-width: 1023px)");
    const lock = () => document.documentElement.classList.toggle("stage-open", mq.matches);
    lock(); mq.addEventListener("change", lock);
    return () => { mq.removeEventListener("change", lock); document.documentElement.classList.remove("stage-open"); };
  }, [inline]);
  const back = onBack ?? (() => history.back());
  useEffect(() => {
    const toggle = () => {
      if (document.fullscreenElement) document.exitFullscreen();
      else ref.current?.requestFullscreen?.().catch(() => {});
    };
    const sync = () => setFull(document.fullscreenElement === ref.current);
    const key = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "f" || e.target instanceof HTMLInputElement) return;
      toggle();
    };
    document.addEventListener("fullscreenchange", sync);
    window.addEventListener("keydown", key);
    return () => { document.removeEventListener("fullscreenchange", sync); window.removeEventListener("keydown", key); };
  }, []);
  const toggle = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else ref.current?.requestFullscreen?.().catch(() => {});
  };
  return (
    <div ref={ref} className={`overflow-clip flex flex-col bg-bg ${full ? "h-dvh" : inline ? "relative rounded-xl border border-line h-[calc(100dvh-9rem)] min-h-[440px] land:h-[calc(100dvh-1rem)] land:min-h-0" : "max-lg:fixed max-lg:inset-0 max-lg:z-50 max-lg:h-dvh max-lg:pt-[env(safe-area-inset-top)] max-lg:pb-[env(safe-area-inset-bottom)] max-lg:pl-[env(safe-area-inset-left)] max-lg:pr-[env(safe-area-inset-right)] lg:relative lg:rounded-xl lg:border lg:border-line lg:h-[calc(100dvh-8.5rem)] lg:min-h-[520px] anim-stage"}`}>
      <div className="h-12 [@media(max-height:500px)]:h-10 px-2 sm:px-4 flex items-center gap-2 sm:gap-3 border-b border-line shrink-0">
        <button onClick={back} aria-label="Back" title="Back"
          className={`${inline ? "hidden" : "lg:hidden"} w-9 h-9 -ml-0.5 rounded-full flex items-center justify-center text-muted hover:text-fg active:bg-white/10 transition-colors shrink-0`}>
          <Icon name="arrow_back" size={22} />
        </button>
        <div className="font-medium text-sm truncate min-w-0">{title}</div>
        <div className="ml-auto flex items-center gap-1.5 shrink-0">
          {toolbar}
          {rules && (
            <button onClick={() => setHelp(true)} title="How to play" aria-label="How to play"
              className="w-9 h-9 sm:w-8 sm:h-8 rounded-lg sm:rounded-md border border-line hover:bg-white/5 active:scale-90 transition flex items-center justify-center text-muted hover:text-fg transition-colors">
              <Icon name="menu_book" size={18} />
            </button>
          )}
          <button onClick={toggleMute} title={muted ? "Unmute sounds" : "Mute sounds"} aria-label={muted ? "Unmute sounds" : "Mute sounds"}
            className="w-9 h-9 sm:w-8 sm:h-8 rounded-lg sm:rounded-md border border-line hover:bg-white/5 active:scale-90 transition flex items-center justify-center text-muted hover:text-fg transition-colors">
            <Icon name={muted ? "volume_off" : "volume_up"} />
          </button>
          <button onClick={toggle} title={full ? "Exit fullscreen (F)" : "Fullscreen (F)"} aria-label="Toggle fullscreen"
            className="w-9 h-9 sm:w-8 sm:h-8 rounded-lg sm:rounded-md border border-line hover:bg-white/5 active:scale-90 transition flex items-center justify-center text-muted hover:text-fg transition-colors">
<Icon name={full ? "fullscreen_exit" : "fullscreen"} />
          </button>
        </div>
      </div>
      {/* Size container: boards size themselves with cqw/cqh so they always fit, including fullscreen. */}
      <div className="flex-1 min-h-0 p-2 sm:p-4 lg:p-6 [@media(max-height:500px)]:p-1.5 bg-[radial-gradient(ellipse_at_center,rgb(255_255_255/0.03),transparent_70%)]">
        <div className="w-full h-full [container-type:size] flex items-center-safe justify-center-safe overflow-hidden"><Fit>{children}</Fit></div>
      </div>
      {rules && <RulesSheet id={rules.id} title={rules.name} open={help} onClose={() => setHelp(false)} />}
    </div>
  );
}
