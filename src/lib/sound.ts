"use client";
import { useEffect, useState } from "react";

// Sound effects by Kenney (kenney.nl), CC0. Files live in public/sounds.
const VARIANTS: Record<string, number> = { place: 3, capture: 2, dice: 3, strike: 2 };
export type Sound = "place" | "capture" | "dice" | "strike" | "pocket" | "slide" | "click" | "select" | "error" | "win" | "lose" | "join";

const KEY = "trixia.muted";
let ctx: AudioContext | null = null;
const buffers = new Map<string, Promise<AudioBuffer | null>>();

export const isMuted = () => typeof window !== "undefined" && localStorage.getItem(KEY) === "1";

function load(file: string) {
  if (!buffers.has(file)) {
    buffers.set(file, fetch(`/sounds/${file}.mp3`).then((r) => r.arrayBuffer()).then((b) => ctx!.decodeAudioData(b)).catch(() => null));
  }
  return buffers.get(file)!;
}

/** Plays a sound (a random variant when there are several). Silent when muted or before any user gesture. */
export async function play(name: Sound, volume = 0.6) {
  if (typeof window === "undefined" || isMuted()) return;
  ctx ??= new AudioContext();
  if (ctx.state === "suspended") await ctx.resume().catch(() => {});
  const n = VARIANTS[name];
  const buf = await load(n ? `${name}-${1 + Math.floor(Math.random() * n)}` : name);
  if (!buf) return;
  const src = ctx.createBufferSource();
  const gain = ctx.createGain();
  gain.gain.value = volume;
  src.buffer = buf;
  src.playbackRate.value = 0.95 + Math.random() * 0.1; // slight variation so repeats don't sound robotic
  src.connect(gain).connect(ctx.destination);
  src.start();
}

export function useMuted(): [boolean, () => void] {
  const [muted, setMuted] = useState(false);
  useEffect(() => {
    const sync = () => setMuted(isMuted());
    sync();
    window.addEventListener("trixia-muted", sync);
    return () => window.removeEventListener("trixia-muted", sync);
  }, []);
  const toggle = () => {
    localStorage.setItem(KEY, isMuted() ? "0" : "1");
    window.dispatchEvent(new Event("trixia-muted"));
  };
  return [muted, toggle];
}
