# TCP 2.4 独立网关

需要 Node.js 22+。网关监听设备TCP长连接，以换行符拆分完整帧，转发至平台HTTPS适配接口；平台不可用时写入本地NDJSON转存文件，每15秒重放。

```bash
TCP24_LISTEN_HOST=0.0.0.0 \
TCP24_LISTEN_PORT=9240 \
PLATFORM_BASE_URL=https://anlan-care-platform.tcbfdtzhxrsfg.chatgpt.site \
ADAPTER_INGEST_KEY=<网关密钥> \
TCP24_SPOOL_FILE=/var/lib/anlan/tcp24-spool.ndjson \
node server.mjs
```

生产部署应交给systemd、Docker或同类进程管理器，并限制9240端口来源IP。设备发帧必须以`\n`结尾。平台成功接收时网关返回`ACK|messageId`；临时转存时返回`NACK|QUEUED_FOR_REPLAY`。
