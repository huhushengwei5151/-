# 雷达 HTTP 接入协议 v1.0

## 1. 正式端点

- 方法：`POST`
- 路径：`/api/v1/telemetry`
- Content-Type：`application/json`
- 成功：HTTP 200，响应体 `code=0`
- 建议连接与响应超时：3秒
- 单请求上限：512KB

旧路径 `/api/telemetry` 已停用并返回 HTTP 410。

## 2. 身份验证

设备登记后获得独立 `deviceSecret`，只展示一次。

请求头：

```text
X-Request-Timestamp: 1785684431000
X-Signature: <hex encoded HMAC-SHA256>
```

签名原文为请求时间戳、英文句点和未经修改的原始JSON请求体：

```text
X-Request-Timestamp + "." + rawBody
```

以 `deviceSecret` 为HMAC密钥，结果使用小写十六进制。请求时间与服务器时间相差不得超过5分钟。事件补传仍使用当前请求时间签名，历史时间写入 `eventTime`。

## 3. 统一报文

```json
{
  "version": "1.0",
  "messageId": "msg-000001",
  "deviceName": "CAA231200185",
  "eventType": "vital",
  "eventTime": 1785684431000,
  "mode": "live",
  "payload": {
    "heartRate": 66,
    "breathRate": 17
  }
}
```

- `messageId`：设备内唯一，最大128字符。
- `deviceName`：必须先在平台登记。
- `eventTime`：UTC毫秒时间戳。
- `mode`：`live`或`backfill`，断网补传使用`backfill`。
- 幂等规则：同设备同`messageId`，或同设备、事件类型与事件时间相同，均视为重复包。

## 4. 七类事件

| eventType | payload |
|---|---|
| `status` | `{ "status": 1, "reason": "online" }`，1在线、2离线 |
| `vital` | `{ "heartRate": 66, "breathRate": 17 }` |
| `fall` | `{ "fall": 1 }`，0未跌倒、1跌倒 |
| `activity` | `{ "pointCloudNum": 6537 }` |
| `outbed` | `{ "outbed": 1 }`，允许0至4 |
| `movement` | `{ "sleepMovement": 1 }`，0无变化、1有体动 |
| `sleep` | `{ "targetDate": "2026-07-02", "overview": {}, "detail": [], "bodyMotions": [], "ambulations": [] }` |

睡眠结构已经预留和接收，但在获得数据中心真实算法数据前，验收状态保持“待真实数据验证”。

## 5. 顺序和补传

- 正常实时数据记录为`normal`。
- 比同设备同类型最新事件更早的数据记录为`out_of_order`，仍接收。
- 请求与事件相差超过5分钟的实时数据记录为`late`，仍接收。
- `mode=backfill`记录为`backfill`，仍参与幂等检查。
- 重复包返回HTTP 200和`duplicate=true`，不重复生成告警。

## 6. 响应和重试

| HTTP | code | 说明 | 是否重试 |
|---|---:|---|---|
| 200 | 0 | 成功或重复包 | 否 |
| 400/422 | 1002 | 报文或字段错误 | 修正后再发 |
| 403 | 1003 | 未登记设备，报文已隔离 | 完成登记后再发 |
| 401 | 1004 | 签名错误 | 更新密钥后再发 |
| 401 | 1005 | 请求时间过期 | 校时并重新签名 |
| 413 | 1008 | 请求超过512KB | 拆分或缩减 |
| 410 | 1009 | 旧接口已停用 | 切换v1地址 |
| 500 | 1500 | 临时服务异常 | 1、2、4、8秒退避，最多4次 |

非零响应都会给出`retryable`或明确修正方向。平台为每次响应生成`requestId`，用于联调定位。

## 7. 隔离与追踪

未知设备、无效JSON、字段错误、签名失败和请求过期报文进入隔离区，保留原始报文、失败原因、声称的设备号、消息ID和事件时间。管理员修复登记或报文后，使用新的请求时间和签名重新发送。

## 8. 第一阶段验收

- 七类真实样例均通过。
- 重复包不重复入库和告警。
- 乱序和补传数据不丢失并正确标记。
- 异常报文不影响后续正常请求。
- 设备可正确绑定长者档案。
- 连续24小时真实设备测试成功率不低于99.9%。
- 所有失败报文可在隔离区追踪并重新发送。
