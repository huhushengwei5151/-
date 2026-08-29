# API 总览

本文用于快速定位接口；字段、错误码与真实样例以各专项协议文档为准。

## 公开读取与护理业务

| 方法 | 路径 | 用途 |
| --- | --- | --- |
| `GET` | `/api/v1/care/dashboard` | 护理工作台聚合数据 |
| `GET/POST` | `/api/residents` | 查询或建立长者档案，写入需管理员密钥 |
| `GET/POST` | `/api/devices` | 查询或登记/绑定设备，写入需管理员密钥 |
| `GET` | `/api/telemetry` | 查询近期体征数据 |

## AI 与 RAG

| 方法 | 路径 | 用途 | 保护方式 |
| --- | --- | --- | --- |
| `GET/POST` | `/api/ai/care-analysis` | 配置状态、护理问答与报告生成 | 服务端会话/`AI_WEB_ACCESS_KEY` |
| `GET` | `/api/ai/validation` | RAG 和固定基准评测 | 只读验证 |

模型密钥仅由服务端读取，浏览器不得直连模型供应商。详细契约见 [qwen-ai-api.md](qwen-ai-api.md) 和 [ai-provider-validation.md](ai-provider-validation.md)。

## 第一阶段：雷达 HTTP

| 方法 | 路径 | 用途 | 保护方式 |
| --- | --- | --- | --- |
| `POST` | `/api/v1/telemetry` | HMAC 标准信封，七类事件统一入口 | `DEVICE_MASTER_SECRET` 派生设备签名 |
| `GET/POST` | `/api/v1/integration/events` | 数据中心扁平 JSON 兼容入口 | `X-Integration-Key` |
| `POST` | `/api/v1/integration/events/device/{status,vital,activity,bed}` | 兼容分类地址 | `X-Integration-Key` |
| `GET/POST` | `/api/v1/quarantine` | 隔离报文查看与重放 | `X-Admin-Key` |

扁平入口最小请求：

```http
POST /api/v1/integration/events HTTP/1.1
Content-Type: application/json
X-Integration-Key: ${INTEGRATION_PUSH_KEY}
X-Message-Id: source-unique-id

{"deviceName":"CAA241100587","time":1785680000000,"heartRate":68,"breathRate":16}
```

成功或已处理的重复包均返回 HTTP 200、业务码 `0`；调用方应以业务码确认提交 offset。详细说明见 [data-push-integration.md](data-push-integration.md) 和 [radar-http-v1.md](radar-http-v1.md)。

## 第二阶段：协议适配

| 方法 | 路径 | 数据源 |
| --- | --- | --- |
| `POST` | `/api/v2/adapters/tcp24` | TCP 2.4 网关转发 |
| `POST` | `/api/v2/adapters/cat1` | NB-IoT/Cat.1 二进制解析 |
| `POST` | `/api/v2/adapters/mqtt` | MQTT 物模型桥接 |
| `POST` | `/api/v2/adapters/protobuf4g` | 4G Protobuf 解析 |
| `GET` | `/api/v2/adapters` | 适配层状态 |

适配写入统一使用 `X-Adapter-Key`。真机联调前必须确认字节序、CRC、字段比例、Protobuf schema 和 MQTT Topic/QoS。

## 第三阶段：设备控制

| 方法 | 路径 | 用途 |
| --- | --- | --- |
| `GET/POST` | `/api/v2/commands` | 查询与创建命令 |
| `POST` | `/api/v2/commands/dispatch` | 适配器领取待下发命令 |
| `POST` | `/api/v2/commands/ack` | 设备 ACK 回写 |
| `POST` | `/api/v2/commands/sweep` | 扫描超时并重试/失败 |
| `GET/PUT` | `/api/v2/devices/capabilities` | 固件、协议版本和能力清单 |

命令创建、超时扫描和设备能力维护使用管理员密钥；适配器领取与 ACK 使用适配密钥。状态机与验收见 [phase3-device-control.md](phase3-device-control.md)。

## 通用约定

- 时间统一为毫秒级 Unix 时间戳，历史文档另有说明时以协议版本为准。
- 响应使用 `{ "code": number, "msg": string, "data": object | null }`。
- 任何写接口的密钥都只能放在 Secret 管理或独立网关环境变量中。
- 生产请求应携带源消息 ID；没有源 ID 时兼容入口使用报文摘要生成幂等键。
