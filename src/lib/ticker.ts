"use client";

// Timers that keep running in background tabs.
// Browsers throttle setTimeout/setInterval on hidden pages (down to once a minute after a while),
// which would freeze online polling and the computer's moves. Timers inside a dedicated Web Worker
// are not throttled that way, so the worker ticks and the page reacts.

const SRC = `const t = {};
onmessage = (e) => {
  const { id, ms, repeat, cancel } = e.data;
  if (cancel) { clearTimeout(t[id]); clearInterval(t[id]); delete t[id]; return; }
  t[id] = (repeat ? setInterval : setTimeout)(() => { postMessage(id); if (!repeat) delete t[id]; }, ms);
};`;

let worker: Worker | null = null;
let seq = 0;
const handlers = new Map<number, () => void>();

function get(): Worker | null {
  if (typeof window === "undefined" || typeof Worker === "undefined") return null;
  if (!worker) {
    try {
      worker = new Worker(URL.createObjectURL(new Blob([SRC], { type: "text/javascript" })));
      worker.onmessage = (e) => handlers.get(e.data)?.();
    } catch {
      return null; // e.g. a strict CSP: fall back to normal timers
    }
  }
  return worker;
}

function schedule(fn: () => void, ms: number, repeat: boolean): () => void {
  const w = get();
  if (!w) {
    const h = repeat ? setInterval(fn, ms) : setTimeout(fn, ms);
    return () => (repeat ? clearInterval(h) : clearTimeout(h));
  }
  const id = ++seq;
  handlers.set(id, repeat ? fn : () => { handlers.delete(id); fn(); });
  w.postMessage({ id, ms, repeat });
  return () => { handlers.delete(id); w.postMessage({ id, cancel: true }); };
}

/** Like setInterval, but keeps ticking in background tabs. Returns a cancel function. */
export const every = (ms: number, fn: () => void) => schedule(fn, ms, true);
/** Like setTimeout, but fires on time in background tabs. Returns a cancel function. */
export const after = (ms: number, fn: () => void) => schedule(fn, ms, false);
