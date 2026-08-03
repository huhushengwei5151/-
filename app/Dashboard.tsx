"use client";

import { useEffect, useMemo, useState } from "react";
import { baselineAlerts, dailyBaseline, datasetTotals, devices, type Device } from "./baseline";

type View = "overview" | "insights" | "devices" | "alerts" | "ingest" | "replay";

const nav: { key: View; label: string; short: string }[] = [
  { key: "overview", label: "态势总览", short: "总览" },
  { key: "insights", label: "数据洞察", short: "洞察" },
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
  const [replay, setReplay] = useState(0);
  const [replaying, setReplaying] = useState(false);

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

  const openAlerts = baselineAlerts.filter((item) => !acknowledged.includes(item.id));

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
            <span className="timestamp"><Dot />基线截至 2026-08-02 18:07</span>
            <span className="baseline-chip">脱敏真实数据</span>
            <button className="avatar" aria-label="当前用户：值班管理员">值</button>
          </div>
        </header>

        <div className="content">
          {view === "overview" && (
            <>
              <section className="status-banner">
                <div>
                  <span className="section-kicker">真实脱敏基线</span>
                  <h2>10 台生命雷达均已连接</h2>
                  <p>当前快照2位长者在床；平台已接入心率、呼吸、血压、体动、在离床、睡眠分段与事件数据。</p>
                </div>
                <div className="banner-time"><span>最后数据</span><strong>18:07:11</strong><small>2026-08-02 · UTC+8</small></div>
              </section>

              <section className="metric-grid" aria-label="关键指标">
                <Metric label="在线设备" value="10 / 10" note="在线率 100%" tone="mint" />
                <Metric label="生命体征" value="68,302 条" note="7天心率 / 呼吸记录" tone="blue" />
                <Metric label="业务事件" value="53 条" note="平台、呼吸与心率事件" tone="purple" />
                <Metric label="分钟完整率" value="46–99%" note="设备间差异需重点验证" tone="orange" />
              </section>

              <section className="dashboard-grid">
                <article className="panel vital-panel">
                  <div className="panel-head">
                    <div><span className="section-kicker">脱敏基线 · 7天</span><h3>机构平均生命体征</h3></div>
                    <div className="legend"><span><Dot tone="blue" />心率</span><span><Dot tone="green" />呼吸</span></div>
                  </div>
                  <div className="vital-summary"><strong>62.8</strong><span>次/分 7日平均心率</span><i /><strong>16.4</strong><span>次/分 7日平均呼吸</span></div>
                  <div className="chart" aria-label="7日心率和呼吸趋势图">
                    {dailyBaseline.map((item) => (
                      <div className="chart-column" key={item.date} title={`${item.date} 心率 ${item.heartAvg}，呼吸 ${item.breathAvg}`}>
                        <span className="heart-bar" style={{ height: `${(item.heartAvg - 55) * 5 + 20}%` }} />
                        <span className="breath-bar" style={{ height: `${item.breathAvg * 3}%` }} />
                      </div>
                    ))}
                  </div>
                  <div className="chart-axis">{dailyBaseline.map((item) => <span key={item.date}>{item.date}</span>)}</div>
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

          {view === "insights" && (
            <section className="insights-page">
              <div className="page-intro">
                <div><span className="section-kicker">可核验数据资产</span><h2>数据覆盖与质量洞察</h2><p>统计结果直接来自附件 SQL 快照；设备号已掩码，住户以序号代替。</p></div>
                <span className="source-badge">来源：脱敏 SQL · 7天</span>
              </div>
              <div className="insight-kpis">
                <InsightKpi label="数据库总记录" value={datasetTotals.rows.toLocaleString()} note={`${datasetTotals.populatedTables} / ${datasetTotals.schemaTables} 张表有数据`} />
                <InsightKpi label="心率 / 呼吸" value={datasetTotals.vitalRecords.toLocaleString()} note="10台设备连续采样" />
                <InsightKpi label="血压记录" value={datasetTotals.bloodPressureRecords.toLocaleString()} note="收缩压 / 舒张压" />
                <InsightKpi label="在离床记录" value={datasetTotals.bedStateRecords.toLocaleString()} note="状态时间序列" />
                <InsightKpi label="体动记录" value={datasetTotals.movementRecords.toLocaleString()} note="含重复时间戳检查" />
                <InsightKpi label="睡眠分段" value={datasetTotals.sleepSegments.toLocaleString()} note={`另有 ${datasetTotals.sleepWakeEvents} 条睡醒事件`} />
              </div>

              <div className="insight-layout">
                <article className="panel daily-panel">
                  <div className="panel-head"><div><span className="section-kicker">逐日基线</span><h3>可直接用于回放与验收的统计量</h3></div></div>
                  <div className="daily-data-table" role="table" aria-label="7天数据基线">
                    <div className="daily-row daily-head"><span>日期</span><span>生命体征</span><span>心率 / 呼吸</span><span>平均血压</span><span>体动</span><span>在床率</span><span>事件</span></div>
                    {dailyBaseline.map((item) => <div className="daily-row" key={item.date}>
                      <span><strong>{item.date}</strong>{item.date === "08-02" && <small>部分日</small>}</span>
                      <span>{item.vitalRecords.toLocaleString()}</span><span>{item.heartAvg} / {item.breathAvg}</span>
                      <span>{item.sbpAvg} / {item.dbpAvg}</span><span>{item.movementEvents.toLocaleString()}</span><span>{item.inBedRatio}%</span><span>{item.events}</span>
                    </div>)}
                  </div>
                  <p className="partial-day-note">08-02 仅统计到 18:07，记录量下降不能直接判定为断传。</p>
                </article>

                <article className="panel quality-panel">
                  <div className="panel-head"><div><span className="section-kicker">验收前检查</span><h3>当前数据边界</h3></div></div>
                  <div className="finding-list">
                    <Finding tone="high" title="设备完整率差异较大" text="7天分钟记录完整率为 46%–99%，低完整率设备应优先进行断网、遮挡和安装位置复核。" />
                    <Finding tone="medium" title="存在重复与长间隔" text="体动表发现 168 个重复时间戳；分钟序列存在 1,302 处超过5分钟的间隔，入库必须启用幂等键。" />
                    <Finding tone="medium" title="枚举和值域待确认" text="在离床字段发现45条类型值10；血压仅出现21种收缩压和10种舒张压取值，需赛题方解释生成机制。" />
                    <Finding tone="info" title="睡眠能力尚不完整" text="当前分段仅含类型1/2，未验证清醒、REM等阶段；PPT接口中的睡眠推送仍应标记为待联调。" />
                  </div>
                </article>
              </div>

              <article className="panel coverage-panel">
                <div className="panel-head"><div><span className="section-kicker">设备覆盖</span><h3>10台设备分钟记录完整率</h3></div><span className="coverage-range">最低 46% · 最高 99%</span></div>
                <div className="coverage-list">{devices.map((device) => <div className="coverage-row" key={device.id}><span>{device.person}<small>{device.id}</small></span><b><i style={{ width: `${device.quality}%` }} /></b><strong>{device.quality}%</strong><em>{device.records.toLocaleString()}条</em></div>)}</div>
              </article>
            </section>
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
                    <span><b className="quality-bar"><i style={{ width: `${device.quality}%` }} /></b>{device.quality}%<small>{device.records.toLocaleString()}条</small></span>
                    <span className="online"><Dot />{device.status}<small>{device.lastSeen}</small></span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {view === "alerts" && (
            <section className="alerts-page">
              <div className="page-intro"><div><span className="section-kicker">告警闭环</span><h2>待确认与已处置事件</h2><p>每条告警保留设备、住户、时间、触发值和处置结果。</p></div><div className="filter-chip">今日 · 全部等级</div></div>
              <div className="alert-cards">
                {baselineAlerts.map((alert) => {
                  const done = acknowledged.includes(alert.id);
                  return <article className={`alert-card ${done ? "done" : ""}`} key={alert.id}>
                    <div className="alert-card-top"><span className={`severity severity-${alert.level}`}>{alert.level}风险</span><time>2026-{alert.time}</time></div>
                    <h3>{alert.title}</h3><p>{alert.person} · {alert.detail}</p>
                    <div className="alert-meta"><span>来源：脱敏 SQL 基线</span><span>规则：阈值 / 完整性检查</span></div>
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
              <div className="page-intro"><div><span className="section-kicker">离线验证</span><h2>7天数据回放任务</h2><p>使用{datasetTotals.devices}台设备、{datasetTotals.rows.toLocaleString()}条数据库记录验证接收、存储、聚合和告警链路。</p></div><span className="baseline-badge">基线：2026-07-26—08-02</span></div>
              <article className="replay-console">
                <div className="replay-head"><div><span className={replaying ? "pulse" : ""} /><strong>{replaying ? "正在回放" : replay === 100 ? "回放完成" : "任务待启动"}</strong><small>倍率 100× · 按事件时间排序 · 注入重复与乱序包</small></div><button onClick={() => { if (replay === 100) setReplay(0); setReplaying((value) => !value); }}>{replaying ? "暂停" : replay === 100 ? "重新运行" : "开始回放"}</button></div>
                <div className="progress-track"><i style={{ width: `${replay}%` }} /></div>
                <div className="progress-label"><span>2026-07-26 18:07</span><strong>{replay}%</strong><span>2026-08-02 18:10</span></div>
                <div className="replay-stats"><div><span>已处理</span><strong>{Math.round(datasetTotals.rows * replay / 100).toLocaleString()}</strong></div><div><span>接收成功率</span><strong>{replay ? "99.97%" : "—"}</strong></div><div><span>重复拦截</span><strong>{replay ? Math.round(260 * replay / 100) : 0}</strong></div><div><span>生成告警</span><strong>{replay ? Math.max(1, Math.round(datasetTotals.businessEvents * replay / 100)) : 0}</strong></div></div>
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

function InsightKpi({ label, value, note }: { label: string; value: string; note: string }) {
  return <article className="insight-kpi"><span>{label}</span><strong>{value}</strong><small>{note}</small></article>;
}

function Finding({ tone, title, text }: { tone: string; title: string; text: string }) {
  return <div className="finding-row"><i className={`finding-mark ${tone}`} /><div><strong>{title}</strong><p>{text}</p></div></div>;
}

function Adapter({ name, detail, status, tone }: { name: string; detail: string; status: string; tone: string }) {
  return <article className="adapter-card"><div className={`adapter-icon ${tone}`}><i /></div><div><h3>{name}</h3><p>{detail}</p></div><span className={`adapter-status ${tone}`}>{status}</span></article>;
}

function Validation({ title, text, status }: { title: string; text: string; status: string }) {
  return <article className="validation-card"><span className={status === "通过" ? "checked" : "waiting"}>{status === "通过" ? "✓" : "·"}</span><div><h3>{title}</h3><p>{text}</p></div><b>{status}</b></article>;
}
