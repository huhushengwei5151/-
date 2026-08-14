import { env } from "cloudflare:workers";
import { ensureOperationalSchema } from "../../../../../db/runtime";

const eventTypes = ["status", "vital", "fall", "activity", "outbed", "movement", "sleep"] as const;
type EventType = typeof eventTypes[number];
type FlatEvent = Record<string, unknown> & { deviceName?: string; time?: number };

function result(code: number, msg: string, data: unknown, status = 200) {
  return Response.json({ code, msg, data }, { status });
}

async function sha256(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function detectType(payload: FlatEvent): EventType | null {
  if ("heartRate" in payload || "breathRate" in payload) return "vital";
  if ("fall" in payload) return "fall";
  if ("pointCloudNum" in payload) return "activity";
  if ("outbed" in payload) return "outbed";
  if ("sleepMovement" in payload) return "movement";
  if ("targetDate" in payload || "overview" in payload || "detail" in payload) return "sleep";
  if ("status" in payload) return "status";
  return null;
}

function validate(type: EventType, payload: FlatEvent) {
  const finite = (value: unknown) => typeof value === "number" && Number.isFinite(value);
  if (type === "status") return [1, 2].includes(Number(payload.status)) ? "" : "status must be 1 or 2";
  if (type === "vital") return finite(payload.heartRate) && finite(payload.breathRate) ? "" : "heartRate and breathRate are required numbers";
  if (type === "fall") return [0, 1].includes(Number(payload.fall)) ? "" : "fall must be 0 or 1";
  if (type === "activity") return finite(payload.pointCloudNum) ? "" : "pointCloudNum is required";
  if (type === "outbed") return [0, 1, 2, 3, 4].includes(Number(payload.outbed)) ? "" : "outbed must be 0..4";
  if (type === "movement") return [0, 1].includes(Number(payload.sleepMovement)) ? "" : "sleepMovement must be 0 or 1";
  return typeof payload.targetDate === "string" && payload.overview !== null && typeof payload.overview === "object" && Array.isArray(payload.detail)
    ? "" : "sleep requires targetDate, overview and detail";
}

function normalizedPayload(type: EventType, flat: FlatEvent) {
  const ignored = new Set(["deviceName", "time", "reason"]);
  return Object.fromEntries(Object.entries(flat).filter(([key]) => !ignored.has(key) && (type === "sleep" || key !== "targetDate")));
}

function alertFor(type: EventType, payload: FlatEvent) {
  if (type === "fall" && Number(payload.fall) === 1) return ["fall", "critical", "检测到跌倒", "设备上报跌倒事件，请立即复核。"]; 
  if (type === "vital" && typeof payload.heartRate === "number" && (payload.heartRate < 45 || payload.heartRate > 100)) return ["heart", "high", "心率异常", `心率 ${payload.heartRate} 次/分，超出参考范围。`];
  if (type === "vital" && typeof payload.breathRate === "number" && (payload.breathRate < 8 || payload.breathRate > 27)) return ["breath", "high", "呼吸率异常", `呼吸率 ${payload.breathRate} 次/分，超出参考范围。`];
  if (type === "outbed" && Number(payload.outbed) === 1) return ["outbed", "medium", "检测到离床", "设备上报离床事件，等待回床状态。"]; 
  return null;
}

async function quarantine(raw: string, sourceId: string, reasonCode: string, reasonDetail: string, payload?: FlatEvent, type?: EventType | null) {
  const db = await ensureOperationalSchema();
  await db.prepare(`INSERT INTO ingest_quarantine(message_id, claimed_device_id, event_type, event_time, reason_code, reason_detail, raw_json)
    VALUES(?, ?, ?, ?, ?, ?, ?)`).bind(sourceId, payload?.deviceName ?? null, type ?? null,
    Number.isSafeInteger(payload?.time) ? payload?.time : null, reasonCode, reasonDetail, raw.slice(0, 524288)).run();
}

export async function GET() {
  const db = await ensureOperationalSchema();
  const runtime = env as unknown as Record<string, string | undefined>;
  const accepted = await db.prepare("SELECT COUNT(*) AS count FROM adapter_messages WHERE adapter IN ('radar_http_flat', 'kafka_flat') AND status = 'accepted'").first<{ count: number }>();
  const failed = await db.prepare("SELECT COUNT(*) AS count FROM adapter_messages WHERE adapter IN ('radar_http_flat', 'kafka_flat') AND status IN ('quarantined', 'failed')").first<{ count: number }>();
  return result(0, "integration endpoint ready", {
    endpoint: "/api/v1/integration/events", method: "POST", httpsPort: 443,
    compatibleEndpoints: [
      "/api/v1/integration/events/device/status", "/api/v1/integration/events/device/vital",
      "/api/v1/integration/events/device/activity", "/api/v1/integration/events/device/bed",
    ],
    authentication: "X-Integration-Key", configured: Boolean(runtime.INTEGRATION_PUSH_KEY),
    protocolVersion: "pdf-v0.5", eventTypes, accepted: accepted?.count ?? 0, failed: failed?.count ?? 0,
    kafka: { mode: "external consumer forwards JSON", status: "waiting for broker, topic and security settings" },
  });
}

export async function POST(request: Request) {
  const raw = await request.text();
  const sourceId = request.headers.get("x-message-id")?.trim().slice(0, 180) || await sha256(raw);
  const adapter = request.headers.get("x-source-adapter") === "kafka_flat" ? "kafka_flat" : "radar_http_flat";
  if (raw.length > 524288) return result(1008, "request body exceeds 512KB", { retryable: false }, 413);
  const runtime = env as unknown as Record<string, string | undefined>;
  if (!runtime.INTEGRATION_PUSH_KEY || request.headers.get("x-integration-key") !== runtime.INTEGRATION_PUSH_KEY) {
    return result(1001, "integration key invalid", { retryable: false }, 401);
  }

  let flat: FlatEvent;
  try { flat = JSON.parse(raw) as FlatEvent; } catch {
    await quarantine(raw, sourceId, "INVALID_JSON", "request body is not valid JSON");
    return result(1002, "invalid JSON", { retryable: false }, 400);
  }
  const type = detectType(flat);
  if (!flat.deviceName?.trim() || !Number.isSafeInteger(flat.time) || Number(flat.time) <= 0 || !type) {
    await quarantine(raw, sourceId, "INVALID_FLAT_ENVELOPE", "deviceName, time and one supported event payload are required", flat, type);
    return result(1002, "invalid flat event", { retryable: false }, 400);
  }
  const validationError = validate(type, flat);
  if (validationError) {
    await quarantine(raw, sourceId, "INVALID_PAYLOAD", validationError, flat, type);
    return result(1002, validationError, { retryable: false }, 422);
  }

  const db = await ensureOperationalSchema();
  const duplicate = await db.prepare("SELECT status FROM adapter_messages WHERE adapter = ? AND source_message_id = ?").bind(adapter, sourceId).first<{ status: string }>();
  if (duplicate?.status === "accepted") return result(0, "", { accepted: true, duplicate: true });
  if (!duplicate) await db.prepare(`INSERT INTO adapter_messages(adapter, source_message_id, device_id, raw_encoding, raw_payload, status)
    VALUES(?, ?, ?, 'json', ?, 'received')`).bind(adapter, sourceId, flat.deviceName, raw).run();

  const registered = await db.prepare("SELECT device_id, person_id, room_name FROM devices WHERE device_id = ?").bind(flat.deviceName).first<{ device_id: string; person_id: string | null; room_name: string | null }>();
  if (!registered) {
    await quarantine(raw, sourceId, "UNKNOWN_DEVICE", "device is not registered", flat, type);
    await db.prepare("UPDATE adapter_messages SET status = 'quarantined', failure_reason = 'UNKNOWN_DEVICE' WHERE adapter = ? AND source_message_id = ?").bind(adapter, sourceId).run();
    return result(1003, "unknown device quarantined", { retryable: false }, 403);
  }

  const sameTelemetry = await db.prepare("SELECT id FROM telemetry_v1 WHERE device_id = ? AND (message_id = ? OR (event_type = ? AND event_time = ?)) LIMIT 1").bind(flat.deviceName, sourceId, type, flat.time).first();
  if (sameTelemetry) {
    await db.prepare("UPDATE adapter_messages SET status = 'accepted', failure_reason = NULL WHERE adapter = ? AND source_message_id = ?").bind(adapter, sourceId).run();
    return result(0, "", { accepted: true, duplicate: true });
  }

  const payload = normalizedPayload(type, flat);
  const latest = await db.prepare("SELECT MAX(event_time) AS latest FROM standard_events WHERE device_id = ? AND event_type = ?").bind(flat.deviceName, type).first<{ latest: number | null }>();
  const now = Date.now();
  const orderStatus = latest?.latest && Number(flat.time) < latest.latest ? "out_of_order" : now - Number(flat.time) > 300000 ? "late" : "normal";
  const eventId = crypto.randomUUID();
  try {
    await db.batch([
      db.prepare(`INSERT INTO standard_events(event_id, source_message_id, adapter, device_id, event_type, event_time, protocol_version, payload_json, order_status)
        VALUES(?, ?, ?, ?, ?, ?, 'pdf-v0.5', ?, ?)`).bind(eventId, sourceId, adapter, flat.deviceName, type, flat.time, JSON.stringify(payload), orderStatus),
      db.prepare(`INSERT INTO telemetry_v1(message_id, device_id, protocol_version, event_type, event_time, request_time, transfer_mode, order_status, payload_json, raw_json)
        VALUES(?, ?, 'flat-v0.5', ?, ?, ?, 'live', ?, ?, ?)`).bind(sourceId, flat.deviceName, type, flat.time, now, orderStatus, JSON.stringify(payload), raw),
      db.prepare(`UPDATE devices SET status = ?, last_seen_at = CASE WHEN last_seen_at IS NULL OR last_seen_at < ? THEN ? ELSE last_seen_at END, updated_at = CURRENT_TIMESTAMP WHERE device_id = ?`)
        .bind(type === "status" ? Number(flat.status) : 1, flat.time, flat.time, flat.deviceName),
      db.prepare(`UPDATE adapter_messages SET normalized_json = ?, status = 'accepted', failure_reason = NULL WHERE adapter = ? AND source_message_id = ?`)
        .bind(JSON.stringify({ eventId, sourceId, adapter, kafka: adapter === "kafka_flat" ? {
          topic: request.headers.get("x-kafka-topic"), partition: request.headers.get("x-kafka-partition"), offset: request.headers.get("x-kafka-offset"),
        } : undefined, deviceId: flat.deviceName, eventType: type, eventTime: flat.time, payload, orderStatus }), adapter, sourceId),
    ]);
  } catch (error) {
    const sameEvent = await db.prepare("SELECT event_id FROM standard_events WHERE device_id = ? AND (source_message_id = ? OR (event_type = ? AND event_time = ?)) LIMIT 1").bind(flat.deviceName, sourceId, type, flat.time).first();
    if (sameEvent) {
      await db.prepare("UPDATE adapter_messages SET status = 'accepted', failure_reason = NULL WHERE adapter = ? AND source_message_id = ?").bind(adapter, sourceId).run();
      return result(0, "", { accepted: true, duplicate: true });
    }
    await db.prepare("UPDATE adapter_messages SET status = 'failed', failure_reason = ? WHERE adapter = ? AND source_message_id = ?").bind(error instanceof Error ? error.message.slice(0, 500) : "database error", adapter, sourceId).run();
    return result(1500, "temporary server error", { retryable: true }, 500);
  }

  const alert = alertFor(type, flat);
  if (alert) await db.prepare("INSERT INTO alerts(device_id, alert_type, level, title, detail, event_time) VALUES(?, ?, ?, ?, ?, ?)").bind(flat.deviceName, ...alert, flat.time).run();
  return result(0, "", { accepted: true, duplicate: false, eventId, eventType: type, orderStatus, alertCreated: Boolean(alert), bound: { personId: registered.person_id, roomName: registered.room_name } });
}
