"use client";

import { useEffect, useMemo, useState } from "react";

type View = "overview" | "devices" | "alerts" | "ingest" | "replay";
type Device = {
  id: string;
  person: string;
  room: string;
  heart: number;
  breath: number;
  bed: "在床" | "离床";
  status: "在线" | "离线";
  quality: number;
};

const devices: Device[] = [
  { id: "CAA2312••185", person: "长者 01", room: "A1 · 101床", heart: 66, breath: 17, bed: "在床", status: "在线", quality: 99 },
  { id: "CAA2411••934", person: "长者 02", room: "A1 · 102床", heart: 62, breath: 16, bed: "离床", status: "在线", quality: 96 },
  { id: "CAA2411••147", person: "长者 03", room: "A1 · 103床", heart: 58, breath: 15, bed: "离床", status: "在线", quality: 91 },
  { id: "CAA2411••421", person: "长者 04", room: "A2 · 201床", heart: 71, breath: 19, bed: "在床", status: "在线", quality: 98 },
  { id: "CAA2501••208", person: "长者 05", room: "A2 · 202床", heart: 64, breath: 16, bed: "离床", status: "在线", quality: 93 },
  { id: "CAA2501••319", person: "长者 06", room: "A2 · 203床", heart: 69, breath: 18, bed: "离床", status: "在线", quality: 95 },
  { id: "CAA2503••071", person: "长者 07", room: "B1 · 101床", heart: 61, breath: 14, bed: "离床", status: "在线", quality: 88 },
  { id: "CAA2503••114", person: "长者 08", room: "B1 · 102床", heart: 75, breath: 20, bed: "离床", status: "在线", quality: 97 },
  { id: "CAA2504••506", person: "长者 09", room: "B2 · 201床", heart: 59, breath: 15, bed: "离床", status: "在线", quality: 86 },
  { id: "CAA2504••622", person: "长者 10", room: "B2 · 202床", heart: 63, breath: 17, bed: "离床", status: "在线", quality: 94 },
];

const vitalSeries = [62, 61, 60, 59, 58, 60, 63, 65, 67, 66, 64, 63, 62, 64, 66, 68, 69, 67, 65, 64, 63, 62, 61, 62];
const breathSeries = [16, 16, 15, 15, 14, 15, 16, 17, 17, 16, 16, 15, 15, 16, 17, 18, 18, 17, 17, 16, 16, 16, 15, 16];

const initialAlerts = [
  { id: 1, level: "高", title: "夜间长时离床", person: "长者 07", time: "05:42", detail: "离床持续 26 分钟，尚未检测到回床" },
  { id: 2, level: "中", title: "呼吸率低于阈值", person: "长者 03", time: "04:18", detail: "呼吸率 7 次/分，连续 3 个采样点偏低" },
  { id: 3, level: "中", title: "数据连续性下降", person: "长者 09", time: "03:56", detail: "近 1 小时有效数据率降至 86%" },
];

const nav: { key: View; label: string; short: string }[] = [
  { key: "overview", label: "态势总览", short: "总览" },
  { key: "devices", label: "设备与住户", short: "设备" },
  { key: "alerts", label: "告警中心", short: "告警" },
  { key: "ingest", label: "数据接入", short: "接入" },
  { key: "replay", label: "回放验证", short: "回放" },
];

function Dot({ tone = "green" }: { tone?: "green" | "amber" | "red" | "blue" }) {
  return <span className={`dot dot-${tone}`} aria-hidden="true" />;
}

function Metric({ label, value, note, tone }: { label: string; value: string; note: string; tone: string }) {
  return (
    <article className="metric-card">
      <div className={`metric-mark ${tone}`} />
      <p>{label}</p>
      <strong>{value}</strong>
      <span>{note}</span>
    </article>
  );
}

export default function Dashboard() {
  const [view, setView] = useState<View>("overview");
  const [query, setQuery] = useState("");
  const [acknowledged, setAcknowledged] = useState<number[]>([]);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastUpdate, setLastUpdate] = useState("18:07:11");
  const [replay, setReplay] = useState(0);
  const [replaying, setReplaying] = useState(false);

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = window.setInterval(() => {
      setLastUpdate(new Date().toLocaleTimeString("zh-CN", { hour12: false }));
    }, 10000);
    return () => window.clearInterval(timer);
  }, [autoRefresh]);

  useEffect(() => {
    if (!replaying) return;
    const timer = window.setInterval(() => {
      setReplay((current) => {
        if (current >= 100) {
          setReplaying(false);
          return 100;
        }
        return Math.min(100, current + 2);
      });
    }, 250);
    return () => window.clearInterval(timer);
  }, [replaying]);

  const filteredDevices = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return devices;
    return devices.filter((device) => `${device.id}${device.person}${device.room}`.toLowerCase().includes(term));
  }, [query]);

  const openAlerts = initialAlerts.filter((item) => !acknowledged.includes(item.id));

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-symbol"><i /><i /><i /></span>
          <div><strong>安澜</strong><span>智慧看护中台</span></div>
        </div>
        <nav aria-label="主导航">
          {nav.map((item) => (
            <button key={item.key} className={view === item.key ? "active" : ""} onClick={() => setView(item.key)}>
              <span className={`nav-glyph glyph-${item.key}`} aria-hidden="true" />
              {item.label}
              {item.key === "alerts" && openAlerts.length > 0 && <b>{openAlerts.length}</b>}
            </button>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="system-health"><Dot /><span>接入服务正常</span></div>
          <small>数据基线 · 2026-07-26—08-02</small>
        </div>
      </aside>

      <main>
        <header className="topbar">
          <div>
            <p className="eyebrow">养老机构 · 雷达看护</p>
            <h1>{nav.find((item) => item.key === view)?.label}</h1>
          </div>
          <div className="top-actions">
            <span className="timestamp"><Dot />数据更新 {lastUpdate}</span>
            <label className="switch-label">
              <input type="checkbox" checked={autoRefresh} onChange={(event) => setAutoRefresh(event.target.checked)} />
              <span className="switch" />自动刷新
            </label>
            <button className="avatar" aria-label="当前用户：值班管理员">值</button>
          </div>
        </header>

        <div className="content">
          {view === "overview" && (
            <>
              <section className="status-banner">
                <div>
                  <span className="section-kicker">实时态势</span>
                  <h2>10 台生命雷达均已连接</h2>
                  <p>当前2位长者在床，8位处于日间活动状态。系统正在监测心率、呼吸、体动与离床事件。</p>
                </div>
                <div className="banner-time"><span>最后数据</span><strong>{lastUpdate}</strong><small>UTC+8</small></div>
              </section>

              <section className="metric-grid" aria-label="关键指标">
                <Metric label="在线设备" value="10 / 10" note="在线率 100%" tone="mint" />
                <Metric label="当前在床" value="2 人" note="8 人日间活动" tone="blue" />
                <Metric label="今日有效数据" value="98.4%" note="较昨日 +0.7%" tone="purple" />
                <Metric label="待处置告警" value={`${openAlerts.length} 条`} note="最高等级：高" tone="orange" />
              </section>

              <section className="dashboard-grid">
                <article className="panel vital-panel">
                  <div className="panel-head">
                    <div><span className="section-kicker">24小时趋势</span><h3>机构平均生命体征</h3></div>
                    <div className="legend"><span><Dot tone="blue" />心率</span><span><Dot tone="green" />呼吸</span></div>
                  </div>
                  <div className="vital-summary"><strong>62</strong><span>次/分 平均心率</span><i /><strong>16.2</strong><span>次/分 平均呼吸</span></div>
                  <div className="chart" aria-label="24小时心率和呼吸趋势图">
                    {vitalSeries.map((value, index) => (
                      <div className="chart-column" key={index} title={`${index}:00 心率 ${value}，呼吸 ${breathSeries[index]}`}>
                        <span className="heart-bar" style={{ height: `${Math.max(18, (value - 45) * 2.25)}%` }} />
                        <span className="breath-bar" style={{ height: `${breathSeries[index] * 3}%` }} />
                      </div>
                    ))}
                  </div>
                  <div className="chart-axis"><span>00:00</span><span>06:00</span><span>12:00</span><span>18:00</span><span>24:00</span></div>
                </article>

                <article className="panel alert-panel">
                  <div className="panel-head"><div><span className="section-kicker">实时队列</span><h3>待处置告警</h3></div><button className="text-button" onClick={() => setView("alerts")}>查看全部</button></div>
                  <div className="alert-list">
                    {openAlerts.length === 0 ? <div className="empty-state">当前告警已全部确认</div> : openAlerts.map((alert) => (
                      <button key={alert.id} className="alert-row" onClick={() => setView("alerts")}>
                        <span className={`severity severity-${alert.level}`}>{alert.level}</span>
                        <span><strong>{alert.title}</strong><small>{alert.person} · {alert.detail}</small></span>
                        <time>{alert.time}</time>
                      </button>
                    ))}
                  </div>
                </article>
              </section>

              <section className="panel roster-panel">
                <div className="panel-head"><div><span className="section-kicker">在床监护</span><h3>住户实时状态</h3></div><button className="text-button" onClick={() => setView("devices")}>设备明细</button></div>
                <div className="resident-strip">
                  {devices.slice(0, 5).map((device) => <DeviceCard key={device.id} device={device} />)}
                </div>
              </section>
            </>
          )}

          {view === "devices" && (
            <section className="panel page-panel">
              <div className="page-intro"><div><span className="section-kicker">设备台账</span><h2>设备、住户与床位映射</h2><p>统一管理10台融合生命雷达，并持续检查数据完整性。</p></div><input className="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索设备、住户或房间" aria-label="搜索设备" /></div>
              <div className="device-table" role="table" aria-label="设备列表">
                <div className="table-row table-head" role="row"><span>设备 / 住户</span><span>房间床位</span><span>实时体征</span><span>在离床</span><span>数据质量</span><span>连接状态</span></div>
                {filteredDevices.map((device) => (
                  <div className="table-row" role="row" key={device.id}>
                    <span><strong>{device.person}</strong><small>{device.id}</small></span>
                    <span>{device.room}</span><span>心率 {device.heart} · 呼吸 {device.breath}</span>
                    <span><i className={`bed-state ${device.bed === "在床" ? "in" : "out"}`} />{device.bed}</span>
                    <span><b className="quality-bar"><i style={{ width: `${device.quality}%` }} /></b>{device.quality}%</span>
                    <span className="online"><Dot />{device.status}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {view === "alerts" && (
            <section className="alerts-page">
              <div className="page-intro"><div><span className="section-kicker">告警闭环</span><h2>待确认与已处置事件</h2><p>每条告警保留设备、住户、时间、触发值和处置结果。</p></div><div className="filter-chip">今日 · 全部等级</div></div>
              <div className="alert-cards">
                {initialAlerts.map((alert) => {
                  const done = acknowledged.includes(alert.id);
                  return <article className={`alert-card ${done ? "done" : ""}`} key={alert.id}>
                    <div className="alert-card-top"><span className={`severity severity-${alert.level}`}>{alert.level}风险</span><time>2026-08-02 {alert.time}</time></div>
                    <h3>{alert.title}</h3><p>{alert.person} · {alert.detail}</p>
                    <div className="alert-meta"><span>来源：生命雷达</span><span>规则：连续异常检测</span></div>
                    <button disabled={done} onClick={() => setAcknowledged((items) => [...items, alert.id])}>{done ? "已确认处置" : "确认并进入处置"}</button>
                  </article>;
                })}
              </div>
            </section>
          )}

          {view === "ingest" && (
            <section className="ingest-page">
              <div className="page-intro"><div><span className="section-kicker">统一接入层</span><h2>从设备报文到标准事件</h2><p>现阶段开放雷达HTTP推送入口；TCP、Cat.1和4G适配器按协议逐步接入。</p></div><span className="api-badge"><Dot />接口可用</span></div>
              <div className="adapter-grid">
                <Adapter name="雷达 HTTP JSON" detail="心率 / 呼吸 / 体动 / 离床 / 状态" status="已就绪" tone="ready" />
                <Adapter name="IoT TCP 2.4" detail="注册 / 心跳 / SOS / 定位 / 命令下发" status="待联调" tone="pending" />
                <Adapter name="NB-IoT / Cat.1" detail="AEP / IoT / OneNET 透传报文" status="解析中" tone="working" />
                <Adapter name="4G 健康设备" detail="Protobuf / ECG / RRI / SpO₂" status="待样本" tone="pending" />
              </div>
              <div className="ingest-grid">
                <article className="panel endpoint-panel"><span className="section-kicker">接收端点</span><h3>POST /api/telemetry</h3><p>兼容当前《数据推送》中的设备状态、实时心率呼吸、跌倒、活动量、离床和体动结构。</p><div className="endpoint-rule"><span>幂等键</span><code>deviceName + dataType + time</code></div><div className="endpoint-rule"><span>成功响应</span><code>{`{ "code": 0, "msg": "success" }`}</code></div><div className="endpoint-rule"><span>时间标准</span><code>UTC 毫秒时间戳</code></div></article>
                <article className="code-panel"><div><span>实时心率呼吸 · 请求示例</span><b>JSON</b></div><pre>{`{
  "deviceName": "CAA231200185",
  "breathRate": 17,
  "heartRate": 66,
  "time": 1785684431000
}`}</pre></article>
              </div>
              <div className="notice"><strong>睡眠数据边界</strong><p>数据中心文档标明睡眠推送暂未统一实现。平台保留结构，但在收到真实算法数据前统一标注为“模拟/待验证”。</p></div>
            </section>
          )}

          {view === "replay" && (
            <section className="replay-page">
              <div className="page-intro"><div><span className="section-kicker">离线验证</span><h2>7天数据回放任务</h2><p>使用10台设备、约34.28万条数据库记录验证接收、存储、聚合和告警链路。</p></div><span className="baseline-badge">基线：2026-07-26—08-02</span></div>
              <article className="replay-console">
                <div className="replay-head"><div><span className={replaying ? "pulse" : ""} /><strong>{replaying ? "正在回放" : replay === 100 ? "回放完成" : "任务待启动"}</strong><small>倍率 100× · 按事件时间排序 · 注入重复与乱序包</small></div><button onClick={() => { if (replay === 100) setReplay(0); setReplaying((value) => !value); }}>{replaying ? "暂停" : replay === 100 ? "重新运行" : "开始回放"}</button></div>
                <div className="progress-track"><i style={{ width: `${replay}%` }} /></div>
                <div className="progress-label"><span>2026-07-26 18:07</span><strong>{replay}%</strong><span>2026-08-02 18:10</span></div>
                <div className="replay-stats"><div><span>已处理</span><strong>{Math.round(342793 * replay / 100).toLocaleString()}</strong></div><div><span>接收成功率</span><strong>{replay ? "99.97%" : "—"}</strong></div><div><span>重复拦截</span><strong>{replay ? Math.round(260 * replay / 100) : 0}</strong></div><div><span>生成告警</span><strong>{replay ? Math.max(1, Math.round(28 * replay / 100)) : 0}</strong></div></div>
              </article>
              <div className="validation-grid"><Validation title="数据接收" text="覆盖状态、生命体征、离床、体动和事件数据。" status={replay === 100 ? "通过" : "等待"} /><Validation title="幂等与乱序" text="同设备、类型和时间只保留一条标准事件。" status={replay === 100 ? "通过" : "等待"} /><Validation title="日指标聚合" text="按住户生成24小时心率、呼吸、体动和离床指标。" status={replay === 100 ? "通过" : "等待"} /></div>
            </section>
          )}
        </div>
      </main>

      <nav className="mobile-nav" aria-label="移动端导航">
        {nav.map((item) => <button key={item.key} className={view === item.key ? "active" : ""} onClick={() => setView(item.key)}>{item.short}{item.key === "alerts" && openAlerts.length > 0 && <b>{openAlerts.length}</b>}</button>)}
      </nav>
    </div>
  );
}

function DeviceCard({ device }: { device: Device }) {
  return <article className="resident-card"><div><span className="person-avatar">{device.person.slice(-2)}</span><span><strong>{device.person}</strong><small>{device.room}</small></span></div><p><span><b>{device.heart}</b> 心率</span><span><b>{device.breath}</b> 呼吸</span></p><footer><span><Dot />{device.status}</span><b className={device.bed === "在床" ? "in-bed" : "out-bed"}>{device.bed}</b></footer></article>;
}

function Adapter({ name, detail, status, tone }: { name: string; detail: string; status: string; tone: string }) {
  return <article className="adapter-card"><div className={`adapter-icon ${tone}`}><i /></div><div><h3>{name}</h3><p>{detail}</p></div><span className={`adapter-status ${tone}`}>{status}</span></article>;
}

function Validation({ title, text, status }: { title: string; text: string; status: string }) {
  return <article className="validation-card"><span className={status === "通过" ? "checked" : "waiting"}>{status === "通过" ? "✓" : "·"}</span><div><h3>{title}</h3><p>{text}</p></div><b>{status}</b></article>;
}
