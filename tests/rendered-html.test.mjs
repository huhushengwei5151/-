import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("contains the complete care platform product shell", async () => {
  const [page, dashboard, layout, packageJson, residentsApi, devicesApi, telemetryV1] = await Promise.all([
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/Dashboard.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/layout.tsx", import.meta.url), "utf8"),
    readFile(new URL("../package.json", import.meta.url), "utf8"),
    readFile(new URL("../app/api/residents/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/devices/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/v1/telemetry/route.ts", import.meta.url), "utf8"),
  ]);
  assert.match(page, /<Dashboard\s*\/>/);
  assert.match(dashboard, /3位长者需要重点复核/);
  assert.match(dashboard, /护理工作台/);
  assert.match(dashboard, /长者健康档案/);
  assert.match(dashboard, /健康事件/);
  assert.match(dashboard, /建立长者档案/);
  assert.match(dashboard, /登记并绑定/);
  assert.match(residentsApi, /INSERT INTO residents/);
  assert.match(devicesApi, /INSERT INTO devices/);
  assert.match(dashboard, /POST \/api\/v1\/telemetry/);
  assert.match(dashboard, /HMAC-SHA256/);
  assert.match(telemetryV1, /status", "vital", "fall", "activity", "outbed", "movement", "sleep/);
  assert.match(telemetryV1, /UNKNOWN_DEVICE/);
  assert.match(telemetryV1, /duplicate: true/);
  assert.match(dashboard, /7天数据回放任务/);
  assert.match(layout, /安澜智慧看护中台/);
  assert.doesNotMatch(`${page}${dashboard}${layout}${packageJson}`, /codex-preview|Building your site|react-loading-skeleton/);
});
