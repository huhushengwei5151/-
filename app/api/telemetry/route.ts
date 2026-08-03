import { env } from "cloudflare:workers";
import { ensureOperationalSchema } from "../../../db/runtime";

type TelemetryPayload = {
  deviceName?: string;
  status?: number;
  reason?: string;
  heartRate?: number;
  breathRate?: number;
  fall?: number;
  pointCloudNum?: number;
  outbed?: number;
  sleepMovement?: number;
  time?: number;
};

function classify(payload: TelemetryPayload) {
  if (payload.heartRate !== undefined || payload.breathRate !== undefined) return "vital";
  if (payload.fall !== undefined) return "fall";
  if (payload.pointCloudNum !== undefined) return "activity";
  if (payload.outbed !== undefined) return "outbed";
  if (payload.sleepMovement !== undefined) return "movement";
  if (payload.status !== undefined) return "status";
  return "unknown";
}

function detectAlert(payload: TelemetryPayload) {
  if (payload.fall === 1) return { type: "fall", level: "critical", title: "检测到跌倒", detail: "设备上报跌倒事件，请立即复核。" };
  if (payload.heartRate !== undefined && (payload.heartRate < 45 || payload.heartRate > 100)) return { type: "heart", level: "high", title: "心率异常", detail: `心率 ${payload.heartRate} 次/分，超出 45–100 参考范围。` };
  if (payload.breathRate !== undefined && (payload.breathRate < 8 || payload.breathRate > 27)) return { type: "breath", level: "high", title: "呼吸率异常", detail: `呼吸率 ${payload.breathRate} 次/分，超出 8–27 参考范围。` };
  if (payload.outbed === 1) return { type: "outbed", level: "medium", title: "检测到离床", detail: "设备上报离床事件，等待回床状态。" };
  return null;
}

export async function GET(request: Request) {
  try {
    await ensureOperationalSchema();
    const url = new URL(request.url);
    const deviceName = url.searchParams.get("deviceName");
    const limit = Math.min(500, Math.max(1, Number(url.searchParams.get("limit") ?? 100)));
    const statement = deviceName
      ? env.DB.prepare("SELECT * FROM telemetry WHERE device_id = ? ORDER BY event_time DESC LIMIT ?").bind(deviceName, limit)
      : env.DB.prepare("SELECT * FROM telemetry ORDER BY event_time DESC LIMIT ?").bind(limit);
    const result = await statement.all();
    return Response.json({ code: 0, msg: "success", data: result.results });
  } catch (error) {
    return Response.json({ code: 500, msg: error instanceof Error ? error.message : "unexpected error", data: null }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await ensureOperationalSchema();
    const payload = await request.json() as TelemetryPayload;
    if (!payload.deviceName || !Number.isFinite(payload.time)) {
      return Response.json({ code: 400, msg: "deviceName and numeric time are required", data: null }, { status: 400 });
    }
    const dataType = classify(payload);
    if (dataType === "unknown") return Response.json({ code: 422, msg: "unsupported telemetry payload", data: null }, { status: 422 });

    await env.DB.batch([
      env.DB.prepare(`INSERT INTO devices(device_id, device_name, status, last_seen_at)
        VALUES(?, ?, ?, ?) ON CONFLICT(device_id) DO UPDATE SET status=excluded.status,
        last_seen_at=excluded.last_seen_at, updated_at=CURRENT_TIMESTAMP`)
        .bind(payload.deviceName, payload.deviceName, payload.status ?? 1, payload.time),
      env.DB.prepare(`INSERT INTO telemetry(device_id, data_type, event_time, heart_rate, breath_rate, numeric_value, status_code, raw_json)
        VALUES(?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(device_id, data_type, event_time) DO UPDATE SET
        heart_rate=excluded.heart_rate, breath_rate=excluded.breath_rate, numeric_value=excluded.numeric_value,
        status_code=excluded.status_code, raw_json=excluded.raw_json`)
        .bind(payload.deviceName, dataType, payload.time, payload.heartRate ?? null, payload.breathRate ?? null,
          payload.pointCloudNum ?? null, payload.status ?? payload.fall ?? payload.outbed ?? payload.sleepMovement ?? null, JSON.stringify(payload)),
    ]);

    const alert = detectAlert(payload);
    if (alert) {
      await env.DB.prepare("INSERT INTO alerts(device_id, alert_type, level, title, detail, event_time) VALUES(?, ?, ?, ?, ?, ?)")
        .bind(payload.deviceName, alert.type, alert.level, alert.title, alert.detail, payload.time).run();
    }
    return Response.json({ code: 0, msg: "success", data: { dataType, alertCreated: Boolean(alert) } }, { status: 201 });
  } catch (error) {
    return Response.json({ code: 500, msg: error instanceof Error ? error.message : "unexpected error", data: null }, { status: 500 });
  }
}
