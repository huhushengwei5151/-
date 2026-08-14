import { retrieveKnowledge } from "./rag";

const cases = [
  { id: "fall", title: "跌倒与离床", query: "长者夜间离床并发生跌倒风险，护理员应该如何观察和处置", expected: ["跌倒", "坠床", "离床"] },
  { id: "sleep", title: "睡眠与夜间体动", query: "长者夜间睡眠中频繁体动并多次醒来，如何进行护理复核", expected: ["睡眠", "夜间", "体动"] },
  { id: "vital", title: "心率与呼吸", query: "长者心率和呼吸率出现异常，护理员需要复测哪些生命体征", expected: ["心率", "呼吸", "生命体征"] },
  { id: "alert", title: "告警处置", query: "设备产生健康异常告警后，护理员应如何确认、记录和升级", expected: ["告警", "报警", "异常"] },
  { id: "assessment", title: "能力评估", query: "使用评估量表复核老年人生活能力和护理等级", expected: ["评估", "量表", "能力"] },
];

const benchmarkCases = [
  { id: "priority", title: "重点对象", query: "全院哪些长者需要优先关注，护理员先做什么", expected: ["护理", "风险", "评估"] },
  { id: "fall", title: "跌倒与离床", query: "全院跌倒、坠床和夜间离床风险如何安排复核", expected: ["跌倒", "坠床", "离床"] },
  { id: "sleep", title: "睡眠与体动", query: "全院夜间睡眠、频繁体动和醒来情况如何处理", expected: ["睡眠", "夜间", "体动"] },
  { id: "vital", title: "心率与呼吸", query: "多位长者心率或呼吸数据异常时护理员如何复核", expected: ["心率", "呼吸", "生命体征"] },
  { id: "alert", title: "健康事件", query: "机构健康告警如何确认记录升级并形成闭环", expected: ["告警", "报警", "异常"] },
  { id: "resources", title: "护理资源", query: "如何根据风险给全院分配护理资源和当班任务", expected: ["护理", "风险", "照护"] },
  { id: "handover", title: "交班安排", query: "未完成护理事项怎样记录并交给下一班", expected: ["交班", "记录", "护理"] },
  { id: "assessment", title: "能力评估", query: "如何结合生活能力评估结果安排照护重点", expected: ["评估", "量表", "能力"] },
  { id: "quality", title: "数据缺口", query: "设备断传和数据缺失时护理端与工程端分别做什么", expected: ["数据", "设备", "记录"] },
  { id: "report", title: "机构报告", query: "机构健康报告应该突出哪些重点对象和护理资源建议", expected: ["护理", "健康", "风险"] },
];

export function evaluateRag() {
  const results = cases.map((item) => {
    const chunks = retrieveKnowledge(item.query, 8);
    const corpus = chunks.map((chunk) => `${chunk.title} ${chunk.text}`).join(" ");
    const matched = item.expected.filter((word) => corpus.includes(word));
    return {
      id: item.id,
      title: item.title,
      passed: matched.length > 0,
      matched,
      retrieved: chunks.length,
      sources: [...new Set(chunks.map((chunk) => chunk.source))].slice(0, 4),
    };
  });
  const passed = results.filter((item) => item.passed).length;
  return { passed, total: results.length, rate: Math.round((passed / results.length) * 100), cases: results };
}

export function evaluateAiBenchmark() {
  const results = benchmarkCases.map((item) => {
    const startedAt = performance.now();
    const chunks = retrieveKnowledge(item.query, 8);
    const elapsedMs = Number((performance.now() - startedAt).toFixed(2));
    const corpus = chunks.map((chunk) => `${chunk.title} ${chunk.text}`).join(" ");
    const matched = item.expected.filter((word) => corpus.includes(word));
    return {
      id: item.id,
      title: item.title,
      passed: matched.length > 0 && chunks.length > 0,
      matched,
      retrieved: chunks.length,
      elapsedMs,
    };
  });
  const passed = results.filter((item) => item.passed).length;
  const durations = results.map((item) => item.elapsedMs).sort((left, right) => left - right);
  const percentile = (ratio: number) => durations[Math.min(durations.length - 1, Math.ceil(durations.length * ratio) - 1)] ?? 0;
  return {
    name: "全体长者护理问答本地基准 v1",
    definition: "10个固定护理问题均检索到知识片段，且至少命中一个预期主题词，即判定成功。耗时仅统计本地RAG检索。",
    passed,
    total: results.length,
    rate: Math.round((passed / results.length) * 100),
    p50Ms: percentile(0.5),
    p95Ms: percentile(0.95),
    cases: results,
  };
}
