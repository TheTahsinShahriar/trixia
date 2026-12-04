import { execFile } from "node:child_process";
import { promisify } from "node:util";

// Dev server only: runs scripts/export-cards.mjs against this server to fill in missing card images.
export async function POST(req: Request) {
  if (process.env.NODE_ENV !== "development") return new Response("Not found", { status: 404 });
  const port = new URL(req.url).port || "3000";
  const { stdout } = await promisify(execFile)(process.execPath, ["scripts/export-cards.mjs", port], { cwd: process.cwd(), timeout: 600_000 });
  return Response.json({ count: stdout.split("\n").filter(Boolean).length });
}
