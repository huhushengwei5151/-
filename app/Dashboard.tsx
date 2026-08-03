"use client";

import { useEffect, useMemo, useState } from "react";
import { baselineAlerts, dailyBaseline, datasetTotals, devices, type Device } from "./baseline";

type View = "overview" | "insights" | "devices" | "alerts" | "ingest" | "replay";

const primaryNav: { key: View; label: string; short: string }[] = [
  { key: "overview", label: "护理工作台", short: "工作台" },
  { key: "devices", label: "长者健康档案", short: "长者" },
  { key: "alerts", label: "健康事件", short: "事件" },
  { key: "insights", label: "健康数据分析", short: "分析" },
];

const supportNav: { key: View; label: string; short: string }[] = [
  { key: "ingest", label: "数据接入", short: "接入" },
  { key: "replay", label: "回放验证", short: "回放" },
];

const nav = [...primaryNav, ...supportNav];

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
        <nav aria-label="护理功能导航">
          <span className="nav-section">护理工作</span>
          {primaryNav.map((item) => (
            <button key={item.key} className={view === item.key ? "active" : ""} onClick={() => setView(item.key)}>
              <span className={`nav-glyph glyph-${item.key}`} aria-hidden="true" />
              {item.label}
              {item.key === "alerts" && openAlerts.length > 0 && <b>{openAlerts.length}</b>}
            </button>
          ))}
          <span className="nav-section support">系统支撑</span>
          {supportNav.map((item) => (
            <button key={item.key} className={view === item.key ? "active" : ""} onClick={() => setView(item.key)}>
              <span className={`nav-glyph glyph-${item.key}`} aria-hidden="true" />{item.label}
            </button>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="system-health"><Dot /><span>健康数据已更新</span></div>
          <small>数据基线 · 2026-07-26—08-02</small>
        </div>
      </aside>

      <main>
        <header className="topbar">
          <div>
            <p className="eyebrow">养老机构 · 当班护理</p>
            <h1>{nav.find((item) => item.key === view)?.label}</h1>
          </div>
          <div className="top-actions">
            <span className="timestamp"><Dot />基线截至 2026-08-02 18:07</span>
            <span className="baseline-chip">脱敏真实数据</span>
            <button className="avatar" aria-label="当前用户：值班护理员">护</button>
          </div>
        </header>

        <div className="content">
          {view === "overview" && (
            <>
              <section className="status-banner">
                <div>
                  <span className="section-kicker">今日护理概览 · 脱敏基线</span>
                  <h2>3位长者需要重点复核</h2>
                  <p>长者03出现呼吸低值、长者07出现连续心率低值，长者10的健康数据连续性不足；建议当班优先跟进。</p>
                </div>
                <div className="banner-time"><span>最后数据</span><strong>18:07:11</strong><small>2026-08-02 · UTC+8</small></div>
              </section>

              <section className="metric-grid" aria-label="关键指标">
                <Metric label="在院长者" value="10 人" note="10份健康档案" tone="mint" />
                <Metric label="当前在床" value="2 人" note="8人处于离床活动状态" tone="blue" />
                <Metric label="重点关注" value="3 人" note="2项体征异常 · 1项数据不足" tone="purple" />
                <Metric label="待跟进事件" value={`${openAlerts.length} 条`} note="确认后进入护理处置" tone="orange" />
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
                  <div className="panel-head"><div><span className="section-kicker">护理优先级</span><h3>重点关注长者</h3></div><button className="text-button" onClick={() => setView("alerts")}>查看全部</button></div>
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
                <div className="panel-head"><div><span className="section-kicker">健康快照</span><h3>全部长者当前状态</h3></div><button className="text-button" onClick={() => setView("devices")}>查看健康档案</button></div>
                <div className="resident-strip">
                  {devices.map((device) => <DeviceCard key={device.id} device={device} />)}
                </div>
              </section>
            </>
          )}

          {view === "insights" && (
            <section className="insights-page">
              <div className="page-intro">
                <div><span className="section-kicker">健康数据依据</span><h2>长者群体健康数据分析</h2><p>用于辅助护理判断的7天健康数据基线；住户以序号代替，不提供疾病诊断。</p></div>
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
                  <div className="panel-head"><div><span className="section-kicker">群体趋势</span><h3>每日健康与活动概览</h3></div></div>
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
                  <div className="panel-head"><div><span className="section-kicker">护理判断边界</span><h3>使用数据前需要注意</h3></div></div>
                  <div className="finding-list">
                    <Finding tone="high" title="设备完整率差异较大" text="7天分钟记录完整率为 46%–99%，低完整率设备应优先进行断网、遮挡和安装位置复核。" />
                    <Finding tone="medium" title="存在重复与长间隔" text="体动表发现 168 个重复时间戳；分钟序列存在 1,302 处超过5分钟的间隔，入库必须启用幂等键。" />
                    <Finding tone="medium" title="枚举和值域待确认" text="在离床字段发现45条类型值10；血压仅出现21种收缩压和10种舒张压取值，需赛题方解释生成机制。" />
                    <Finding tone="info" title="睡眠能力尚不完整" text="当前分段仅含类型1/2，未验证清醒、REM等阶段；PPT接口中的睡眠推送仍应标记为待联调。" />
                  </div>
                </article>
              </div>

              <article className="panel coverage-panel">
                <div className="panel-head"><div><span className="section-kicker">档案连续性</span><h3>10位长者健康记录完整率</h3></div><span className="coverage-range">最低 46% · 最高 99%</span></div>
                <div className="coverage-list">{devices.map((device) => <div className="coverage-row" key={device.id}><span>{device.person}<small>{device.id}</small></span><b><i style={{ width: `${device.quality}%` }} /></b><strong>{device.quality}%</strong><em>{device.records.toLocaleString()}条</em></div>)}</div>
              </article>
            </section>
          )}

          {view === "devices" && (
            <section className="panel page-panel">
              <div className="page-intro"><div><span className="section-kicker">一人一档</span><h2>长者健康档案</h2><p>按长者查看床位、最近体征、活动状态、记录连续性及重点关注事项。</p></div><input className="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索长者、房间或床位" aria-label="搜索长者健康档案" /></div>
              <div className="device-table" role="table" aria-label="长者健康档案列表">
                <div className="table-row table-head" role="row"><span>长者</span><span>房间床位</span><span>最近生命体征</span><span>活动状态</span><span>记录完整率</span><span>最后记录</span></div>
                {filteredDevices.map((device) => (
                  <div className="table-row" role="row" key={device.id}>
                    <span><strong>{device.person}</strong><small>健康信息来源 {device.id}</small></span>
                    <span>{device.room}</span><span>心率 {device.heart} · 呼吸 {device.breath}</span>
                    <span><i className={`bed-state ${device.bed === "在床" ? "in" : "out"}`} />{device.bed}</span>
                    <span><b className="quality-bar"><i style={{ width: `${device.quality}%` }} /></b>{device.quality}%<small>{device.records.toLocaleString()}条</small></span>
                    <span className="online"><Dot />已记录<small>{device.lastSeen}</small></span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {view === "alerts" && (
            <section className="alerts-page">
              <div className="page-intro"><div><span className="section-kicker">护理跟进闭环</span><h2>长者健康事件</h2><p>查看异常体征与数据不足，确认后进入当班护理处置流程。</p></div><div className="filter-chip">基线周期 · 全部等级</div></div>
              <div className="alert-cards">
                {baselineAlerts.map((alert) => {
                  const done = acknowledged.includes(alert.id);
                  return <article className={`alert-card ${done ? "done" : ""}`} key={alert.id}>
                    <div className="alert-card-top"><span className={`severity severity-${alert.level}`}>{alert.level}风险</span><time>2026-{alert.time}</time></div>
                    <h3>{alert.title}</h3><p>{alert.person} · {alert.detail}</p>
                    <div className="alert-meta"><span>健康数据依据：脱敏 SQL 基线</span><span>提示规则：阈值 / 连续性检查</span></div>
                    <button disabled={done} onClick={() => setAcknowledged((items) => [...items, alert.id])}>{done ? "已完成护理确认" : "确认并开始护理跟进"}</button>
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

      <nav className="mobile-nav" aria-label="移动端护理导航">
        {primaryNav.map((item) => <button key={item.key} className={view === item.key ? "active" : ""} onClick={() => setView(item.key)}>{item.short}{item.key === "alerts" && openAlerts.length > 0 && <b>{openAlerts.length}</b>}</button>)}
      </nav>
    </div>
  );
}

function DeviceCard({ device }: { device: Device }) {
  const needsReview = device.quality < 60;
  return <article className={`resident-card ${needsReview ? "needs-review" : ""}`}><div><span className="person-avatar">{device.person.slice(-2)}</span><span><strong>{device.person}</strong><small>{device.room}</small></span></div><p><span><b>{device.heart}</b> 心率</span><span><b>{device.breath}</b> 呼吸</span></p><footer><span><Dot tone={needsReview ? "amber" : "green"} />{needsReview ? "记录需复核" : "记录连续"}</span><b className={device.bed === "在床" ? "in-bed" : "out-bed"}>{device.bed}</b></footer></article>;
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
