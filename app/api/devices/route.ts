import { ensureOperationalSchema } from "../../../db/runtime";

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
    const result = await db.prepare("SELECT * FROM devices ORDER BY updated_at DESC LIMIT 200").all();
    return Response.json({ code: 0, msg: "success", data: result.results });
  } catch (error) {
    return Response.json({ code: 500, msg: error instanceof Error ? error.message : "unexpected error", data: null }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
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
    return Response.json({ code: 0, msg: "设备已登记并完成绑定", data: { deviceId } }, { status: 201 });
  } catch (error) {
    return Response.json({ code: 500, msg: error instanceof Error ? error.message : "unexpected error", data: null }, { status: 500 });
  }
}
