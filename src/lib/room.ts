"use client";

const key = (code: string) => `trixia.seat.${code.toUpperCase()}`;
export const loadSeat = (code: string) => (typeof window === "undefined" ? null : localStorage.getItem(key(code)));
export const saveSeat = (code: string, token: string) => localStorage.setItem(key(code), token);
