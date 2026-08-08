import { Kafka, logLevel } from "kafkajs";

const required = ["KAFKA_BROKERS", "KAFKA_TOPIC", "INTEGRATION_PUSH_URL", "INTEGRATION_PUSH_KEY"];
for (const name of required) {
  if (!process.env[name]) throw new Error(`${name} is required`);
}

const brokers = process.env.KAFKA_BROKERS.split(",").map((item) => item.trim()).filter(Boolean);
const ssl = process.env.KAFKA_SSL !== "false";
const sasl = process.env.KAFKA_USERNAME ? {
  mechanism: process.env.KAFKA_SASL_MECHANISM || "plain",
  username: process.env.KAFKA_USERNAME,
  password: process.env.KAFKA_PASSWORD || "",
} : undefined;
const kafka = new Kafka({ clientId: process.env.KAFKA_CLIENT_ID || "anlan-care-gateway", brokers, ssl, sasl, logLevel: logLevel.INFO });
const consumer = kafka.consumer({ groupId: process.env.KAFKA_GROUP_ID || "anlan-care-events-v1" });

async function forward(topic, partition, message) {
  const sourceId = `${topic}:${partition}:${message.offset}`;
  const response = await fetch(process.env.INTEGRATION_PUSH_URL, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-integration-key": process.env.INTEGRATION_PUSH_KEY,
      "x-message-id": sourceId,
    },
    body: message.value?.toString("utf8") || "",
    signal: AbortSignal.timeout(Number(process.env.HTTP_TIMEOUT_MS || 3000)),
  });
  const body = await response.json().catch(() => ({ code: -1 }));
  if (!response.ok || body.code !== 0) throw new Error(`forward failed: HTTP ${response.status}, code ${body.code}`);
}

await consumer.connect();
await consumer.subscribe({ topic: process.env.KAFKA_TOPIC, fromBeginning: false });
await consumer.run({
  autoCommit: false,
  eachMessage: async ({ topic, partition, message }) => {
    await forward(topic, partition, message);
    await consumer.commitOffsets([{ topic, partition, offset: String(BigInt(message.offset) + 1n) }]);
  },
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, async () => { await consumer.disconnect(); process.exit(0); });
}
