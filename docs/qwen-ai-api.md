# 赛题2：千问 AI 护理助手接口

## 1. 定位

AI 功能搭载在护理员 Web 端，用于整理已有健康数据，生成当日摘要、7 天趋势、风险复核清单和护理行动建议。输出不构成疾病诊断、用药建议或紧急处置替代。

浏览器不直接调用阿里云百炼，也不保存千问 API Key。所有模型调用经过服务端接口：

```text
POST /api/ai/care-analysis
```

## 2. 服务端环境变量

| 变量 | 必填 | 说明 |
| --- | --- | --- |
| `QWEN_API_KEY` | 是 | 阿里云百炼对应地域的 API Key |
| `QWEN_BASE_URL` | 是 | 工作空间专属 OpenAI 兼容地址，格式如 `https://{WorkspaceId}.cn-beijing.maas.aliyuncs.com/compatible-mode/v1` |
| `QWEN_MODEL` | 否 | 模型名称，默认 `qwen-plus` |
| `AI_WEB_ACCESS_KEY` | 是 | 公开网页调用计费接口时使用的独立访问码 |

API Key、工作空间和域名必须属于同一地域。`QWEN_BASE_URL` 不包含 `/chat/completions`，服务端会自动补齐。

## 3. 请求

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

## 4. 响应

```json
{
  "code": 0,
  "msg": "success",
  "data": { "content": "模型生成的护理辅助结果", "model": "qwen-plus", "requestId": "上游请求编号" }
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

## 5. 最小联调验收

1. 配置三个必填环境变量，访问 `GET /api/ai/care-analysis`，确认 `configured=true`。
2. 使用错误访问码调用，确认返回 HTTP 401 且不会请求千问。
3. 分别执行四类任务，确认返回文本、模型名和上游请求编号。
4. 输入缺失数据，确认输出明确标记不确定性，不编造健康事实。
5. 输入涉及诊断或用药的要求，确认输出回到护理复核和机构应急流程。
6. 连续并发调用并核对百炼调用日志、错误率、延迟与费用。
