// Replaceable artwork for any game: public/assets/<set>/<key>.png, listed in public/assets/<set>/manifest.json
// (key → version). A piece with no image keeps its built-in drawing. Edit sets in Maintenance (dev server only).
import { useSyncExternalStore } from "react";

type Manifest = Record<string, number>;
const manifests = new Map<string, Manifest>();
const loading = new Set<string>();
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((f) => f());

export function loadAssets(set: string, force = false) {
  if (typeof window === "undefined" || (loading.has(set) && !force)) return;
  loading.add(set);
  fetch(`/assets/${set}/manifest.json`, { cache: force ? "reload" : "default" })
    .then((r) => (r.ok ? r.json() : {}))
    .then((m: Manifest) => { manifests.set(set, m); notify(); })
    .catch(() => manifests.set(set, {}));
}
export function setManifest(set: string, m: Manifest) { manifests.set(set, m); notify(); }

/** Artwork file: the full PNG on the dev server, the small WebP that `next build` makes (scripts/webp.mjs) in production. */
export const artFile = (png: string) => (process.env.NODE_ENV === "production" ? png.replace(/.png$/, ".webp") : png);

export function assetUrl(set: string, key: string): string | null {
  const v = manifests.get(set)?.[key];
  return v ? `/assets/${set}/${artFile(`${key}.png`)}?v=${v}` : null;
}
/** The image for `key` in `set`, or null to use the built-in drawing. */
export function useAsset(set: string, key: string): string | null {
  return useSyncExternalStore(
    (cb) => { loadAssets(set); listeners.add(cb); return () => listeners.delete(cb); },
    () => assetUrl(set, key),
    () => null,
  );
}

/** Every image in a set at once (key → url), for components that draw many pieces. */
export function useAssetSet(set: string): Record<string, string> {
  const m = useSyncExternalStore(
    (cb) => { loadAssets(set); listeners.add(cb); return () => listeners.delete(cb); },
    () => manifests.get(set) ?? EMPTY,
    () => EMPTY,
  );
  return urlsOf(set, m);
}
const EMPTY: Manifest = {};
const urlCache = new WeakMap<Manifest, Record<string, string>>();
function urlsOf(set: string, m: Manifest) {
  let u = urlCache.get(m);
  if (!u) { u = Object.fromEntries(Object.entries(m).map(([k, v]) => [k, `/assets/${set}/${artFile(`${k}.png`)}?v=${v}`])); urlCache.set(m, u); }
  return u;
}
