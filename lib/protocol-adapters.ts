export const adapterNames = ["tcp24", "cat1", "mqtt", "protobuf4g"] as const;
export type AdapterName = typeof adapterNames[number];
export type EventType = "status" | "vital" | "fall" | "activity" | "outbed" | "movement" | "sleep";
export type StandardEvent = {
  eventId: string; sourceMessageId: string; adapter: AdapterName; protocolVersion: string;
  deviceId: string; eventType: EventType; eventTime: number; payload: Record<string, unknown>;
};

const types = new Set<EventType>(["status", "vital", "fall", "activity", "outbed", "movement", "sleep"]);

function asEvent(adapter: AdapterName, value: Record<string, unknown>): StandardEvent {
  const deviceId = String(value.deviceId ?? value.deviceName ?? "").trim();
  const sourceMessageId = String(value.messageId ?? value.sourceMessageId ?? "").trim();
  const eventType = String(value.eventType ?? "") as EventType;
  const eventTime = Number(value.eventTime);
  const payload = value.payload;
  if (!deviceId || !sourceMessageId || !types.has(eventType) || !Number.isSafeInteger(eventTime) || eventTime <= 0 || !payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error("deviceId, messageId, supported eventType, millisecond eventTime and object payload are required");
  }
  return { eventId: crypto.randomUUID(), sourceMessageId, adapter, protocolVersion: String(value.protocolVersion ?? "1.0"), deviceId, eventType, eventTime, payload: payload as Record<string, unknown> };
}

function bytesFromBase64(value: string) {
  const binary = atob(value);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function crc16(bytes: Uint8Array) {
  let crc = 0xffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc & 1) ? (crc >>> 1) ^ 0xa001 : crc >>> 1;
  }
  return crc & 0xffff;
}

export function parseTcp24(input: Record<string, unknown>) {
  const frame = String(input.frame ?? "").trim();
  const match = /^\$2\.4\|([^|]+)\|([^|]+)\|([^|]+)\|(\d+)\|(.+?)(?:\*([0-9A-Fa-f]{2}))?$/.exec(frame);
  if (!match) throw new Error("invalid TCP 2.4 gateway frame");
  if (match[6]) {
    const body = frame.slice(1, frame.lastIndexOf("*"));
    let checksum = 0;
    for (const char of body) checksum ^= char.charCodeAt(0);
    if (checksum !== Number.parseInt(match[6], 16)) throw new Error("TCP 2.4 checksum mismatch");
  }
  const payload = Object.fromEntries(match[5].split(",").map((pair) => {
    const [key, raw = ""] = pair.split("=");
    const numeric = Number(raw);
    return [key, raw !== "" && Number.isFinite(numeric) ? numeric : raw];
  }));
  return asEvent("tcp24", { deviceId: match[1], messageId: match[2], eventType: match[3], eventTime: Number(match[4]), payload, protocolVersion: "2.4" });
}

export function parseCat1(input: Record<string, unknown>) {
  const bytes = bytesFromBase64(String(input.frameBase64 ?? ""));
  if (bytes.length < 17 || bytes[0] !== 0xaa || bytes[1] !== 0x55) throw new Error("invalid Cat.1 frame header or length");
  const suppliedCrc = bytes[bytes.length - 2] | (bytes[bytes.length - 1] << 8);
  if (crc16(bytes.slice(0, -2)) !== suppliedCrc) throw new Error("Cat.1 CRC16 mismatch");
  const typeMap: EventType[] = ["status", "vital", "fall", "activity", "outbed", "movement", "sleep"];
  const eventType = typeMap[bytes[3]];
  const deviceLength = bytes[4];
  const deviceEnd = 5 + deviceLength;
  if (!eventType || deviceEnd + 10 > bytes.length) throw new Error("invalid Cat.1 type or device length");
  const deviceId = new TextDecoder().decode(bytes.slice(5, deviceEnd));
  let eventTime = 0n;
  for (const byte of bytes.slice(deviceEnd, deviceEnd + 8)) eventTime = (eventTime << 8n) | BigInt(byte);
  const payloadText = new TextDecoder().decode(bytes.slice(deviceEnd + 8, -2));
  const payload = JSON.parse(payloadText) as Record<string, unknown>;
  return asEvent("cat1", { deviceId, messageId: input.messageId, eventType, eventTime: Number(eventTime), payload, protocolVersion: String(bytes[2]) });
}

export function parseMqtt(input: Record<string, unknown>) {
  const topic = String(input.topic ?? "");
  const match = /^\/sys\/([^/]+)\/thing\/event\/([^/]+)\/post$/.exec(topic);
  const message = input.message as Record<string, unknown> | undefined;
  if (!match || !message) throw new Error("invalid MQTT thing-model topic or message");
  return asEvent("mqtt", { deviceId: match[1], messageId: message.id, eventType: match[2], eventTime: message.time, payload: message.params, protocolVersion: "thing-model-1.0" });
}

function readVarint(bytes: Uint8Array, cursor: { value: number }) {
  let result = 0n; let shift = 0n;
  while (cursor.value < bytes.length) {
    const byte = bytes[cursor.value++]; result |= BigInt(byte & 0x7f) << shift;
    if ((byte & 0x80) === 0) return result;
    shift += 7n;
    if (shift > 63n) throw new Error("protobuf varint overflow");
  }
  throw new Error("truncated protobuf varint");
}

export function parseProtobuf4g(input: Record<string, unknown>) {
  if (input.decodedFields && typeof input.decodedFields === "object") return asEvent("protobuf4g", input.decodedFields as Record<string, unknown>);
  const bytes = bytesFromBase64(String(input.frameBase64 ?? ""));
  const fields: Record<number, unknown> = {}; const cursor = { value: 0 };
  while (cursor.value < bytes.length) {
    const tag = Number(readVarint(bytes, cursor)); const field = tag >>> 3; const wire = tag & 7;
    if (wire === 0) fields[field] = Number(readVarint(bytes, cursor));
    else if (wire === 2) {
      const length = Number(readVarint(bytes, cursor));
      if (cursor.value + length > bytes.length) throw new Error("truncated protobuf field");
      fields[field] = new TextDecoder().decode(bytes.slice(cursor.value, cursor.value + length)); cursor.value += length;
    } else throw new Error(`unsupported protobuf wire type ${wire}`);
  }
  let payload: Record<string, unknown>;
  try { payload = JSON.parse(String(fields[5] ?? "{}")); } catch { throw new Error("protobuf payload_json is invalid"); }
  return asEvent("protobuf4g", { deviceId: fields[1], messageId: fields[2], eventType: fields[3], eventTime: fields[4], payload, protocolVersion: fields[6] ?? "4g-proto-1.0" });
}

export function normalizeProtocol(adapter: AdapterName, input: Record<string, unknown>) {
  if (adapter === "tcp24") return parseTcp24(input);
  if (adapter === "cat1") return parseCat1(input);
  if (adapter === "mqtt") return parseMqtt(input);
  return parseProtobuf4g(input);
}
