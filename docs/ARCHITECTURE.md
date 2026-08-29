# 系统架构

## 设计目标

平台以“长者健康信息”为护理端主视角，以“链路、设备和协议”为工程端主视角。两端复用同一数据模型、告警规则和设备绑定关系，但导航与操作权限分开。

## 端到端数据流

```mermaid
sequenceDiagram
  participant D as 真实设备/数据网关
  participant A as 协议适配层
  participant Q as 隔离区
  participant E as 标准事件层
  participant DB as D1
  participant C as 护理端
  participant AI as RAG + 模型服务

  D->>A: HTTP / Kafka / TCP / Cat.1 / MQTT / Protobuf
  A->>A: 鉴权、解析、校验、幂等、顺序判断
  alt 未登记设备或非法报文
    A->>Q: 原始报文 + 失败原因
  else 合法报文
    A->>E: 内部标准事件
    E->>DB: 原始报文、标准事件、体征、告警
    DB->>C: 长者档案、趋势、事件、护理任务
    C->>AI: 脱敏上下文 + 护理问题
    AI-->>C: 结构化建议 + 引用 + 安全边界
  end
```

## 模块边界

| 模块 | 目录 | 责任 |
| --- | --- | --- |
| 护理/工程界面 | `app/` | 页面、交互、PDF 报告与服务端路由 |
| 数据模型 | `db/`、`drizzle/` | 长者、设备、报文、标准事件、隔离、告警与命令 |
| 协议核心 | `lib/protocol-adapters.ts` | 多协议解析为统一事件 |
| 接入服务 | `app/api/v1`、`app/api/v2` | HTTP 接收、隔离、适配与命令接口 |
| 独立网关 | `gateways/` | Kafka 消费、TCP 监听及 HTTPS 转发 |
| AI/RAG | `app/api/ai`、`lib/rag.ts` | 知识检索、提示模板、安全校验与模型调用 |
| 可复现数据 | `scripts/` | 从脱敏源生成统计画像和知识库 |

## 内部标准事件

所有接入协议最终统一为以下语义：

```json
{
  "eventId": "平台事件ID",
  "sourceMessageId": "源消息ID",
  "adapter": "radar_http_flat | kafka_flat | tcp24 | cat1 | mqtt | protobuf4g",
  "deviceId": "设备编号",
  "eventType": "status | vital | fall | activity | outbed | movement | sleep",
  "eventTime": 1785680000000,
  "protocolVersion": "协议版本",
  "payload": {},
  "orderStatus": "normal | late | out_of_order"
}
```

## 写入保护与故障隔离

- 公开网页不等于公开写接口。AI、设备管理、数据推送和适配接口分别使用独立密钥。
- 未登记设备和结构错误报文进入 `ingest_quarantine`，不写入正式健康档案。
- `adapter_messages` 保存原始内容与处理状态，`standard_events` 保存统一结果。
- `source_message_id`、设备/类型/时间唯一约束用于拦截重复包。
- 告警引用设备和原始事件，便于追踪、复核与重放。

## 设备控制闭环

控制链路由 `device_commands` 和 `command_attempts` 记录排队、下发、ACK、超时、重试和失败原因。设备能力由 `device_profiles` 维护，工程端不得向不支持对应能力的设备下发命令。

## 已知工程边界

- `Dashboard.tsx` 仍承载较多视图，后续可按护理工作台、AI、接入、控制拆成独立组件；当前仅抽离稳定的数据访问模块，避免在准备上传时引入大规模 UI 回归。
- Worker 使用 D1 运行时初始化表结构，同时保留 Drizzle 迁移；生产变更应以迁移为准，并逐步减少请求期建表逻辑。
- Kafka/TCP 网关是独立长运行进程，不应运行在浏览器或短生命周期 Worker 内。
