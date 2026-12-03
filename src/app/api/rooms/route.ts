import { randomBytes, randomUUID } from "node:crypto";
import { db, ROOM_TTL } from "@/lib/db";

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O/1/I/L

export async function POST(req: Request) {
  const { name } = await req.json().catch(() => ({}));
  const q = await db();
  // Lazy cleanup: drop rooms idle past the TTL.
  await q`DELETE FROM rooms WHERE updated_at < now() - ${ROOM_TTL}::interval`;
  const token = randomUUID();
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = [...randomBytes(5)].map((b) => ALPHABET[b % ALPHABET.length]).join("");
    const rows = await q`INSERT INTO rooms (code, members) VALUES (${code}, ${JSON.stringify([{ name: String(name || "Host").slice(0, 20), token }])})
      ON CONFLICT DO NOTHING RETURNING code`;
    if (rows.length) return Response.json({ code, token, seat: 0 });
  }
  return Response.json({ error: "Could not allocate a room" }, { status: 500 });
}
