import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("contains the complete care platform product shell", async () => {
  const [page, dashboard, layout, packageJson] = await Promise.all([
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/Dashboard.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/layout.tsx", import.meta.url), "utf8"),
    readFile(new URL("../package.json", import.meta.url), "utf8"),
  ]);
  assert.match(page, /<Dashboard\s*\/>/);
  assert.match(dashboard, /3位长者需要重点复核/);
  assert.match(dashboard, /护理工作台/);
  assert.match(dashboard, /长者健康档案/);
  assert.match(dashboard, /健康事件/);
  assert.match(dashboard, /POST \/api\/telemetry/);
  assert.match(dashboard, /7天数据回放任务/);
  assert.match(layout, /安澜智慧看护中台/);
  assert.doesNotMatch(`${page}${dashboard}${layout}${packageJson}`, /codex-preview|Building your site|react-loading-skeleton/);
});
