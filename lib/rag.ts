import knowledge from "./rag-knowledge.json";

export type KnowledgeChunk = { id: string; source: string; locator: string; title: string; category: string; text: string };

function terms(value: string) {
  const normalized = value.toLowerCase().replace(/[\s\p{P}\p{S}]+/gu, " ");
  const latin = normalized.match(/[a-z0-9][a-z0-9._/-]{1,}/g) ?? [];
  const chineseRuns = normalized.match(/[\u3400-\u9fff]{2,}/g) ?? [];
  const chinese: string[] = [];
  for (const run of chineseRuns) {
    chinese.push(run);
    for (let index = 0; index < run.length - 1; index += 1) chinese.push(run.slice(index, index + 2));
  }
  return [...new Set([...latin, ...chinese].filter((term) => term.length > 1))];
}

export function retrieveKnowledge(query: string, limit = 8) {
  const queryTerms = terms(query);
  const scored = (knowledge as KnowledgeChunk[]).map((chunk) => {
    const title = `${chunk.source} ${chunk.title} ${chunk.category}`.toLowerCase();
    const text = chunk.text.toLowerCase();
    let score = 0;
    for (const term of queryTerms) {
      if (title.includes(term)) score += term.length >= 4 ? 8 : 4;
      if (text.includes(term)) score += term.length >= 4 ? 4 : 1;
    }
    if (/跌倒|离床/.test(query) && /跌倒|坠床|步态|环境/.test(text)) score += 8;
    if (/睡眠|夜间/.test(query) && /睡眠|助眠|夜间|体动/.test(text)) score += 8;
    if (/心率|呼吸|体征/.test(query) && /心率|呼吸|生命体征|观察/.test(text)) score += 8;
    if (/告警|异常/.test(query) && /告警|报警|异常|上报|处置/.test(text)) score += 7;
    if (/评估|能力|量表/.test(query) && /评估|量表|能力|等级/.test(text)) score += 7;
    return { chunk, score };
  }).filter((item) => item.score > 0).sort((a, b) => b.score - a.score);

  const selected: KnowledgeChunk[] = []; const sourceCounts = new Map<string, number>();
  for (const item of scored) {
    const count = sourceCounts.get(item.chunk.source) ?? 0;
    if (count >= 2) continue;
    selected.push(item.chunk); sourceCounts.set(item.chunk.source, count + 1);
    if (selected.length >= limit) break;
  }
  if (selected.length < Math.min(4, limit)) {
    for (const chunk of knowledge as KnowledgeChunk[]) {
      if (!selected.some((item) => item.id === chunk.id)) selected.push(chunk);
      if (selected.length >= Math.min(4, limit)) break;
    }
  }
  return selected;
}

export function knowledgeStats() {
  const chunks = knowledge as KnowledgeChunk[];
  return { chunks: chunks.length, sources: new Set(chunks.map((chunk) => chunk.source)).size, characters: chunks.reduce((total, chunk) => total + chunk.text.length, 0) };
}
