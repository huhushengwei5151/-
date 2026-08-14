import { Kafka, logLevel } from "kafkajs";

const required = ["KAFKA_BROKERS", "INTEGRATION_PUSH_URL", "INTEGRATION_PUSH_KEY"];
for (const name of required) if (!process.env[name]) throw new Error(`${name} is required`);

const topics = (process.env.KAFKA_TOPICS || process.env.KAFKA_TOPIC || "").split(",").map((item) => item.trim()).filter(Boolean);
if (!topics.length) throw new Error("KAFKA_TOPICS or KAFKA_TOPIC is required");
const brokers = process.env.KAFKA_BROKERS.split(",").map((item) => item.trim()).filter(Boolean);
const ssl = process.env.KAFKA_SSL !== "false";
const sasl = process.env.KAFKA_USERNAME ? {
  mechanism: process.env.KAFKA_SASL_MECHANISM || "plain",
  username: process.env.KAFKA_USERNAME,
  password: process.env.KAFKA_PASSWORD || "",
} : undefined;
const kafka = new Kafka({ clientId: process.env.KAFKA_CLIENT_ID || "anlan-care-gateway", brokers, ssl, sasl, logLevel: logLevel.INFO });
const consumer = kafka.consumer({ groupId: process.env.KAFKA_GROUP_ID || "anlan-care-events-v1" });
const producer = process.env.KAFKA_DLQ_TOPIC ? kafka.producer() : null;
const maxAttempts = Math.max(1, Number(process.env.HTTP_MAX_ATTEMPTS || 4));
const nonRetryableCodes = new Set([1001, 1002, 1003, 1004, 1005, 1008]);

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function normalizeMessage(value) {
  const parsed = JSON.parse(value);
  if (parsed && typeof parsed === "object" && parsed.payload && parsed.eventType) {
    return JSON.stringify({ deviceName: parsed.deviceName || parsed.deviceId, time: parsed.eventTime || parsed.time, ...parsed.payload });
  }
  return value;
}

async function sendDlq(topic, partition, message, failure) {
  if (!producer) return;
  await producer.send({ topic: process.env.KAFKA_DLQ_TOPIC, messages: [{
    key: message.key,
    value: JSON.stringify({ source: { topic, partition, offset: message.offset }, failure, raw: message.value?.toString("utf8") || "" }),
    headers: { "x-original-topic": topic, "x-original-offset": message.offset },
  }] });
}

async function forward(topic, partition, message) {
  const sourceId = `${topic}:${partition}:${message.offset}`;
  const raw = message.value?.toString("utf8") || "";
  let body;
  try { body = normalizeMessage(raw); } catch (error) {
    await sendDlq(topic, partition, message, { code: "INVALID_KAFKA_JSON", detail: error instanceof Error ? error.message : "invalid JSON" });
    return { terminal: true, reason: "invalid JSON sent to DLQ" };
  }
  let lastFailure = "unknown forwarding failure";
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const response = await fetch(process.env.INTEGRATION_PUSH_URL, {
        method: "POST",
        headers: {
          "content-type": "application/json", "x-integration-key": process.env.INTEGRATION_PUSH_KEY,
          "x-message-id": sourceId, "x-source-adapter": "kafka_flat",
          "x-kafka-topic": topic, "x-kafka-partition": String(partition), "x-kafka-offset": message.offset,
        },
        body,
        signal: AbortSignal.timeout(Number(process.env.HTTP_TIMEOUT_MS || 3000)),
      });
      const result = await response.json().catch(() => ({ code: -1, msg: "non-JSON response" }));
      if (response.ok && result.code === 0) return { terminal: true, duplicate: Boolean(result.data?.duplicate) };
      lastFailure = `HTTP ${response.status}, code ${result.code}, ${result.msg || ""}`;
      if (nonRetryableCodes.has(Number(result.code))) {
        await sendDlq(topic, partition, message, { code: result.code, detail: lastFailure, quarantinedByPlatform: [1002, 1003].includes(Number(result.code)) });
        return { terminal: true, reason: lastFailure };
      }
    } catch (error) {
      lastFailure = error instanceof Error ? error.message : "network failure";
    }
    if (attempt < maxAttempts) await sleep(Math.min(8000, 500 * 2 ** (attempt - 1)));
  }
  throw new Error(`forward failed after ${maxAttempts} attempts: ${lastFailure}`);
}

await consumer.connect();
if (producer) await producer.connect();
for (const topic of topics) await consumer.subscribe({ topic, fromBeginning: process.env.KAFKA_FROM_BEGINNING === "true" });
await consumer.run({
  autoCommit: false,
  eachMessage: async ({ topic, partition, message }) => {
    const result = await forward(topic, partition, message);
    console.info(JSON.stringify({ event: "kafka_message_processed", topic, partition, offset: message.offset, ...result }));
    await consumer.commitOffsets([{ topic, partition, offset: String(BigInt(message.offset) + 1n) }]);
  },
});

for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, async () => {
  await consumer.disconnect();
  if (producer) await producer.disconnect();
  process.exit(0);
});
