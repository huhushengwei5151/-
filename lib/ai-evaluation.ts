import { retrieveKnowledge } from "./rag";

const cases = [
  { id: "fall", title: "跌倒与离床", query: "长者夜间离床并发生跌倒风险，护理员应该如何观察和处置", expected: ["跌倒", "坠床", "离床"] },
  { id: "sleep", title: "睡眠与夜间体动", query: "长者夜间睡眠中频繁体动并多次醒来，如何进行护理复核", expected: ["睡眠", "夜间", "体动"] },
  { id: "vital", title: "心率与呼吸", query: "长者心率和呼吸率出现异常，护理员需要复测哪些生命体征", expected: ["心率", "呼吸", "生命体征"] },
  { id: "alert", title: "告警处置", query: "设备产生健康异常告警后，护理员应如何确认、记录和升级", expected: ["告警", "报警", "异常"] },
  { id: "assessment", title: "能力评估", query: "使用评估量表复核老年人生活能力和护理等级", expected: ["评估", "量表", "能力"] },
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
