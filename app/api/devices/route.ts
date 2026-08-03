import { ensureOperationalSchema } from "../../../db/runtime";
import { env } from "cloudflare:workers";

type DeviceInput = {
  deviceId?: string;
  deviceName?: string;
  productKey?: string;
  personId?: string;
  roomName?: string;
};

export async function GET() {
  try {
    const db = await ensureOperationalSchema();
    const result = await db.prepare(`SELECT substr(device_id, 1, 4) || '••' || substr(device_id, -3) AS device_id,
      device_name, product_key, person_id, room_name, status, last_seen_at, updated_at FROM devices ORDER BY updated_at DESC LIMIT 200`).all();
    return Response.json({ code: 0, msg: "success", data: result.results });
  } catch (error) {
    return Response.json({ code: 500, msg: error instanceof Error ? error.message : "unexpected error", data: null }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const runtime = env as unknown as Record<string, string | undefined>;
    const adminKey = request.headers.get("x-admin-key");
    if (!runtime.DEVICE_ADMIN_KEY || adminKey !== runtime.DEVICE_ADMIN_KEY) {
      return Response.json({ code: 1001, msg: "管理员接入码无效", data: null }, { status: 401 });
    }
    const db = await ensureOperationalSchema();
    const input = await request.json() as DeviceInput;
    const deviceId = input.deviceId?.trim();
    if (!deviceId) return Response.json({ code: 400, msg: "设备编号为必填项", data: null }, { status: 400 });
    await db.prepare(`INSERT INTO devices(device_id, device_name, product_key, status, person_id, room_name)
      VALUES(?, ?, ?, 0, ?, ?) ON CONFLICT(device_id) DO UPDATE SET
      device_name=excluded.device_name, product_key=excluded.product_key, person_id=excluded.person_id,
      room_name=excluded.room_name, updated_at=CURRENT_TIMESTAMP`).bind(
      deviceId, input.deviceName?.trim() || deviceId, input.productKey?.trim() || "life_radar",
      input.personId?.trim() || null, input.roomName?.trim() || null,
    ).run();
    if (!runtime.DEVICE_MASTER_SECRET) throw new Error("DEVICE_MASTER_SECRET is not configured");
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(runtime.DEVICE_MASTER_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const signed = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(deviceId));
    const deviceSecret = Array.from(new Uint8Array(signed), (byte) => byte.toString(16).padStart(2, "0")).join("");
    return Response.json({ code: 0, msg: "设备已登记并完成绑定", data: { deviceId, deviceSecret, protocolVersion: "1.0" } }, { status: 201 });
  } catch (error) {
    return Response.json({ code: 500, msg: error instanceof Error ? error.message : "unexpected error", data: null }, { status: 500 });
  }
}
