import { env } from "cloudflare:workers";
import { ensureOperationalSchema } from "../../../../../db/runtime";

export async function POST(request: Request) {
  const runtime = env as unknown as Record<string, string | undefined>;
  if (!runtime.ADAPTER_INGEST_KEY || request.headers.get("x-adapter-key") !== runtime.ADAPTER_INGEST_KEY) return Response.json({ code: 2401, msg: "adapter key invalid", data: null }, { status: 401 });
  const input = await request.json() as { commandId?: string; status?: "acked" | "failed"; reason?: string };
  if (!input.commandId || !["acked", "failed"].includes(input.status || "")) return Response.json({ code: 2402, msg: "commandId and acked/failed status required", data: null }, { status: 422 });
  const db = await ensureOperationalSchema(); const now = Date.now();
  const command = await db.prepare("SELECT attempts, status FROM device_commands WHERE command_id = ?").bind(input.commandId).first<{ attempts: number; status: string }>();
  if (!command) return Response.json({ code: 2403, msg: "command not found", data: null }, { status: 404 });
  if (command.status === "acked") return Response.json({ code: 0, msg: "duplicate ACK", data: { duplicate: true, status: "acked" } });
  await db.batch([
    db.prepare("UPDATE device_commands SET status = ?, ack_deadline = NULL, last_failure_reason = ?, updated_at = CURRENT_TIMESTAMP WHERE command_id = ?").bind(input.status, input.status === "failed" ? input.reason || "device rejected" : null, input.commandId),
    db.prepare("UPDATE command_attempts SET status = ?, failure_reason = ?, acked_at = ? WHERE command_id = ? AND attempt_no = ?").bind(input.status, input.status === "failed" ? input.reason || "device rejected" : null, now, input.commandId, command.attempts),
  ]);
  return Response.json({ code: 0, msg: "ACK recorded", data: { commandId: input.commandId, status: input.status } });
}
