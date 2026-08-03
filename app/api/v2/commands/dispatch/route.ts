import { env } from "cloudflare:workers";
import { ensureOperationalSchema } from "../../../../../db/runtime";

export async function POST(request: Request) {
  const runtime = env as unknown as Record<string, string | undefined>;
  if (!runtime.ADAPTER_INGEST_KEY || request.headers.get("x-adapter-key") !== runtime.ADAPTER_INGEST_KEY) return Response.json({ code: 2301, msg: "adapter key invalid", data: null }, { status: 401 });
  const input = await request.json() as { deviceId?: string; adapter?: string };
  if (!input.deviceId) return Response.json({ code: 2302, msg: "deviceId required", data: null }, { status: 422 });
  const db = await ensureOperationalSchema(); const now = Date.now();
  const command = await db.prepare("SELECT * FROM device_commands WHERE device_id = ? AND status = 'queued' ORDER BY created_at LIMIT 1").bind(input.deviceId).first<Record<string, unknown>>();
  if (!command) return Response.json({ code: 0, msg: "no command", data: null });
  const attempt = Number(command.attempts) + 1; const deadline = now + Number(command.ack_timeout_seconds) * 1000;
  const claimed = await db.prepare("UPDATE device_commands SET status = 'sent', attempts = ?, ack_deadline = ?, updated_at = CURRENT_TIMESTAMP WHERE command_id = ? AND status = 'queued'").bind(attempt, deadline, command.command_id).run();
  if (!claimed.meta.changes) return Response.json({ code: 0, msg: "command claimed by another dispatcher", data: null });
  await db.prepare("INSERT INTO command_attempts(command_id, attempt_no, adapter, status, sent_at) VALUES(?, ?, ?, 'sent', ?)").bind(command.command_id, attempt, input.adapter || "unknown", now).run();
  return Response.json({ code: 0, msg: "dispatch", data: { commandId: command.command_id, deviceId: command.device_id, commandType: command.command_type, payload: JSON.parse(String(command.payload_json)), attempt, ackDeadline: deadline } });
}
