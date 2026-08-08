# 赛题2：千问 AI 护理助手接口

## 1. 定位与边界

AI 功能搭载在护理工作端，用于整理已有健康数据，生成当日摘要、7 天趋势、风险复核清单和护理行动建议。输出不构成疾病诊断、用药建议或紧急处置替代。

浏览器不直接调用阿里云百炼，也不保存千问 API Key。公开页面统一经过受访问码保护的服务端接口：

```text
GET  /api/ai/care-analysis  # 配置状态与知识库统计
POST /api/ai/care-analysis  # 检索知识并生成护理辅助结果
```

## 2. 服务端环境变量

| 变量 | 必填 | 说明 |
| --- | --- | --- |
| `QWEN_API_KEY` | 是 | 可用于自建应用后端的百炼按量付费/工作空间 API Key |
| `QWEN_BASE_URL` | 是 | Anthropic 兼容地址，例如 `https://{WorkspaceId}.cn-beijing.maas.aliyuncs.com/apps/anthropic` |
| `QWEN_API_PROTOCOL` | 否 | 推荐 `anthropic`；不填时根据 Base URL 自动判断，也兼容 `openai` |
| `QWEN_MODEL` | 否 | 模型名称，默认 `qwen3.7-plus` |
| `AI_WEB_ACCESS_KEY` | 是 | 公开网页调用计费接口时使用的独立访问码 |

Anthropic 模式会调用 `${QWEN_BASE_URL}/v1/messages`，使用 `x-api-key` 和 `anthropic-version` 请求头。OpenAI 模式会调用 `${QWEN_BASE_URL}/chat/completions`。

Token Plan/Coding Plan 的工具专用 Key 不应配置到本项目。阿里云官方说明该类套餐用于支持的编程工具和 OpenClaw，不支持自建应用后端或工作流平台。项目启用真实 AI 前，应另行申请合规的应用端百炼 API Key，并在服务端秘密变量中配置，不能写进前端或 Git。

## 3. RAG 数据流

```text
长者实时数据 + 护理任务
  → 中文关键词与二元词检索
  → 最多 8 个知识片段（每个来源最多 2 个）
  → 千问生成结构化护理建议
  → 返回答案、模型、协议、请求编号和引用来源
```

系统提示强制区分“住户已发生事实”和“知识库一般规则”，并要求护理行动包含执行时间、动作、观察项和升级条件。当前知识库统计可通过 `GET /api/ai/care-analysis` 的 `data.rag` 查看。

## 4. 请求

请求头：

```text
Content-Type: application/json
X-AI-Access-Key: <AI_WEB_ACCESS_KEY>
```

请求体：

```json
{
  "task": "risk_summary",
  "residentId": "长者03",
  "context": "数据周期、生命体征、活动状态、数据质量和护理记录"
}
```

`task` 允许值：`daily_report`、`weekly_report`、`risk_summary`、`care_plan`。`context` 长度为 10–12000 字符。

## 5. 响应

```json
{
  "code": 0,
  "msg": "success",
  "data": {
    "content": "模型生成的护理辅助结果",
    "model": "qwen3.7-plus",
    "protocol": "anthropic",
    "requestId": "上游请求编号",
    "sources": [
      { "ref": "来源1", "source": "老年护理实践指南.pdf", "locator": "第12页", "title": "老年护理实践指南" }
    ]
  }
}
```

| HTTP | 业务码 | 含义 |
| --- | --- | --- |
| 503 | 2001 | 千问配置不完整 |
| 401 | 2002 | AI 访问码无效 |
| 400 | 2003 | 请求不是 JSON |
| 422 | 2004 | 上下文长度不合法 |
| 502 | 2500/2501 | 上游失败或无可用文本 |
| 502 | 2502 | 30 秒调用超时 |

## 6. 最小联调验收

1. 配置三个必填环境变量，访问 `GET /api/ai/care-analysis`，确认 `configured=true`、协议正确且知识库统计非零。
2. 使用错误访问码调用，确认返回 HTTP 401 且不会请求千问。
3. 分别执行四类任务，确认返回文本、模型名、上游请求编号和引用来源。
4. 输入缺失数据，确认输出明确标记不确定性，不编造健康事实。
5. 输入涉及诊断或用药的要求，确认输出回到护理复核和机构应急流程。
6. 对同一住户分别注入跌倒、睡眠、心率/呼吸异常，确认命中相应知识片段。
7. 连续并发调用并核对百炼调用日志、错误率、延迟与费用。
