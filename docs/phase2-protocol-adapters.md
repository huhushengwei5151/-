# 第二阶段：协议适配层

## 目标

TCP 2.4、NB-IoT/Cat.1、MQTT物模型和4G Protobuf只负责把厂商报文转换为内部标准事件。护理档案、告警、趋势和AI层不直接依赖厂商字段。

## 安全与通用规则

- 四个入口均要求 `X-Adapter-Key: <ADAPTER_INGEST_KEY>`。
- 单报文最大 512 KB。
- 原始报文、适配器、解析结果、隔离状态和失败原因持久化保存。
- 同一适配器与 `sourceMessageId` 构成幂等键。
- 未登记设备返回 HTTP 403 并隔离；解析或校验失败返回 HTTP 422 并可重放。

## 接口

| 协议 | 地址 | 当前固化的内部网关契约 |
| --- | --- | --- |
| TCP 2.4 | `POST /api/v2/adapters/tcp24` | `$2.4|device|message|type|eventTime|k=v,k=v*checksum` |
| NB-IoT/Cat.1 | `POST /api/v2/adapters/cat1` | JSON中携带`frameBase64`，帧含AA55、版本、类型、设备号、uint64时间、JSON payload和CRC16 |
| MQTT物模型 | `POST /api/v2/adapters/mqtt` | Topic `/sys/{device}/thing/event/{type}/post`，消息含`id/time/params` |
| 4G Protobuf | `POST /api/v2/adapters/protobuf4g` | 字段1设备、2消息、3事件类型、4事件时间、5 payload_json、6协议版本 |

TCP由`gateways/tcp24/server.mjs`独立进程负责长连接、换行分帧、帧大小限制、平台转发、失败落盘和15秒重放；Cloudflare Web运行时本身不直接监听原始TCP端口。

## 内部标准事件

```json
{
  "eventId": "uuid",
  "sourceMessageId": "vendor-id",
  "adapter": "tcp24",
  "protocolVersion": "2.4",
  "deviceId": "device-sn",
  "eventType": "vital",
  "eventTime": 1785684431000,
  "payload": { "heartRate": 66, "breathRate": 17 }
}
```

事件类型沿用七类：`status`、`vital`、`fall`、`activity`、`outbed`、`movement`、`sleep`。

## 真机联调前必须替换或确认

当前二进制帧和Protobuf字段是平台内部网关契约，不声称等同于厂商私有协议。设备方需要提供TCP 2.4完整帧定义、Cat.1字段和CRC规则、MQTT Topic/QoS/物模型、正式`.proto`文件以及每种协议的正常/重复/补传/异常黄金样例。
