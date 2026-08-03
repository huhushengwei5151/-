import { appendFile, readFile, rename, writeFile } from "node:fs/promises";
import { createServer } from "node:net";

const listenHost = process.env.TCP24_LISTEN_HOST || "0.0.0.0";
const listenPort = Number(process.env.TCP24_LISTEN_PORT || 9240);
const platformUrl = process.env.PLATFORM_BASE_URL;
const adapterKey = process.env.ADAPTER_INGEST_KEY;
const spoolFile = process.env.TCP24_SPOOL_FILE || "./tcp24-spool.ndjson";
const maxFrameBytes = 64 * 1024;

if (!platformUrl || !adapterKey) throw new Error("PLATFORM_BASE_URL and ADAPTER_INGEST_KEY are required");

async function forward(frame) {
  const response = await fetch(`${platformUrl.replace(/\/$/, "")}/api/v2/adapters/tcp24`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-adapter-key": adapterKey },
    body: JSON.stringify({ frame }),
    signal: AbortSignal.timeout(5000),
  });
  const body = await response.json().catch(() => ({ msg: "invalid platform response" }));
  if (!response.ok) throw new Error(`${response.status}:${body.msg || "forward failed"}`);
  return body;
}

async function spool(frame, reason) {
  await appendFile(spoolFile, `${JSON.stringify({ frame, reason, queuedAt: Date.now() })}\n`, "utf8");
}

async function handleFrame(frame, socket) {
  try {
    const result = await forward(frame);
    socket.write(`ACK|${result.data?.standardEvent?.sourceMessageId || "duplicate"}\n`);
  } catch (error) {
    await spool(frame, error instanceof Error ? error.message : "forward failed");
    socket.write("NACK|QUEUED_FOR_REPLAY\n");
  }
}

const server = createServer((socket) => {
  socket.setKeepAlive(true, 30000);
  socket.setTimeout(120000, () => socket.destroy());
  let buffer = "";
  socket.on("data", (chunk) => {
    buffer += chunk.toString("utf8");
    if (Buffer.byteLength(buffer) > maxFrameBytes) { socket.write("NACK|FRAME_TOO_LARGE\n"); socket.destroy(); return; }
    const frames = buffer.split(/\r?\n/); buffer = frames.pop() || "";
    for (const frame of frames.map((item) => item.trim()).filter(Boolean)) void handleFrame(frame, socket);
  });
  socket.on("error", () => undefined);
});

let replaying = false;
async function replaySpool() {
  if (replaying) return; replaying = true;
  const processing = `${spoolFile}.processing`;
  try {
    await rename(spoolFile, processing);
    const lines = (await readFile(processing, "utf8")).split("\n").filter(Boolean);
    const remaining = [];
    for (const line of lines) {
      const item = JSON.parse(line);
      try { await forward(item.frame); } catch (error) { remaining.push({ ...item, reason: error instanceof Error ? error.message : "replay failed", retriedAt: Date.now() }); }
    }
    await writeFile(processing, "", "utf8");
    if (remaining.length) await appendFile(spoolFile, `${remaining.map((item) => JSON.stringify(item)).join("\n")}\n`, "utf8");
  } catch (error) {
    if (!(error instanceof Error && "code" in error && error.code === "ENOENT")) console.error("spool replay error", error);
  } finally { replaying = false; }
}

setInterval(() => void replaySpool(), 15000).unref();
server.listen(listenPort, listenHost, () => console.log(`TCP 2.4 gateway listening on ${listenHost}:${listenPort}`));

async function shutdown() {
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 5000).unref();
}
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
