import { evaluateAiBenchmark, evaluateRag } from "../../../../lib/ai-evaluation";
import { knowledgeStats } from "../../../../lib/rag";

export async function GET() {
  const evaluation = evaluateRag();
  const benchmark = evaluateAiBenchmark();
  return Response.json({
    code: 0,
    msg: "success",
    data: {
      evaluatedAt: new Date().toISOString(),
      knowledge: knowledgeStats(),
      retrieval: evaluation,
      benchmark,
      conclusion: evaluation.rate === 100 ? "RAG检索基线通过，仍需配置真实模型凭证验证生成质量。" : "RAG检索存在未命中场景，需要补充知识或调整检索规则。",
    },
  });
}
