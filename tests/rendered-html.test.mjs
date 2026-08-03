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
  assert.match(dashboard, /10 台生命雷达均已连接/);
  assert.match(dashboard, /态势总览/);
  assert.match(dashboard, /POST \/api\/telemetry/);
  assert.match(dashboard, /7天数据回放任务/);
  assert.match(layout, /安澜智慧看护中台/);
  assert.doesNotMatch(`${page}${dashboard}${layout}${packageJson}`, /codex-preview|Building your site|react-loading-skeleton/);
});
