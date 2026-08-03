import { env } from "cloudflare:workers";
import { ensureOperationalSchema } from "../db/runtime";
import { adapterNames, normalizeProtocol, type AdapterName } from "./protocol-adapters";

function authorized(request: Request) {
  const runtime = env as unknown as Record<string, string | undefined>;
  return Boolean(runtime.ADAPTER_INGEST_KEY && request.headers.get("x-adapter-key") === runtime.ADAPTER_INGEST_KEY);
}

export async function adapterStatus() {
  const db = await ensureOperationalSchema();
  const rows = await db.prepare("SELECT adapter, status, COUNT(*) AS count FROM adapter_messages GROUP BY adapter, status").all();
  return Response.json({ code: 0, msg: "protocol adapter layer ready", data: { adapters: adapterNames, standardEventVersion: "1.0", counters: rows.results } });
}

export async function ingestAdapter(request: Request, adapter: AdapterName) {
  if (!authorized(request)) return Response.json({ code: 2101, msg: "adapter key invalid", data: null }, { status: 401 });
  const raw = await request.text();
  if (raw.length > 524288) return Response.json({ code: 2102, msg: "frame exceeds 512KB", data: null }, { status: 413 });
  let input: Record<string, unknown> = {}; let sourceMessageId = crypto.randomUUID(); let deviceId: string | null = null;
  const db = await ensureOperationalSchema();
  try {
    input = JSON.parse(raw) as Record<string, unknown>;
    sourceMessageId = String(input.messageId ?? (input.message as Record<string, unknown> | undefined)?.id ?? sourceMessageId);
    const event = normalizeProtocol(adapter, input); deviceId = event.deviceId; sourceMessageId = event.sourceMessageId;
    const duplicate = await db.prepare("SELECT id FROM adapter_messages WHERE adapter = ? AND source_message_id = ?").bind(adapter, sourceMessageId).first();
    if (duplicate) return Response.json({ code: 0, msg: "success", data: { accepted: true, duplicate: true } });
    const registered = await db.prepare("SELECT device_id FROM devices WHERE device_id = ?").bind(event.deviceId).first();
    if (!registered) throw new Error("UNKNOWN_DEVICE");
    const latest = await db.prepare("SELECT MAX(event_time) AS latest FROM standard_events WHERE device_id = ? AND event_type = ?").bind(event.deviceId, event.eventType).first<{ latest: number | null }>();
    const orderStatus = latest?.latest && event.eventTime < latest.latest ? "out_of_order" : Date.now() - event.eventTime > 300000 ? "late" : "normal";
    await db.batch([
      db.prepare("INSERT INTO adapter_messages(adapter, source_message_id, device_id, raw_encoding, raw_payload, normalized_json, status) VALUES(?, ?, ?, ?, ?, ?, 'accepted')").bind(adapter, sourceMessageId, event.deviceId, adapter === "tcp24" || adapter === "mqtt" ? "text/json" : "base64", raw, JSON.stringify(event)),
      db.prepare("INSERT INTO standard_events(event_id, source_message_id, adapter, device_id, event_type, event_time, protocol_version, payload_json, order_status) VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(event.eventId, event.sourceMessageId, adapter, event.deviceId, event.eventType, event.eventTime, event.protocolVersion, JSON.stringify(event.payload), orderStatus),
      db.prepare("UPDATE devices SET last_seen_at = ?, status = 1, updated_at = CURRENT_TIMESTAMP WHERE device_id = ?").bind(event.eventTime, event.deviceId),
    ]);
    return Response.json({ code: 0, msg: "success", data: { accepted: true, duplicate: false, standardEvent: event, orderStatus } });
  } catch (error) {
    const reason = error instanceof Error ? error.message : "adapter parse failed";
    await db.prepare("INSERT OR IGNORE INTO adapter_messages(adapter, source_message_id, device_id, raw_encoding, raw_payload, status, failure_reason) VALUES(?, ?, ?, ?, ?, 'quarantined', ?)").bind(adapter, sourceMessageId, deviceId, adapter === "tcp24" || adapter === "mqtt" ? "text/json" : "base64", raw, reason).run();
    return Response.json({ code: reason === "UNKNOWN_DEVICE" ? 2104 : 2103, msg: reason, data: { quarantined: true, replayable: true } }, { status: reason === "UNKNOWN_DEVICE" ? 403 : 422 });
  }
}
