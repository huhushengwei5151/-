# 第三阶段：设备控制闭环

## 状态机

```text
queued -> sent -> acked
             \-> queued（ACK超时且未达到最大次数）
             \-> timed_out（达到最大次数）
             \-> failed（设备明确拒绝）
```

所有命令必须先通过设备能力清单校验。每次下发单独记录尝试次数、适配器、发送时间、ACK时间和失败原因。

## 接口

| 接口 | 调用方 | 鉴权 | 用途 |
| --- | --- | --- | --- |
| `PUT /api/v2/devices/capabilities` | 管理Web | `X-Admin-Key` | 保存固件、协议版本和命令能力 |
| `POST /api/v2/commands` | 管理Web | `X-Admin-Key` | 创建命令并入队 |
| `POST /api/v2/commands/dispatch` | 协议网关 | `X-Adapter-Key` | 按设备领取最早待发命令 |
| `POST /api/v2/commands/ack` | 协议网关 | `X-Adapter-Key` | 上报成功或设备拒绝 |
| `POST /api/v2/commands/sweep` | 管理任务 | `X-Admin-Key` | 扫描ACK超时并重试或终止 |
| `GET /api/v2/commands` | Web | 公开只读 | 查看脱敏设备号和队列统计 |

## ACK要求

- ACK必须携带平台生成的`commandId`。
- `acked`表示设备已执行；重复ACK幂等返回。
- `failed`必须尽可能携带设备错误原因。
- 默认ACK超时30秒，允许5–300秒；默认最多3次，允许1–5次。
- 超时扫描可由定时任务每分钟调用；当前也可在Web设备控制页人工触发。

## 最小验收

1. 为测试设备登记`sync_time`能力。
2. 创建`sync_time`命令，确认状态为`queued`。
3. 网关领取一次，确认状态为`sent`且尝试次数为1。
4. 返回ACK，确认状态为`acked`，再次ACK不产生重复记录。
5. 创建第二条命令但不ACK，超过超时后扫描，确认重新排队。
6. 重复至最大次数，确认最终`timed_out`且原因为`ACK_TIMEOUT`。
7. 下发能力清单之外的命令，确认HTTP 409拒绝入队。
