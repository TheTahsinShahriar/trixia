import { neon } from "@neondatabase/serverless";

let ready: Promise<unknown> | null = null;

export function sql() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  return neon(url);
}

/** Creates tables on first use, so a fresh Neon database needs no migration step. */
export async function db() {
  const q = sql();
  ready ??= (async () => {
    await q`CREATE TABLE IF NOT EXISTS rooms (
      code text PRIMARY KEY,
      members jsonb NOT NULL DEFAULT '[]',
      game text,
      match int NOT NULL DEFAULT 0,
      seats int NOT NULL DEFAULT 2,
      updated_at timestamptz NOT NULL DEFAULT now()
    )`;
    await q`CREATE TABLE IF NOT EXISTS moves (
      code text NOT NULL REFERENCES rooms(code) ON DELETE CASCADE,
      match int NOT NULL,
      idx int NOT NULL,
      seat int NOT NULL,
      data jsonb NOT NULL,
      PRIMARY KEY (code, match, idx)
    )`;
    await q`CREATE TABLE IF NOT EXISTS chat (
      id bigserial PRIMARY KEY,
      code text NOT NULL REFERENCES rooms(code) ON DELETE CASCADE,
      seat int NOT NULL,
      kind text NOT NULL,
      body text NOT NULL DEFAULT '',
      target int,
      at timestamptz NOT NULL DEFAULT now()
    )`;
    // Which members play the current match, in seat order (null: the first `seats` members).
    await q`ALTER TABLE rooms ADD COLUMN IF NOT EXISTS lineup jsonb`;
    // Live aim: the player lining up a shot overwrites this a few times a second so others can watch it.
    await q`ALTER TABLE rooms ADD COLUMN IF NOT EXISTS aim jsonb`;
    await q`ALTER TABLE rooms ADD COLUMN IF NOT EXISTS aim_at timestamptz`;
    await q`CREATE INDEX IF NOT EXISTS chat_code_id ON chat (code, id)`;
    // Direct-connection handshakes between room members (WebRTC offers and answers), read once and kept briefly.
    await q`CREATE TABLE IF NOT EXISTS signals (
      id bigserial PRIMARY KEY,
      code text NOT NULL,
      from_seat int NOT NULL,
      to_seat int NOT NULL,
      body text NOT NULL,
      at timestamptz NOT NULL DEFAULT now()
    )`;
    await q`CREATE INDEX IF NOT EXISTS signals_to ON signals (code, to_seat, id)`;
  })().catch((e) => { ready = null; throw e; });
  await ready;
  return q;
}

export const ROOM_TTL = "2 hours";
export type Member = { name: string; token: string };
