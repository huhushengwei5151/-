import { env } from "cloudflare:workers";

type CareTask = "daily_report" | "weekly_report" | "risk_summary" | "care_plan";
type CareRequest = { task?: CareTask; residentId?: string; context?: string };

const taskLabels: Record<CareTask, string> = {
  daily_report: "当日护理摘要",
  weekly_report: "7天趋势小结",
  risk_summary: "风险复核清单",
  care_plan: "护理行动建议",
};

function runtimeConfig() {
  const runtime = env as unknown as Record<string, string | undefined>;
  return {
    apiKey: runtime.QWEN_API_KEY,
    baseUrl: runtime.QWEN_BASE_URL,
    accessKey: runtime.AI_WEB_ACCESS_KEY,
    model: runtime.QWEN_MODEL || "qwen-plus",
  };
}

export async function GET() {
  const config = runtimeConfig();
  return Response.json({ code: 0, msg: "success", data: { configured: Boolean(config.apiKey && config.baseUrl && config.accessKey), model: config.model, provider: "Alibaba Cloud Model Studio / Qwen" } });
}

export async function POST(request: Request) {
  const config = runtimeConfig();
  if (!config.apiKey || !config.baseUrl || !config.accessKey) {
    return Response.json({ code: 2001, msg: "千问服务尚未配置完整", data: null }, { status: 503 });
  }
  if (request.headers.get("x-ai-access-key") !== config.accessKey) {
    return Response.json({ code: 2002, msg: "AI访问码无效", data: null }, { status: 401 });
  }

  let input: CareRequest;
  try {
    input = await request.json() as CareRequest;
  } catch {
    return Response.json({ code: 2003, msg: "请求必须是JSON", data: null }, { status: 400 });
  }
  const task = input.task && input.task in taskLabels ? input.task : "risk_summary";
  const context = input.context?.trim() || "";
  if (context.length < 10 || context.length > 12000) {
    return Response.json({ code: 2004, msg: "健康数据与护理上下文长度需为10至12000字符", data: null }, { status: 422 });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  try {
    const endpoint = `${config.baseUrl.replace(/\/$/, "")}/chat/completions`;
    const upstream = await fetch(endpoint, {
      method: "POST",
      headers: { "authorization": `Bearer ${config.apiKey}`, "content-type": "application/json" },
      body: JSON.stringify({
        model: config.model,
        temperature: 0.2,
        messages: [
          { role: "system", content: "你是养老机构护理员的AI信息整理助手。只能依据用户提供的数据作答，不得补造事实。输出必须包含：观察到的事实、需要人工核实的事项、按高/中/低标注的护理优先级、建议行动、数据局限。不得进行疾病诊断、用药调整或替代紧急处置；证据不足时明确说明不确定。" },
          { role: "user", content: `任务：${taskLabels[task]}\n对象：${input.residentId?.trim() || "未指定"}\n以下为健康数据和护理上下文：\n${context}` },
        ],
      }),
      signal: controller.signal,
    });
    const payload = await upstream.json() as { id?: string; choices?: Array<{ message?: { content?: string } }>; error?: { message?: string } };
    if (!upstream.ok) {
      return Response.json({ code: 2500, msg: payload.error?.message || "千问上游调用失败", data: null }, { status: 502 });
    }
    const content = payload.choices?.[0]?.message?.content;
    if (!content) return Response.json({ code: 2501, msg: "千问未返回可用文本", data: null }, { status: 502 });
    return Response.json({ code: 0, msg: "success", data: { content, model: config.model, requestId: payload.id || null } });
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "AbortError";
    return Response.json({ code: timedOut ? 2502 : 2500, msg: timedOut ? "千问调用超时" : "千问调用异常", data: null }, { status: 502 });
  } finally {
    clearTimeout(timer);
  }
}
