# Kafka 数据网关

该进程运行在可访问数据方 Kafka 的工程环境中，将每条 JSON 消息转发到平台兼容入口。只有平台返回 `HTTP 2xx + code=0` 才提交 offset；`topic:partition:offset` 同时作为幂等消息号。

```bash
export KAFKA_BROKERS='broker1:9093,broker2:9093'
export KAFKA_TOPIC='radar-events'
export KAFKA_GROUP_ID='anlan-care-events-v1'
export KAFKA_SSL='true'
export KAFKA_USERNAME='...'
export KAFKA_PASSWORD='...'
export INTEGRATION_PUSH_URL='https://anlan-care-platform.tcbfdtzhxrsfg.chatgpt.site/api/v1/integration/events'
export INTEGRATION_PUSH_KEY='...'
node gateways/kafka/consumer.mjs
```

数据方还需确认：`bootstrap.servers`、Topic、SASL机制/证书、消息编码、每类黄金样例、峰值速率、保留期、补传顺序和测试消费组权限。
