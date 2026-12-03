"use client";

const key = (code: string) => `trixia.seat.${code.toUpperCase()}`;
const LAST = "trixia.lastRoom";
export const loadSeat = (code: string) => (typeof window === "undefined" ? null : localStorage.getItem(key(code)));
export function saveSeat(code: string, token: string) {
  localStorage.setItem(key(code), token);
  localStorage.setItem(LAST, JSON.stringify({ code: code.toUpperCase(), at: Date.now() }));
}
/** The most recent room this browser joined, if it could still be alive (rooms expire after 2h idle). */
export function lastRoom(): string | null {
  try {
    const r = JSON.parse(localStorage.getItem(LAST) || "null");
    return r && Date.now() - r.at < 2 * 3600_000 ? r.code : null;
  } catch {
    return null;
  }
}
