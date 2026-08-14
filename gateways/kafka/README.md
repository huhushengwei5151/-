# Kafka 数据网关

该进程运行在可访问数据方 Kafka 的工程环境中，将一个或多个 Topic 的 JSON 消息转发到平台兼容入口。`topic:partition:offset` 作为幂等消息号；临时错误按指数退避重试，格式错误、未知设备等永久错误进入平台隔离区并可选写入 DLQ，随后提交 offset，避免毒消息长期阻塞分区。

```bash
export KAFKA_BROKERS='broker1:9093,broker2:9093'
export KAFKA_TOPICS='device-status,device-vital,device-activity,device-bed,device-events'
export KAFKA_GROUP_ID='anlan-care-events-v1'
export KAFKA_SSL='true'
export KAFKA_USERNAME='...'
export KAFKA_PASSWORD='...'
export INTEGRATION_PUSH_URL='https://anlan-care-platform.tcbfdtzhxrsfg.chatgpt.site/api/v1/integration/events'
export INTEGRATION_PUSH_KEY='...'
export KAFKA_DLQ_TOPIC='anlan-care-events-dlq'
export HTTP_MAX_ATTEMPTS='4'
node gateways/kafka/consumer.mjs
```

消费者同时接受两种消息结构：数据推送PDF中的扁平JSON，以及包含 `deviceName/deviceId`、`eventType`、`eventTime`、`payload` 的统一事件信封。平台会保存 Kafka Topic、Partition、Offset、原始报文、解析结果和失败原因。

数据方还需确认：`bootstrap.servers`、Topic、SASL机制/证书、消息编码、每类黄金样例、峰值速率、保留期、补传顺序和测试消费组权限。
