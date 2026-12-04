import { randomUUID } from "node:crypto";
import { db, ROOM_TTL, type Member } from "@/lib/db";

const MAX_MEMBERS = 10;
type RoomRow = { code: string; members: Member[]; game: string | null; match: number; seats: number; lineup: number[] | null; aim: Aim | null; aim_at: string | null };
/** The aim someone is lining up: who, for which match and move, and the game's own aim data. */
type Aim = { seat: number; match: number; idx: number; data: unknown };
/** Member indices playing, in seat order. Everyone else watches. */
const lineupOf = (r: RoomRow) => r.lineup ?? [...Array(Math.min(r.seats, r.members.length)).keys()];

async function load(code: string) {
  const q = await db();
  const rows = await q`SELECT * FROM rooms WHERE code = ${code.toUpperCase()} AND updated_at > now() - ${ROOM_TTL}::interval`;
  return { q, room: rows[0] as RoomRow | undefined };
}

const publicRoom = (r: RoomRow) => ({
  members: r.members.map((m) => m.name), game: r.game, match: r.match, seats: r.seats, lineup: lineupOf(r),
});

/** Poll: room info plus moves of the current match after `since`. */
export async function GET(req: Request, ctx: RouteContext<"/api/rooms/[code]">) {
  const { code } = await ctx.params;
  const { q, room } = await load(code);
  if (!room) return Response.json({ error: "Room not found or expired" }, { status: 404 });
  // Live aim, fresh within the last few seconds. `?aim=1` asks for nothing else (the fast poll while watching a shot).
  const fresh = room.aim && room.aim_at && Date.now() - new Date(room.aim_at).getTime() < 4000 && room.aim.match === room.match ? room.aim : null;
  if (new URL(req.url).searchParams.get("aim")) return Response.json({ aim: fresh });
  const url = new URL(req.url);
  // Handshakes addressed to the caller (identified by their seat token), after the last one they've seen.
  const me = room.members.findIndex((m) => m.token === url.searchParams.get("t"));
  const sigAfter = Number(url.searchParams.get("sig") ?? 0);
  const signals = me < 0 ? [] : (await q`SELECT id, from_seat, body FROM signals WHERE code = ${room.code} AND to_seat = ${me} AND id > ${sigAfter} AND at > now() - interval '25 seconds' ORDER BY id`)
    .map((s) => ({ id: Number(s.id), from: s.from_seat as number, body: s.body as string }));
  const since = Number(url.searchParams.get("since") ?? -1);
  const moves = await q`SELECT idx, seat, data FROM moves WHERE code = ${room.code} AND match = ${room.match} AND idx > ${since} ORDER BY idx`;
  // Chat: everything after the last id the client has seen; on first load, the latest 50.
  const after = Number(new URL(req.url).searchParams.get("chat") ?? -1);
  const chat = after < 0
    ? (await q`SELECT id, seat, kind, body, target FROM chat WHERE code = ${room.code} ORDER BY id DESC LIMIT 50`).reverse()
    : await q`SELECT id, seat, kind, body, target FROM chat WHERE code = ${room.code} AND id > ${after} ORDER BY id`;
  // Someone still has the room open: keep it alive (at most one write every 5 minutes).
  await q`UPDATE rooms SET updated_at = now() WHERE code = ${room.code} AND updated_at < now() - interval '5 minutes'`;
  return Response.json({ room: publicRoom(room), moves, chat: chat.map((m) => ({ ...m, id: Number(m.id) })), aim: fresh, signals });
}

/** Actions: join | rename | move | aim | signal | start | chat | poke */
export async function POST(req: Request, ctx: RouteContext<"/api/rooms/[code]">) {
  const { code } = await ctx.params;
  const body = await req.json().catch(() => ({}));
  const { q, room } = await load(code);
  if (!room) return Response.json({ error: "Room not found or expired" }, { status: 404 });
  const seat = room.members.findIndex((m) => m.token === body.token);

  if (body.action === "join") {
    if (seat >= 0) return Response.json({ seat, token: body.token });
    if (room.members.length >= MAX_MEMBERS) return Response.json({ error: "Room is full" }, { status: 409 });
    const token = randomUUID();
    const members = [...room.members, { name: String(body.name || "Guest").slice(0, 20), token }];
    // Guard against two simultaneous joins by checking the member count we read.
    const rows = await q`UPDATE rooms SET members = ${JSON.stringify(members)}, updated_at = now()
      WHERE code = ${room.code} AND jsonb_array_length(members) = ${room.members.length} RETURNING code`;
    if (!rows.length) return Response.json({ error: "Try again" }, { status: 409 });
    return Response.json({ seat: members.length - 1, token });
  }

  if (seat < 0) return Response.json({ error: "Not in this room" }, { status: 403 });

  if (body.action === "rename") {
    const name = String(body.name || "").trim().slice(0, 20);
    if (!name) return Response.json({ error: "Name required" }, { status: 400 });
    const members = room.members.map((m, i) => (i === seat ? { ...m, name } : m));
    await q`UPDATE rooms SET members = ${JSON.stringify(members)}, updated_at = now() WHERE code = ${room.code}`;
    return Response.json({ ok: true });
  }

  if (body.action === "start") {
    if (seat !== 0) return Response.json({ error: "Only the host picks the game" }, { status: 403 });
    // The host picks who plays: `lineup` lists member indices in seat order.
    const picked = Array.isArray(body.lineup) ? body.lineup : [...Array(Number(body.seats) || 2).keys()];
    const lineup = [...new Set((picked as unknown[]).map(Number))].filter((i: number) => Number.isInteger(i) && i >= 0 && i < room.members.length) as number[];
    if (lineup.length < 2) return Response.json({ error: "Pick at least two players" }, { status: 400 });
    await q`UPDATE rooms SET game = ${String(body.game)}, seats = ${lineup.length}, lineup = ${JSON.stringify(lineup)}, match = match + 1, updated_at = now() WHERE code = ${room.code}`;
    return Response.json({ ok: true });
  }

  if (body.action === "signal") {
    const to = Number(body.to), text = String(body.body ?? "");
    if (seat < 0 || !Number.isInteger(to) || to < 0 || to >= room.members.length || to === seat) return Response.json({ error: "Bad signal" }, { status: 400 });
    if (text.length > 12000) return Response.json({ error: "Too big" }, { status: 400 });
    await q`DELETE FROM signals WHERE at < now() - interval '5 minutes'`;
    await q`INSERT INTO signals (code, from_seat, to_seat, body) VALUES (${room.code}, ${seat}, ${to}, ${text})`;
    return Response.json({ ok: true });
  }

  if (body.action === "aim") {
    if (body.match !== room.match || !lineupOf(room).includes(seat)) return Response.json({ ok: false });
    const data = JSON.stringify(body.data ?? null);
    if (data.length > 400) return Response.json({ error: "Too big" }, { status: 400 });
    const aim: Aim = { seat, match: room.match, idx: Number(body.idx) || 0, data: body.data ?? null };
    await q`UPDATE rooms SET aim = ${JSON.stringify(aim)}, aim_at = now() WHERE code = ${room.code}`;
    return Response.json({ ok: true });
  }

  if (body.action === "move") {
    if (body.match !== room.match) return Response.json({ error: "Stale match" }, { status: 409 });
    if (!lineupOf(room).includes(seat)) return Response.json({ error: "Spectators cannot move" }, { status: 403 });
    try {
      await q`INSERT INTO moves (code, match, idx, seat, data) VALUES (${room.code}, ${room.match}, ${Number(body.idx)}, ${seat}, ${JSON.stringify(body.data)})`;
    } catch {
      return Response.json({ error: "Move conflict" }, { status: 409 });
    }
    await q`UPDATE rooms SET updated_at = now() WHERE code = ${room.code}`;
    return Response.json({ ok: true });
  }

  if (body.action === "chat") {
    const text = String(body.text ?? "").trim().slice(0, 300);
    if (!text) return Response.json({ error: "Empty message" }, { status: 400 });
    await q`INSERT INTO chat (code, seat, kind, body) VALUES (${room.code}, ${seat}, 'chat', ${text})`;
    await q`UPDATE rooms SET updated_at = now() WHERE code = ${room.code}`;
    return Response.json({ ok: true });
  }

  if (body.action === "poke") {
    const to = Number(body.to);
    if (!Number.isInteger(to) || to < 0 || to >= room.members.length || to === seat) return Response.json({ error: "Nobody to poke" }, { status: 400 });
    // One poke every 10 seconds per player, so it stays a nudge and not spam.
    const recent = await q`SELECT 1 FROM chat WHERE code = ${room.code} AND seat = ${seat} AND kind = 'poke' AND at > now() - interval '10 seconds'`;
    if (recent.length) return Response.json({ error: "Easy, you just poked" }, { status: 429 });
    await q`INSERT INTO chat (code, seat, kind, target) VALUES (${room.code}, ${seat}, 'poke', ${to})`;
    return Response.json({ ok: true });
  }

  return Response.json({ error: "Unknown action" }, { status: 400 });
}
