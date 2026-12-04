"use client";
// Local multiplayer without internet: phones on the same Wi-Fi or hotspot connect directly over WebRTC.
// With no server, the two phones swap their connection details as QR codes: the host shows an invite,
// the guest scans it and shows a reply, the host scans the reply. No STUN/TURN servers: local addresses only.

export type Channel = { send: (msg: unknown) => void; close: () => void };

const CONFIG: RTCConfiguration = { iceServers: [] };
/** Online rooms: free public STUN servers let two devices behind home routers find a direct path. No relay. */
export const ONLINE: RTCConfiguration = { iceServers: [{ urls: ["stun:stun.l.google.com:19302", "stun:stun.cloudflare.com:3478"] }] };

async function pack(desc: RTCSessionDescriptionInit): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify({ t: desc.type, s: desc.sdp }));
  const zipped = new Uint8Array(await new Response(new Blob([json]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer());
  let bin = ""; for (const b of zipped) bin += String.fromCharCode(b);
  return "TX1" + btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function unpack(code: string): Promise<RTCSessionDescriptionInit> {
  if (!code.startsWith("TX1")) throw new Error("Not a Trixia code");
  const b64 = code.slice(3).replace(/-/g, "+").replace(/_/g, "/");
  const bytes = Uint8Array.from(atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4)), (c) => c.charCodeAt(0));
  const text = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text();
  const { t, s } = JSON.parse(text);
  return { type: t, sdp: s };
}

/** Wait until the browser has listed every local address, so the code is complete on its own. */
function gathered(pc: RTCPeerConnection) {
  return new Promise<void>((resolve) => {
    if (pc.iceGatheringState === "complete") return resolve();
    const done = () => { if (pc.iceGatheringState === "complete") resolve(); };
    pc.addEventListener("icegatheringstatechange", done);
    setTimeout(resolve, 4000); // enough for local addresses; don't hang if one interface is slow
  });
}

function wire(pc: RTCPeerConnection, dc: RTCDataChannel, onMessage: (m: unknown) => void, onOpen: () => void, onClose: () => void): Channel {
  dc.onopen = onOpen;
  dc.onmessage = (e) => { try { onMessage(JSON.parse(e.data)); } catch {} };
  dc.onclose = onClose;
  pc.onconnectionstatechange = () => { if (pc.connectionState === "failed" || pc.connectionState === "closed") onClose(); };
  return {
    send: (m) => { if (dc.readyState === "open") dc.send(JSON.stringify(m)); },
    close: () => { dc.close(); pc.close(); },
  };
}

type Handlers = { onMessage: (m: unknown) => void; onOpen: () => void; onClose: () => void };

/** Host side, one per guest: makes the invite code, then finishes with the guest's reply code. */
export async function invite(h: Handlers, config: RTCConfiguration = CONFIG) {
  const pc = new RTCPeerConnection(config);
  const dc = pc.createDataChannel("game", { ordered: true });
  const channel = wire(pc, dc, h.onMessage, h.onOpen, h.onClose);
  await pc.setLocalDescription(await pc.createOffer());
  await gathered(pc);
  return {
    code: await pack(pc.localDescription!.toJSON()),
    channel,
    accept: async (reply: string) => pc.setRemoteDescription(await unpack(reply)),
  };
}

/** Guest side: takes the host's invite code and returns the reply code to show the host. */
export async function answer(inviteCode: string, h: Handlers, config: RTCConfiguration = CONFIG) {
  const pc = new RTCPeerConnection(config);
  let channel: Channel | null = null;
  const ready = new Promise<Channel>((resolve) => {
    pc.ondatachannel = (e) => { channel = wire(pc, e.channel, h.onMessage, h.onOpen, h.onClose); resolve(channel); };
  });
  await pc.setRemoteDescription(await unpack(inviteCode));
  await pc.setLocalDescription(await pc.createAnswer());
  await gathered(pc);
  return { code: await pack(pc.localDescription!.toJSON()), ready, close: () => { channel?.close(); pc.close(); } };
}
