import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("contains the complete care platform product shell", async () => {
  const [page, engineeringPage, dashboard, layout, packageJson, residentsApi, devicesApi, telemetryV1, integrationApi, aiApi, aiValidationApi, aiEvaluation, adapters, commands, runtime, tcpGateway, kafkaGateway, ragCode, ragJson, baseline, healthBaselineJson] = await Promise.all([
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/engineering/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/Dashboard.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/layout.tsx", import.meta.url), "utf8"),
    readFile(new URL("../package.json", import.meta.url), "utf8"),
    readFile(new URL("../app/api/residents/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/devices/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/v1/telemetry/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/v1/integration/events/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/ai/care-analysis/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/ai/validation/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../lib/ai-evaluation.ts", import.meta.url), "utf8"),
    readFile(new URL("../lib/protocol-adapters.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/v2/commands/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../db/runtime.ts", import.meta.url), "utf8"),
    readFile(new URL("../gateways/tcp24/server.mjs", import.meta.url), "utf8"),
    readFile(new URL("../gateways/kafka/consumer.mjs", import.meta.url), "utf8"),
    readFile(new URL("../lib/rag.ts", import.meta.url), "utf8"),
    readFile(new URL("../lib/rag-knowledge.json", import.meta.url), "utf8"),
    readFile(new URL("../app/baseline.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/health-baseline.generated.json", import.meta.url), "utf8"),
  ]);
  const styles = await readFile(new URL("../app/globals.css", import.meta.url), "utf8");
  assert.match(page, /<Dashboard\s*\/>/);
  assert.match(engineeringPage, /portal="engineering"/);
  assert.match(dashboard, /护理工作端/);
  assert.match(dashboard, /系统工程端/);
  assert.match(dashboard, /href=\{portal === "care" \? "\/engineering" : "\/"\}/);
  assert.match(dashboard, /3位长者需要重点复核/);
  assert.match(dashboard, /护理工作台/);
  assert.match(dashboard, /长者健康档案/);
  assert.match(dashboard, /健康事件/);
  assert.match(dashboard, /建立长者档案/);
  assert.match(dashboard, /同步并绑定/);
  assert.match(residentsApi, /INSERT INTO residents/);
  assert.match(residentsApi, /DEVICE_ADMIN_KEY/);
  assert.match(residentsApi, /x-admin-key/i);
  assert.match(devicesApi, /INSERT INTO devices/);
  assert.match(dashboard, /POST \/api\/v1\/telemetry/);
  assert.match(dashboard, /HMAC-SHA256/);
  assert.match(telemetryV1, /status", "vital", "fall", "activity", "outbed", "movement", "sleep/);
  assert.match(telemetryV1, /UNKNOWN_DEVICE/);
  assert.match(telemetryV1, /duplicate: true/);
  assert.match(integrationApi, /X-Integration-Key/i);
  assert.match(integrationApi, /radar_http_flat/);
  assert.match(integrationApi, /UNKNOWN_DEVICE/);
  assert.match(integrationApi, /pointCloudNum/);
  assert.match(integrationApi, /bodyMotions|targetDate/);
  assert.match(dashboard, /POST \/api\/v1\/integration\/events/);
  assert.match(dashboard, /Kafka → HTTPS标准入口/);
  assert.match(dashboard, /7天数据回放任务/);
  assert.match(dashboard, /新设备先在小程序完成扫码、配网和激活/);
  assert.match(dashboard, /AI护理助手/);
  assert.match(aiApi, /QWEN_API_KEY/);
  assert.match(aiApi, /QWEN_BASE_URL/);
  assert.match(aiApi, /AI_API_KEY/);
  assert.match(aiApi, /AI_BASE_URL/);
  assert.match(aiApi, /AI_PROVIDER/);
  assert.match(aiApi, /AI_ENVIRONMENT/);
  assert.match(aiApi, /AI_KEY_EXPIRES_AT/);
  assert.match(aiApi, /AI_WEB_ACCESS_KEY/);
  assert.match(aiApi, /\/chat\/completions/);
  assert.match(aiApi, /\/v1\/messages/);
  assert.match(aiApi, /x-api-key/);
  assert.match(aiApi, /retrieveKnowledge/);
  assert.match(aiApi, /const sources = sourceList/);
  assert.match(aiApi, /不得进行疾病诊断/);
  assert.match(aiApi, /50000/);
  assert.match(aiApi, /本地RAG兜底/);
  assert.match(aiApi, /max_tokens: 1500/);
  assert.match(aiApi, /离床只是雷达上报的床位状态/);
  assert.match(aiApi, /生命雷达是非接触设备/);
  assert.match(aiApi, /不得判断个体或群体“正常”“稳定”“处于范围内”“严重”/);
  assert.match(aiApi, /不得臆测指示灯、工作姿态、具体故障或现场整改结果/);
  assert.match(aiApi, /detectUnsafeInference/);
  assert.match(aiApi, /UNSUPPORTED_GROUP_STATUS/);
  assert.match(aiApi, /UNSUPPORTED_PATHOLOGY/);
  assert.match(aiApi, /本地RAG安全兜底/);
  assert.match(aiApi, /care-management-resource-v6/);
  assert.match(aiApi, /personalizationRules/);
  assert.match(aiApi, /每条护理建议必须写出当前长者名称/);
  assert.match(aiApi, /机构均值只能描述/);
  assert.match(aiApi, /本地RAG个体化复核版本/);
  assert.match(aiApi, /upstreamFallback/);
  assert.match(dashboard, /补充个体护理资料/);
  assert.match(dashboard, /待人工补充/);
  assert.match(dashboard, /individualAiContext/);
  assert.match(dashboard, /个体与机构背景差异/);
  assert.match(dashboard, /护理员阅读顺序/);
  assert.match(dashboard, /CareAdviceView/);
  assert.match(aiApi, /caregiverLanguageRules/);
  assert.match(aiApi, /现在做什么/);
  assert.match(aiApi, /固定分层工作流/);
  assert.match(aiApi, /第1层事实提取/);
  assert.match(aiApi, /第5层安全质控/);
  assert.match(aiApi, /不得输出思维链/);
  assert.match(aiApi, /outputContracts/);
  assert.match(aiApi, /temperature: 0\.1/);
  assert.match(aiApi, /模型初稿包含缺少数据依据的健康判断/);
  assert.match(aiApi, /完成与交班标准/);
  assert.match(aiValidationApi, /evaluateRag/);
  assert.match(aiValidationApi, /evaluateAiBenchmark/);
  assert.match(aiEvaluation, /跌倒与离床/);
  assert.match(aiEvaluation, /睡眠与夜间体动/);
  assert.match(aiEvaluation, /能力评估/);
  assert.match(dashboard, /赛题2 · 四项AI能力/);
  assert.match(dashboard, /机构全体长者/);
  assert.match(dashboard, /单个长者/);
  assert.match(dashboard, /问答成功率/);
  assert.match(dashboard, /护理资源建议与执行安排/);
  assert.match(dashboard, /测试环境 · 已内置服务端模型凭证/);
  assert.match(dashboard, /AI与护理知识库已就绪/);
  assert.match(dashboard, /care-analysis\?session=site-v1/);
  assert.match(aiApi, /anlan_ai_session/);
  assert.match(aiApi, /HttpOnly; Secure; SameSite=Strict/);
  assert.match(aiApi, /signSiteSession/);
  assert.match(baseline, /sleepMinutes/);
  const healthBaseline = JSON.parse(healthBaselineJson);
  assert.equal(Object.keys(healthBaseline.devices).length, 10);
  assert.equal(healthBaseline.tableRows.breathe_heartbeat_static, 68302);
  assert.equal(healthBaseline.tableRows.device_blood_pressure_record, 110297);
  assert.equal(healthBaseline.tableRows.in_off_bed_record, 74781);
  assert.match(dashboard, /脱敏SQL完整画像/);
  assert.match(dashboard, /设备个体阈值/);
  assert.match(ragCode, /knowledgeStats/);
  const knowledge = JSON.parse(ragJson);
  assert.ok(knowledge.length >= 300);
  assert.ok(new Set(knowledge.map((item) => item.source)).size >= 15);
  assert.match(dashboard, /第二阶段 · 标准事件总线/);
  assert.match(dashboard, /第三阶段 · 设备控制闭环/);
  assert.match(adapters, /parseTcp24/);
  assert.match(adapters, /crc16/);
  assert.match(adapters, /parseMqtt/);
  assert.match(adapters, /parseProtobuf4g/);
  assert.match(commands, /设备能力清单不支持该命令/);
  assert.match(runtime, /CREATE TABLE IF NOT EXISTS standard_events/);
  assert.match(runtime, /CREATE TABLE IF NOT EXISTS device_commands/);
  assert.match(runtime, /CREATE TABLE IF NOT EXISTS command_attempts/);
  assert.match(tcpGateway, /createServer/);
  assert.match(tcpGateway, /QUEUED_FOR_REPLAY/);
  assert.match(tcpGateway, /replaySpool/);
  assert.match(kafkaGateway, /topic.*partition.*message\.offset/s);
  assert.match(kafkaGateway, /commitOffsets/);
  assert.match(kafkaGateway, /x-integration-key/);
  assert.match(dashboard, /AI生成今日护理计划/);
  assert.match(dashboard, /AI解读7天数据/);
  assert.match(dashboard, /AI复核此事件/);
  assert.match(dashboard, /AI护理问答/);
  assert.match(dashboard, /个人健康报告/);
  assert.match(dashboard, /今日护理计划/);
  assert.match(dashboard, /机构护理资源周报/);
  assert.match(dashboard, /报告受众：院长 \/ 护理主管/);
  assert.match(aiApi, /班次与任务分配/);
  assert.match(aiApi, /跨岗位协作建议/);
  assert.match(aiApi, /下周资源调整重点/);
  assert.match(dashboard, /导出护理建议PDF/);
  assert.match(dashboard, /导出详细PDF/);
  assert.match(dashboard, /知识来源与引用依据/);
  assert.match(dashboard, /护理员复核签字/);
  assert.match(dashboard, /PDF优先展示重点对象、护理资源安排和当班任务/);
  assert.match(dashboard, /问护理助手/);
  assert.match(dashboard, /本周资源报告/);
  assert.match(dashboard, /本月资源报告/);
  assert.match(dashboard, /exportAiReport/);
  assert.match(aiApi, /quick_qa/);
  assert.match(aiApi, /personal_report/);
  assert.match(aiApi, /work_plan/);
  assert.match(aiApi, /institution_report/);
  assert.match(dashboard, /正在检索护理知识/);
  assert.match(dashboard, /专业回复流程/);
  assert.match(dashboard, /事实 → 证据 → 风险 → 行动 → 安全复核/);
  assert.match(dashboard, /专业分层结果已生成/);
  assert.match(styles, /visual-polish-v2/);
  assert.match(styles, /focus-visible/);
  assert.match(styles, /prefers-reduced-motion/);
  assert.match(dashboard, /已启用本地RAG兜底/);
  assert.match(layout, /安澜智慧看护中台/);
  assert.doesNotMatch(`${page}${dashboard}${layout}${packageJson}`, /codex-preview|Building your site|react-loading-skeleton/);
});
