import { env } from "cloudflare:workers";
import { ensureOperationalSchema } from "../../../../../db/runtime";

export async function POST(request: Request) {
  const runtime = env as unknown as Record<string, string | undefined>;
  if (!runtime.DEVICE_ADMIN_KEY || request.headers.get("x-admin-key") !== runtime.DEVICE_ADMIN_KEY) return Response.json({ code: 2501, msg: "管理员接入码无效", data: null }, { status: 401 });
  const db = await ensureOperationalSchema(); const now = Date.now();
  const expired = await db.prepare("SELECT command_id, attempts, max_attempts FROM device_commands WHERE status = 'sent' AND ack_deadline < ? LIMIT 200").bind(now).all<{ command_id: string; attempts: number; max_attempts: number }>();
  let retried = 0; let timedOut = 0;
  for (const command of expired.results) {
    const retry = command.attempts < command.max_attempts;
    await db.batch([
      db.prepare("UPDATE device_commands SET status = ?, ack_deadline = NULL, last_failure_reason = 'ACK_TIMEOUT', updated_at = CURRENT_TIMESTAMP WHERE command_id = ? AND status = 'sent'").bind(retry ? "queued" : "timed_out", command.command_id),
      db.prepare("UPDATE command_attempts SET status = 'timed_out', failure_reason = 'ACK_TIMEOUT' WHERE command_id = ? AND attempt_no = ?").bind(command.command_id, command.attempts),
    ]);
    if (retry) retried += 1; else timedOut += 1;
  }
  return Response.json({ code: 0, msg: "timeout sweep complete", data: { scanned: expired.results.length, retried, timedOut } });
}
