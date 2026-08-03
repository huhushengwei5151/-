import { env } from "cloudflare:workers";
import { ensureOperationalSchema } from "../../../../db/runtime";

const eventTypes = ["status", "vital", "fall", "activity", "outbed", "movement", "sleep"] as const;
type EventType = typeof eventTypes[number];
type Envelope = {
  version?: string;
  messageId?: string;
  deviceName?: string;
  eventType?: EventType;
  eventTime?: number;
  mode?: "live" | "backfill";
  payload?: Record<string, unknown>;
};

function json(code: number, msg: string, data: unknown, status: number) {
  return Response.json({ code, msg, data, requestId: crypto.randomUUID() }, { status });
}

function toHex(buffer: ArrayBuffer) {
  return Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function deriveSecret(deviceId: string) {
  const runtime = env as unknown as Record<string, string | undefined>;
  if (!runtime.DEVICE_MASTER_SECRET) throw new Error("DEVICE_MASTER_SECRET is not configured");
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(runtime.DEVICE_MASTER_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return toHex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(deviceId)));
}

async function verifySignature(secret: string, requestTime: string, rawBody: string, supplied: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const expected = toHex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${requestTime}.${rawBody}`)));
  if (expected.length !== supplied.length) return false;
  let mismatch = 0;
  for (let index = 0; index < expected.length; index += 1) mismatch |= expected.charCodeAt(index) ^ supplied.charCodeAt(index);
  return mismatch === 0;
}

function validatePayload(type: EventType, payload: Record<string, unknown>) {
  const finite = (value: unknown) => typeof value === "number" && Number.isFinite(value);
  if (type === "status") return payload.status === 1 || payload.status === 2 ? "" : "status must be 1 or 2";
  if (type === "vital") return finite(payload.heartRate) && finite(payload.breathRate) ? "" : "heartRate and breathRate are required numbers";
  if (type === "fall") return payload.fall === 0 || payload.fall === 1 ? "" : "fall must be 0 or 1";
  if (type === "activity") return finite(payload.pointCloudNum) ? "" : "pointCloudNum is required";
  if (type === "outbed") return [0, 1, 2, 3, 4].includes(Number(payload.outbed)) ? "" : "outbed must be 0..4";
  if (type === "movement") return payload.sleepMovement === 0 || payload.sleepMovement === 1 ? "" : "sleepMovement must be 0 or 1";
  if (type === "sleep") return typeof payload.targetDate === "string" && typeof payload.overview === "object" && Array.isArray(payload.detail) ? "" : "sleep requires targetDate, overview and detail";
  return "unsupported eventType";
}

async function quarantine(raw: string, reasonCode: string, reasonDetail: string, envelope?: Envelope) {
  const db = await ensureOperationalSchema();
  await db.prepare(`INSERT INTO ingest_quarantine(message_id, claimed_device_id, event_type, event_time, reason_code, reason_detail, raw_json)
    VALUES(?, ?, ?, ?, ?, ?, ?)`).bind(envelope?.messageId ?? null, envelope?.deviceName ?? null, envelope?.eventType ?? null,
    Number.isFinite(envelope?.eventTime) ? envelope?.eventTime : null, reasonCode, reasonDetail, raw.slice(0, 524288)).run();
}

function alertFor(type: EventType, payload: Record<string, unknown>) {
  if (type === "fall" && payload.fall === 1) return ["fall", "critical", "检测到跌倒", "设备上报跌倒事件，请立即复核。"]; 
  if (type === "vital" && typeof payload.heartRate === "number" && (payload.heartRate < 45 || payload.heartRate > 100)) return ["heart", "high", "心率异常", `心率 ${payload.heartRate} 次/分，超出参考范围。`];
  if (type === "vital" && typeof payload.breathRate === "number" && (payload.breathRate < 8 || payload.breathRate > 27)) return ["breath", "high", "呼吸率异常", `呼吸率 ${payload.breathRate} 次/分，超出参考范围。`];
  if (type === "outbed" && payload.outbed === 1) return ["outbed", "medium", "检测到离床", "设备上报离床事件，等待回床状态。"]; 
  return null;
}

export async function GET() {
  const db = await ensureOperationalSchema();
  const accepted = await db.prepare("SELECT COUNT(*) AS count FROM telemetry_v1").first<{ count: number }>();
  const failed = await db.prepare("SELECT COUNT(*) AS count FROM ingest_quarantine WHERE replay_status = 'pending'").first<{ count: number }>();
  return json(0, "radar HTTP v1 ready", { version: "1.0", endpoint: "/api/v1/telemetry", eventTypes, accepted: accepted?.count ?? 0, pendingFailures: failed?.count ?? 0 }, 200);
}

async function handlePost(request: Request) {
  const rawBody = await request.text();
  if (rawBody.length > 524288) return json(1008, "request body exceeds 512KB", { retryable: false }, 413);
  let envelope: Envelope;
  try { envelope = JSON.parse(rawBody) as Envelope; } catch {
    await quarantine(rawBody, "INVALID_JSON", "request body is not valid JSON");
    return json(1002, "invalid JSON", { retryable: false }, 400);
  }
  if (envelope.version !== "1.0" || !envelope.messageId || envelope.messageId.length > 128 || !envelope.deviceName || !eventTypes.includes(envelope.eventType as EventType) || !Number.isSafeInteger(envelope.eventTime) || envelope.eventTime! <= 0 || !envelope.payload || typeof envelope.payload !== "object") {
    await quarantine(rawBody, "INVALID_ENVELOPE", "version, messageId, deviceName, eventType, eventTime and payload are required", envelope);
    return json(1002, "invalid envelope", { retryable: false }, 400);
  }
  const eventType = envelope.eventType as EventType;
  const validationError = validatePayload(eventType, envelope.payload);
  if (validationError) {
    await quarantine(rawBody, "INVALID_PAYLOAD", validationError, envelope);
    return json(1002, validationError, { retryable: false }, 422);
  }
  const requestTimeHeader = request.headers.get("x-request-timestamp") ?? "";
  const signature = request.headers.get("x-signature")?.toLowerCase() ?? "";
  const requestTime = Number(requestTimeHeader);
  if (!Number.isFinite(requestTime) || Math.abs(Date.now() - requestTime) > 300000) {
    await quarantine(rawBody, "EXPIRED_REQUEST", "x-request-timestamp must be within 5 minutes", envelope);
    return json(1005, "request timestamp expired", { retryable: false }, 401);
  }
  const db = await ensureOperationalSchema();
  const registered = await db.prepare("SELECT device_id FROM devices WHERE device_id = ?").bind(envelope.deviceName).first();
  if (!registered) {
    await quarantine(rawBody, "UNKNOWN_DEVICE", "device is not registered", envelope);
    return json(1003, "unknown device quarantined", { retryable: false }, 403);
  }
  const validSignature = await verifySignature(await deriveSecret(envelope.deviceName), requestTimeHeader, rawBody, signature);
  if (!validSignature) {
    await quarantine(rawBody, "INVALID_SIGNATURE", "HMAC-SHA256 verification failed", envelope);
    return json(1004, "invalid signature", { retryable: false }, 401);
  }
  const duplicate = await db.prepare("SELECT id FROM telemetry_v1 WHERE device_id = ? AND (message_id = ? OR (event_type = ? AND event_time = ?)) LIMIT 1")
    .bind(envelope.deviceName, envelope.messageId, eventType, envelope.eventTime).first();
  if (duplicate) return json(0, "success", { accepted: true, duplicate: true, orderStatus: "duplicate" }, 200);
  const latest = await db.prepare("SELECT MAX(event_time) AS latest FROM telemetry_v1 WHERE device_id = ? AND event_type = ?").bind(envelope.deviceName, eventType).first<{ latest: number | null }>();
  const orderStatus = envelope.mode === "backfill" ? "backfill" : latest?.latest && envelope.eventTime! < latest.latest ? "out_of_order" : requestTime - envelope.eventTime! > 300000 ? "late" : "normal";
  await db.batch([
    db.prepare(`INSERT INTO telemetry_v1(message_id, device_id, protocol_version, event_type, event_time, request_time, transfer_mode, order_status, payload_json, raw_json)
      VALUES(?, ?, '1.0', ?, ?, ?, ?, ?, ?, ?)`).bind(envelope.messageId, envelope.deviceName, eventType, envelope.eventTime, requestTime, envelope.mode ?? "live", orderStatus, JSON.stringify(envelope.payload), rawBody),
    db.prepare(`UPDATE devices SET status = ?, last_seen_at = CASE WHEN last_seen_at IS NULL OR last_seen_at < ? THEN ? ELSE last_seen_at END, updated_at = CURRENT_TIMESTAMP WHERE device_id = ?`)
      .bind(eventType === "status" ? Number(envelope.payload.status) : 1, envelope.eventTime, envelope.eventTime, envelope.deviceName),
  ]);
  const alert = alertFor(eventType, envelope.payload);
  if (alert) await db.prepare("INSERT INTO alerts(device_id, alert_type, level, title, detail, event_time) VALUES(?, ?, ?, ?, ?, ?)").bind(envelope.deviceName, ...alert, envelope.eventTime).run();
  return json(0, "success", { accepted: true, duplicate: false, orderStatus, alertCreated: Boolean(alert) }, 200);
}

export async function POST(request: Request) {
  try {
    return await handlePost(request);
  } catch (error) {
    return json(1500, "temporary server error", { retryable: true, detail: error instanceof Error ? error.message : "unexpected error" }, 500);
  }
}
