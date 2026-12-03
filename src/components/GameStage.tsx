"use client";
import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";
import { useMuted } from "@/lib/sound";

/** Framed play area with a fullscreen toggle (button or the F key). */
export function GameStage({ title, toolbar, children }: { title: React.ReactNode; toolbar?: React.ReactNode; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [full, setFull] = useState(false);
  const [muted, toggleMute] = useMuted();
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
    <div ref={ref} className={`flex flex-col bg-bg ${full ? "h-dvh" : "rounded-xl border border-line h-[calc(100dvh-11.5rem)] lg:h-[calc(100dvh-8.5rem)] min-h-[520px]"}`}>
      <div className="h-12 px-3 sm:px-4 flex items-center gap-3 border-b border-line shrink-0">
        <div className="font-medium text-sm truncate">{title}</div>
        <div className="ml-auto flex items-center gap-1.5">
          {toolbar}
          <button onClick={toggleMute} title={muted ? "Unmute sounds" : "Mute sounds"} aria-label={muted ? "Unmute sounds" : "Mute sounds"}
            className="w-8 h-8 rounded-md border border-line hover:bg-white/5 flex items-center justify-center text-muted hover:text-fg transition-colors">
            <Icon name={muted ? "volume_off" : "volume_up"} />
          </button>
          <button onClick={toggle} title={full ? "Exit fullscreen (F)" : "Fullscreen (F)"} aria-label="Toggle fullscreen"
            className="w-8 h-8 rounded-md border border-line hover:bg-white/5 flex items-center justify-center text-muted hover:text-fg transition-colors">
<Icon name={full ? "fullscreen_exit" : "fullscreen"} />
          </button>
        </div>
      </div>
      {/* Size container: boards size themselves with cqw/cqh so they always fit, including fullscreen. */}
      <div className="flex-1 min-h-0 p-3 sm:p-6 bg-[radial-gradient(ellipse_at_center,rgb(255_255_255/0.03),transparent_70%)]">
        <div className="w-full h-full [container-type:size] flex items-center justify-center overflow-auto">{children}</div>
      </div>
    </div>
  );
}
