import { env } from "cloudflare:workers";
import { ensureOperationalSchema } from "../../../../db/runtime";

function authorized(request: Request) {
  const runtime = env as unknown as Record<string, string | undefined>;
  return Boolean(runtime.DEVICE_ADMIN_KEY && request.headers.get("x-admin-key") === runtime.DEVICE_ADMIN_KEY);
}

export async function GET(request: Request) {
  if (!authorized(request)) return Response.json({ code: 1001, msg: "unauthorized", data: null }, { status: 401 });
  const db = await ensureOperationalSchema();
  const rows = await db.prepare(`SELECT id, message_id, claimed_device_id, event_type, event_time, reason_code,
    reason_detail, raw_json, replay_status, created_at FROM ingest_quarantine ORDER BY id DESC LIMIT 200`).all();
  return Response.json({ code: 0, msg: "success", data: rows.results });
}

export async function PATCH(request: Request) {
  if (!authorized(request)) return Response.json({ code: 1001, msg: "unauthorized", data: null }, { status: 401 });
  const input = await request.json() as { id?: number; replayStatus?: "pending" | "queued" | "resolved" };
  if (!Number.isInteger(input.id) || !["pending", "queued", "resolved"].includes(input.replayStatus ?? "")) {
    return Response.json({ code: 1002, msg: "id and valid replayStatus are required", data: null }, { status: 400 });
  }
  const db = await ensureOperationalSchema();
  await db.prepare("UPDATE ingest_quarantine SET replay_status = ? WHERE id = ?").bind(input.replayStatus, input.id).run();
  return Response.json({ code: 0, msg: "status updated; replay with a fresh timestamp and signature", data: { id: input.id, replayStatus: input.replayStatus } });
}
