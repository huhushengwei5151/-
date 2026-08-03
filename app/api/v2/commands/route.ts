import { env } from "cloudflare:workers";
import { ensureOperationalSchema } from "../../../../db/runtime";

function admin(request: Request) {
  const runtime = env as unknown as Record<string, string | undefined>;
  return Boolean(runtime.DEVICE_ADMIN_KEY && request.headers.get("x-admin-key") === runtime.DEVICE_ADMIN_KEY);
}

export async function GET() {
  const db = await ensureOperationalSchema();
  const counts = await db.prepare("SELECT status, COUNT(*) AS count FROM device_commands GROUP BY status").all();
  const recent = await db.prepare(`SELECT command_id, substr(device_id, 1, 4) || '••' || substr(device_id, -3) AS device_id,
    command_type, status, attempts, max_attempts, ack_deadline, last_failure_reason, created_at, updated_at
    FROM device_commands ORDER BY updated_at DESC LIMIT 30`).all();
  return Response.json({ code: 0, msg: "device command queue ready", data: { counts: counts.results, recent: recent.results } });
}

export async function POST(request: Request) {
  if (!admin(request)) return Response.json({ code: 2201, msg: "管理员接入码无效", data: null }, { status: 401 });
  const input = await request.json() as { deviceId?: string; commandType?: string; payload?: Record<string, unknown>; maxAttempts?: number; ackTimeoutSeconds?: number };
  const deviceId = input.deviceId?.trim(); const commandType = input.commandType?.trim();
  if (!deviceId || !commandType || !input.payload || typeof input.payload !== "object") return Response.json({ code: 2202, msg: "deviceId、commandType和payload必填", data: null }, { status: 422 });
  const db = await ensureOperationalSchema();
  const device = await db.prepare("SELECT device_id FROM devices WHERE device_id = ?").bind(deviceId).first();
  if (!device) return Response.json({ code: 2203, msg: "设备未登记", data: null }, { status: 404 });
  const profile = await db.prepare("SELECT capabilities_json FROM device_profiles WHERE device_id = ?").bind(deviceId).first<{ capabilities_json: string }>();
  const capabilities = profile ? JSON.parse(profile.capabilities_json) as string[] : [];
  if (!capabilities.includes(commandType)) return Response.json({ code: 2204, msg: "设备能力清单不支持该命令", data: { capabilities } }, { status: 409 });
  const commandId = crypto.randomUUID();
  const maxAttempts = Math.min(5, Math.max(1, Number(input.maxAttempts) || 3));
  const ackTimeout = Math.min(300, Math.max(5, Number(input.ackTimeoutSeconds) || 30));
  await db.prepare("INSERT INTO device_commands(command_id, device_id, command_type, payload_json, max_attempts, ack_timeout_seconds) VALUES(?, ?, ?, ?, ?, ?)").bind(commandId, deviceId, commandType, JSON.stringify(input.payload), maxAttempts, ackTimeout).run();
  return Response.json({ code: 0, msg: "command queued", data: { commandId, status: "queued", maxAttempts, ackTimeoutSeconds: ackTimeout } }, { status: 201 });
}
