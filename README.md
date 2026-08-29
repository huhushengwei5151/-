# 安澜智慧看护平台

面向养老机构的健康数据接入与 AI 护理辅助平台。项目将护理业务端与系统工程端分离：护理员围绕长者健康档案、事件、趋势和护理建议工作；工程人员负责设备接入、协议适配、隔离回放和命令闭环。

[在线演示](https://anlan-care-platform.tcbfdtzhxrsfg.chatgpt.site/) · [API 概览](docs/API.md) · [系统架构](docs/ARCHITECTURE.md) · [数据说明](docs/DATA.md)

![安澜智慧看护平台预览](public/og.png)

> 当前仓库使用 10 位脱敏长者、10 台雷达设备的 7 天基线进行功能验证。342,793 条表示数据库总记录数，不代表 342,793 位长者。原始 SQL、真实密钥和个人身份信息均不应提交到 Git。

## 核心能力

- 护理工作台：长者档案、生命体征、在离床、体动、睡眠、健康事件和待办优先级。
- AI 护理助手：全体/个人问答、个人报告、当班计划、机构护理资源报告、PDF 导出。
- RAG 增强：护理规范、评估量表、岗位操作文档与长者上下文联合检索；输出保留来源和人工复核边界。
- 数据接入：统一 HTTP、HMAC 雷达信封、Kafka 转发、TCP 2.4、Cat.1、MQTT 物模型与 4G Protobuf 适配入口。
- 数据治理：幂等、重复拦截、乱序/迟到标记、未登记设备隔离、原始报文留存、失败追踪与重放。
- 设备闭环：能力清单、命令队列、下发、ACK、超时、重试和失败原因。

## 技术架构

- Web：Next.js 16、React 19、TypeScript、vinext/Vite
- 运行环境：Cloudflare Workers + D1
- 数据访问：Drizzle ORM / D1 SQL
- 网关：Node.js、KafkaJS、TCP Socket
- AI：兼容 Anthropic Messages 或 OpenAI Chat Completions 的服务端调用
- 数据处理：Python 标准库生成脱敏统计基线与 RAG 语料

```mermaid
flowchart LR
  Radar[雷达/网关] --> HTTP[HTTP / Kafka / TCP 适配层]
  HTTP --> Event[内部标准事件]
  Event --> D1[(D1 数据库)]
  D1 --> Care[护理工作端]
  D1 --> RAG[RAG 检索与安全规则]
  RAG --> LLM[兼容模型服务]
  LLM --> Care
  Engineer[系统工程端] --> HTTP
  Engineer --> Command[命令队列 / ACK]
  Command --> Radar
```

详细边界见 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)。

## 快速开始

要求 Node.js `>=22.13.0`。

```bash
git clone <your-github-repository-url>
cd anlan-care-platform
npm ci
cp .env.example .env.local
npm run dev
```

本地打开 `http://localhost:3000`；系统工程端为 `http://localhost:3000/engineering`。

不配置 AI 或设备密钥时仍可浏览脱敏基线界面，但对应的计费调用和写接口会保持不可用。请只在本地环境或部署平台的 Secret 管理中填写真实值。

## 常用命令

| 命令 | 作用 |
| --- | --- |
| `npm run dev` | 启动本地开发服务 |
| `npm run build` | 生成生产构建 |
| `npm run lint` | 运行 ESLint |
| `npm test` | 构建并执行产品契约测试 |
| `npm run verify` | 依次执行 lint、构建和测试 |
| `npm run db:generate` | 根据 Drizzle schema 生成迁移 |
| `npm run data:baseline -- /path/to/data_sanitized.sql` | 从脱敏 SQL 重建统计画像 |

## 环境变量

复制 [.env.example](.env.example) 后按需配置。主要变量分为四组：

- AI：`AI_API_KEY`、`AI_BASE_URL`、`AI_MODEL`、`AI_API_PROTOCOL`、`AI_WEB_ACCESS_KEY`
- 设备：`DEVICE_ADMIN_KEY`、`DEVICE_MASTER_SECRET`
- 数据推送：`INTEGRATION_PUSH_KEY`、`ADAPTER_INGEST_KEY`
- Kafka：`KAFKA_BROKERS`、`KAFKA_TOPICS`、鉴权/TLS 与死信队列参数

服务端同时兼容旧的 `QWEN_*` 变量，新增部署建议统一使用 `AI_*`。完整配置与部署流程见 [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)。

## 目录结构

```text
app/                 页面、样式和 HTTP API
db/                  D1 schema 与运行时初始化
drizzle/             数据库迁移
lib/                 协议适配、RAG、AI 评测和健康画像工具
gateways/            Kafka 与 TCP 独立网关
scripts/             可复现的数据与知识库构建脚本
tests/               构建级产品契约测试
docs/                架构、数据、接口、联调和阶段文档
public/               静态资源
worker/               Cloudflare Worker 入口
```

## 文档导航

- [架构与模块边界](docs/ARCHITECTURE.md)
- [数据集、派生文件与隐私边界](docs/DATA.md)
- [API 与鉴权总览](docs/API.md)
- [本地开发和部署](docs/DEPLOYMENT.md)
- [数据推送接入](docs/data-push-integration.md)
- [雷达 HTTP v1 协议](docs/radar-http-v1.md)
- [AI/RAG 与评测](docs/ai-provider-validation.md)
- [贡献指南](CONTRIBUTING.md)
- [安全策略](SECURITY.md)
- [GitHub 上传检查清单](docs/GITHUB_CHECKLIST.md)

## 当前验证边界

- 已提交的是脱敏汇总画像与演示基线，不是原始健康数据。
- Kafka、TCP、Cat.1、MQTT、Protobuf 已具备适配骨架，真机验收仍依赖设备方的 broker、Topic、认证、真实报文和联调窗口。
- AI 已具备 RAG、固定输出契约、安全校验与本地兜底；生产可用性需使用合法应用密钥按基准集持续评测。
- AI 输出只用于护理信息整理和复核，不提供疾病诊断、用药调整或紧急处置替代。

## 许可证

当前仓库未声明开源许可证。公开上传前请由项目所有者确认是否采用开源许可证；未明确授权前，默认保留全部权利。
