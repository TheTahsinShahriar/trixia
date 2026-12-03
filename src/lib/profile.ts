"use client";
import { useEffect, useState } from "react";

export type Profile = { nickname: string; xp: number; coins: number; wins: number; played: number };
const KEY = "trixia.profile";
const empty: Profile = { nickname: "", xp: 0, coins: 0, wins: 0, played: 0 };

export function loadProfile(): Profile {
  if (typeof window === "undefined") return empty;
  try {
    return { ...empty, ...JSON.parse(localStorage.getItem(KEY) || "{}") };
  } catch {
    return empty;
  }
}

export function saveProfile(p: Profile) {
  localStorage.setItem(KEY, JSON.stringify(p));
  window.dispatchEvent(new Event("trixia-profile"));
}

export function reward(won: boolean, xp = won ? 25 : 5) {
  const p = loadProfile();
  saveProfile({ ...p, xp: p.xp + xp, coins: p.coins + (won ? 10 : 1), wins: p.wins + (won ? 1 : 0), played: p.played + 1 });
}

export function useProfile(): [Profile, (p: Profile) => void] {
  const [p, setP] = useState<Profile>(empty);
  useEffect(() => {
    const sync = () => setP(loadProfile());
    sync();
    window.addEventListener("trixia-profile", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("trixia-profile", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  return [p, saveProfile];
}
