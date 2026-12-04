// The dictionary for Word Tiles, fetched once on demand (about 40,000 common words) and kept for the session.
let set: Set<string> | null = null;
let byLength: string[][] | null = null;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

export function loadDict(): Promise<void> {
  if (!loading) {
    loading = fetch("/words.txt?v=3")
      .then((r) => r.text())
      .then((text) => {
        const words = text.split("\n").filter(Boolean);
        set = new Set(words);
        byLength = [];
        for (const w of words) (byLength[w.length] ??= []).push(w);
        listeners.forEach((f) => f());
      })
      .catch(() => { loading = null; }); // allow a retry
  }
  return loading;
}
// Start downloading as soon as the game's code reaches the browser.
if (typeof window !== "undefined") loadDict();

export const dictReady = () => set !== null;
export const isWord = (w: string) => set?.has(w.toLowerCase()) ?? false;
/** Words of exactly `n` letters (lowercase), or [] until loaded. */
export const wordsOfLength = (n: number) => byLength?.[n] ?? [];
/** For useSyncExternalStore: re-render when the dictionary arrives. */
export function onDict(cb: () => void) { listeners.add(cb); return () => listeners.delete(cb); }
