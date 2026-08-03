import { env } from "cloudflare:workers";
import { ensureOperationalSchema } from "../../../../../db/runtime";

function admin(request: Request) {
  const runtime = env as unknown as Record<string, string | undefined>;
  return Boolean(runtime.DEVICE_ADMIN_KEY && request.headers.get("x-admin-key") === runtime.DEVICE_ADMIN_KEY);
}

export async function GET() {
  const db = await ensureOperationalSchema();
  const rows = await db.prepare(`SELECT substr(d.device_id, 1, 4) || '••' || substr(d.device_id, -3) AS device_id,
    d.device_name, COALESCE(p.firmware_version, 'unknown') AS firmware_version,
    COALESCE(p.protocol_name, d.product_key) AS protocol_name, COALESCE(p.protocol_version, 'unknown') AS protocol_version,
    COALESCE(p.capabilities_json, '[]') AS capabilities_json, p.updated_at
    FROM devices d LEFT JOIN device_profiles p ON p.device_id = d.device_id ORDER BY d.updated_at DESC LIMIT 200`).all();
  return Response.json({ code: 0, msg: "device capability inventory", data: rows.results });
}

export async function PUT(request: Request) {
  if (!admin(request)) return Response.json({ code: 2601, msg: "管理员接入码无效", data: null }, { status: 401 });
  const input = await request.json() as { deviceId?: string; firmwareVersion?: string; protocolName?: string; protocolVersion?: string; capabilities?: string[] };
  if (!input.deviceId || !input.protocolName || !input.protocolVersion || !Array.isArray(input.capabilities)) return Response.json({ code: 2602, msg: "设备、协议版本和能力清单必填", data: null }, { status: 422 });
  const db = await ensureOperationalSchema();
  const device = await db.prepare("SELECT device_id FROM devices WHERE device_id = ?").bind(input.deviceId).first();
  if (!device) return Response.json({ code: 2603, msg: "设备未登记", data: null }, { status: 404 });
  await db.prepare(`INSERT INTO device_profiles(device_id, firmware_version, protocol_name, protocol_version, capabilities_json)
    VALUES(?, ?, ?, ?, ?) ON CONFLICT(device_id) DO UPDATE SET firmware_version=excluded.firmware_version,
    protocol_name=excluded.protocol_name, protocol_version=excluded.protocol_version,
    capabilities_json=excluded.capabilities_json, updated_at=CURRENT_TIMESTAMP`).bind(input.deviceId, input.firmwareVersion || "unknown", input.protocolName, input.protocolVersion, JSON.stringify([...new Set(input.capabilities)])).run();
  return Response.json({ code: 0, msg: "capabilities updated", data: { deviceId: input.deviceId } });
}
