# 开发与部署

## 本地环境

```bash
npm ci
cp .env.example .env.local
npm run dev
```

页面入口：护理端 `/`，系统工程端 `/engineering`。请使用随机生成的本地测试密钥，不要把真实 Secret 写入 `.env.example`、源码、截图或提交记录。

## 上线前校验

```bash
npm run verify
git status --short
git diff --check
```

部署环境至少需要 D1 binding `DB`。启用相应功能时再配置：

- AI：`AI_API_KEY`、`AI_BASE_URL`、`AI_MODEL`、`AI_API_PROTOCOL`、`AI_WEB_ACCESS_KEY`
- 雷达：`DEVICE_MASTER_SECRET`、`DEVICE_ADMIN_KEY`
- 数据中心推送：`INTEGRATION_PUSH_KEY`
- 协议适配/命令：`ADAPTER_INGEST_KEY`

建议为四类权限使用不同的高强度随机值，并建立轮换记录。`AI_KEY_EXPIRES_AT` 仅用于测试界面提示，不能替代平台侧密钥轮换。

## Cloudflare/Sites

`.openai/hosting.json` 声明 Sites 项目与 D1 binding。项目公开可见设置只影响网页访问，不应放开写接口鉴权。部署 Secret 必须通过平台配置，不应进入 Git。

迁移生产数据库前先审查 `drizzle/` 中的 SQL，并在备份或测试环境验证。当前运行时代码会确保必要表存在；长期维护应以版本化迁移作为数据库变更来源。

## Kafka 网关

Kafka consumer 是独立 Node.js 进程：

```bash
set -a
source .env.local
set +a
node gateways/kafka/consumer.mjs
```

必须由数据方提供 broker、Topic、SASL/TLS、消费组权限、消息格式、峰值流量和死信策略。网关只有在平台返回 `code=0` 后才应提交 offset。不要把 Kafka 暴露到浏览器。

## TCP 网关

TCP 2.4 同样作为独立长运行服务部署。端口、设备白名单、协议帧、CRC、心跳与连接数必须在真机联调前确认，详见 `gateways/tcp24/README.md`。

## 回滚与观测

- 保留上一版本构建和数据库迁移记录；数据库回滚必须使用经过验证的显式脚本。
- 监控 HTTP/业务码成功率、P95 延迟、隔离数量、重复率、迟到率、AI 上游错误和命令 ACK 超时。
- 接收目标为连续运行 24 小时以上、接收成功率不低于 99.9%，所有失败报文可追踪和重放。
