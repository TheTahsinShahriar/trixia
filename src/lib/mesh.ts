"use client";
import { invite, answer, ONLINE, type Channel } from "./p2p";

// Direct connections between the members of an online room, on top of the room server (the hybrid model).
// The server stays the record of every move; these links only carry what has to be fast: live aim, and a nudge
// when someone moves so the others fetch it at once instead of waiting for their next poll.
//
// Each pair of members connects once: the lower seat makes the offer, the higher seat answers. Offers and
// answers travel through the room server as "signals". Free public STUN helps devices behind home routers find
// each other; there's no relay, so some networks (often mobile data) can't connect directly. Those pairs simply
// keep using the server, and nothing else changes.

type Signal = { k: "offer" | "answer" | "hello"; n: string; code?: string };
type Peer = { n: string; channel: Channel | null; open: boolean; accept?: (code: string) => Promise<void>; close: () => void; timer?: ReturnType<typeof setTimeout> };

export class Mesh {
  private peers = new Map<number, Peer>();
  private dead = false;
  private retries = new Map<number, number>();
  private nextTry = new Map<number, number>(); // no new attempt with this seat before this time
  private helloed = new Set<number>();
  private seen = new Set<string>();

  constructor(
    private me: number,
    private signal: (to: number, body: string) => void,
    private onMessage: (from: number, msg: unknown) => void,
    private onChange: () => void,
  ) {}

  /** Seats with an open direct link. */
  get direct(): Set<number> { return new Set([...this.peers].filter(([, p]) => p.open).map(([s]) => s)); }

  /** Call with the room's member count whenever it may have changed: links any new member. */
  sync(members: number) {
    if (this.dead) return;
    for (let s = 0; s < members; s++) {
      if (s === this.me || this.peers.has(s) || Date.now() < (this.nextTry.get(s) ?? 0)) continue;
      if (this.me < s) this.call(s);
      else if (!this.helloed.has(s)) { this.helloed.add(s); this.send(s, { k: "hello", n: nonce() }); } // "I'm here": the lower seat (re)starts the link
    }
  }

  /** A handshake message from the room server. */
  async receive(from: number, raw: string) {
    if (this.dead) return;
    let sig: Signal;
    try { sig = JSON.parse(raw); } catch { return; }
    // Overlapping polls can deliver the same signal twice: handle each one once.
    const id = `${from}:${sig.k}:${sig.n}`;
    if (this.seen.has(id)) return;
    this.seen.add(id);
    if (sig.k === "hello" && this.me < from) { this.drop(from); this.call(from); return; }
    if (sig.k === "offer" && this.me > from && sig.code) {
      this.drop(from);
      const peer: Peer = { n: sig.n, channel: null, open: false, close: () => {} };
      this.peers.set(from, peer);
      try {
        const a = await answer(sig.code, this.handlers(from, peer), ONLINE);
        peer.close = a.close;
        a.ready.then((ch) => { peer.channel = ch; });
        this.send(from, { k: "answer", n: sig.n, code: a.code });
        this.expire(from, peer);
      } catch { this.drop(from); }
      return;
    }
    if (sig.k === "answer" && sig.code) {
      const peer = this.peers.get(from);
      if (peer?.accept && peer.n === sig.n) { const accept = peer.accept; peer.accept = undefined; accept(sig.code).catch(() => this.drop(from)); }
    }
  }

  /** Send to everyone directly linked. Returns the seats it reached. */
  broadcast(msg: unknown): Set<number> {
    const reached = new Set<number>();
    for (const [s, p] of this.peers) if (p.open && p.channel) { p.channel.send(msg); reached.add(s); }
    return reached;
  }

  close() {
    this.dead = true;
    for (const s of [...this.peers.keys()]) this.drop(s);
  }

  private async call(to: number) {
    const n = nonce();
    const peer: Peer = { n, channel: null, open: false, close: () => {} };
    this.peers.set(to, peer);
    try {
      const inv = await invite(this.handlers(to, peer), ONLINE);
      if (this.peers.get(to) !== peer) { inv.channel.close(); return; }
      peer.channel = inv.channel; peer.close = inv.channel.close; peer.accept = inv.accept;
      this.send(to, { k: "offer", n, code: inv.code });
      this.expire(to, peer);
    } catch { this.drop(to); }
  }

  /** Give up on a link that hasn't opened in time, then try again later (a few times at most). */
  private expire(seat: number, peer: Peer) {
    peer.timer = setTimeout(() => {
      if (peer.open || this.peers.get(seat) !== peer) return;
      this.drop(seat);
      const tries = (this.retries.get(seat) ?? 0) + 1;
      this.retries.set(seat, tries);
      this.nextTry.set(seat, tries < 3 ? Date.now() + 20000 * tries : Infinity); // then stay on the server path
      this.helloed.delete(seat);
    }, 20000);
  }

  private handlers(seat: number, peer: Peer) {
    return {
      onMessage: (m: unknown) => this.onMessage(seat, m),
      onOpen: () => { peer.open = true; this.retries.delete(seat); this.onChange(); },
      onClose: () => { if (this.peers.get(seat) === peer) { this.peers.delete(seat); this.onChange(); } },
    };
  }

  private drop(seat: number) {
    const p = this.peers.get(seat);
    if (!p) return;
    clearTimeout(p.timer);
    this.peers.delete(seat);
    try { p.close(); } catch {}
    if (p.open) this.onChange();
  }

  private send(to: number, s: Signal) { this.signal(to, JSON.stringify(s)); }
}

const nonce = () => Math.random().toString(36).slice(2, 10);
