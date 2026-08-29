# 数据推送接入说明

## 当前数据边界

- 当前脱敏 SQL 的主体范围确实是 10 位长者、10 台 CAA 设备，不应将时间序列记录误写成更多人员。
- 数据总量为 342,793 条，覆盖生命体征 68,302、血压 110,297、在离床 74,781、体动 31,485、睡眠分段 1,098、睡醒 133、业务事件 53 条。
- 10 人是离线验证基线，不是系统上限。新长者经 Web 建档、新设备经小程序激活并绑定后，实时数据可继续增加。

## 数据方 HTTP 兼容入口

- 当前可达地址：`POST https://anlan-care-platform.tcbfdtzhxrsfg.chatgpt.site/api/v1/integration/events`
- 端口：HTTPS 443
- 请求头：`Content-Type: application/json`、`X-Integration-Key: <独立推送密钥>`；推荐额外传 `X-Message-Id`。
- 支持数据推送 PDF 中的状态、心率呼吸、跌倒、活动量、离回床、体动、睡眠七类扁平 JSON。
- 成功响应兼容 `{ "code": 0, "msg": "", "data": {...} }`。
- 原始报文写入 `adapter_messages`，标准化后写入 `standard_events` 与 `telemetry_v1`；未知设备和坏报文进入 `ingest_quarantine`。
- 通过消息号或报文摘要幂等，支持迟到/乱序标记，异常体征和跌倒可生成护理告警。

正式的 `/api/v1/telemetry` HMAC 信封接口继续保留。兼容入口用于当前数据中心扁平协议，两者在内部汇合为标准事件。

数据方提出的 `https://racobit.pianobuddy.site/api/v1/integration/events` 是外部转发域名，不由本仓库控制。仓库文档不固化某次连通性测试结论：正式联调时应分别验证 DNS/TLS、无鉴权响应、带正确密钥的合法 POST、重复 POST 和错误报文，并由域名持有方确认它最终转发到本平台入口。若数据方直接向安澜平台推送，应使用上方当前平台地址和 HTTPS 443。

## Kafka 网关

Kafka 不直接暴露给浏览器或 Cloudflare Worker。独立网关消费 Kafka 后，通过上述 HTTPS 入口转发；提交 offset 前必须收到 `code=0`。部署样例见 `gateways/kafka/consumer.mjs`。

数据方仍需给出 broker、Topic、鉴权/TLS、消息格式、峰值流量、保留期、补传与乱序行为、消费组权限以及七类真实样例，才能完成真机连续运行验收。
