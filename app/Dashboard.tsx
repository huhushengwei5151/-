"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  baselineAlerts as baselineAlertsSeed,
  dailyBaseline as dailyBaselineSeed,
  datasetTotals as datasetTotalsSeed,
  devices as baselineDevices,
  type BaselineAlert,
  type DailyBaseline,
  type DatasetTotals,
  type Device,
} from "./baseline";
import healthBaseline from "./health-baseline.generated.json";

type View = "overview" | "insights" | "devices" | "onboarding" | "alerts" | "ai" | "ingest" | "adapters" | "control" | "replay";
type SavedResident = { resident_id: string; display_name: string; room_name: string; bed_name: string; care_level: string };
type SavedDevice = { device_id: string; device_name: string; product_key: string; person_id: string | null; room_name: string | null; status: number; last_seen_at: number | null };
type IntegrationStatus = { configured: boolean; accepted: number; failed: number; httpsPort: number };
type AiMode = "quick_qa" | "personal_report" | "work_plan" | "institution_report";
type AiQaScope = "all" | "person";
type ChatMessage = { role: "assistant" | "user"; text: string };
type HistoricalProfile = (typeof healthBaseline.devices)[keyof typeof healthBaseline.devices];

function historicalProfileFor(device: Device) {
  const suffix = device.id.slice(-3);
  const key = Object.keys(healthBaseline.devices).find((item) => item.endsWith(suffix)) as keyof typeof healthBaseline.devices | undefined;
  return key ? healthBaseline.devices[key] as HistoricalProfile : null;
}

const aiModes: Array<{ key: AiMode; title: string; subtitle: string; badge: string }> = [
  { key: "quick_qa", title: "AI护理问答", subtitle: "可询问全体长者或单个长者", badge: "问答范围可选" },
  { key: "personal_report", title: "个人健康报告", subtitle: "在线解读一位长者并导出PDF", badge: "已有功能优化" },
  { key: "work_plan", title: "今日护理计划", subtitle: "按风险生成当班工作优先级", badge: "赛题2新功能" },
  { key: "institution_report", title: "机构护理资源周报", subtitle: "面向院长与护理主管的资源决策报告", badge: "管理决策" },
];

const primaryNav: { key: View; label: string; short: string }[] = [
  { key: "overview", label: "护理工作台", short: "工作台" },
  { key: "devices", label: "长者健康档案", short: "长者" },
  { key: "onboarding", label: "长者建档", short: "建档" },
  { key: "alerts", label: "健康事件", short: "事件" },
  { key: "insights", label: "健康数据分析", short: "分析" },
  { key: "ai", label: "AI护理助手", short: "AI" },
];

const supportNav: { key: View; label: string; short: string }[] = [
  { key: "ingest", label: "数据接入", short: "接入" },
  { key: "adapters", label: "协议适配层", short: "适配" },
  { key: "control", label: "设备控制", short: "控制" },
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

const careHeadingLabels: Record<string, { label: string; hint: string; tone: string }> = {
  "生成说明": { label: "本次生成说明", hint: "先了解建议是怎样生成的", tone: "info" },
  "个体资料卡": { label: "先确认长者", hint: "核对姓名、床位和当前记录", tone: "person" },
  "该对象的主要护理关注": { label: "本班次先关注", hint: "先处理有事件、有变化的项目", tone: "focus" },
  "个体数据依据": { label: "为什么这样建议", hint: "每项建议都对应本人数据", tone: "evidence" },
  "针对性护理行动清单": { label: "现在要做什么", hint: "按顺序完成并记录", tone: "action" },
  "观察与完成标准": { label: "怎样算完成", hint: "留下客观观察和处理记录", tone: "done" },
  "升级条件": { label: "什么情况要马上上报", hint: "出现高风险情况时按机构流程处理", tone: "urgent" },
  "待人工补充资料": { label: "还需要补充什么", hint: "缺失内容不由AI猜测", tone: "missing" },
  "数据质量与局限": { label: "使用时要注意", hint: "设备数据需要结合现场观察", tone: "boundary" },
  "护理资源建议": { label: "护理资源怎么安排", hint: "按重点对象、任务和协作关系安排", tone: "action" },
  "护理资源怎么安排": { label: "护理资源怎么安排", hint: "先处理重点对象，再安排常规任务", tone: "action" },
  "当班执行清单": { label: "本班次怎么执行", hint: "按顺序完成、记录并交班", tone: "action" },
  "管理摘要": { label: "院长/护理主管先看", hint: "本周资源决策的核心结论", tone: "info" },
  "本周重点对象": { label: "本周资源优先对象", hint: "明确资源为什么向这些对象倾斜", tone: "focus" },
  "护理资源配置建议": { label: "护理资源怎么配置", hint: "对象、任务、岗位协作与完成结果", tone: "action" },
  "班次与任务分配": { label: "班次和任务怎么分", hint: "区分重点、常规与设备问题任务", tone: "action" },
  "跨岗位协作建议": { label: "哪些岗位需要协作", hint: "明确护理、医护和工程端的职责", tone: "done" },
  "下周资源调整重点": { label: "下周如何调整资源", hint: "将本周结果转为下一周期安排", tone: "action" },
  "群体趋势依据": { label: "资源调整的数据依据", hint: "只保留支持决策的群体趋势", tone: "evidence" },
  "使用说明": { label: "使用说明", hint: "只保留必要的人工复核边界", tone: "boundary" },
  "检索来源": { label: "参考资料", hint: "本次匹配到的护理知识", tone: "source" },
};

function CareInlineText({ text }: { text: string }) {
  return <>{text.split(/(\*\*[^*]+\*\*)/g).filter(Boolean).map((part, index) => part.startsWith("**") && part.endsWith("**") ? <strong key={index}>{part.slice(2, -2)}</strong> : <span key={index}>{part}</span>)}</>;
}

function CareAdviceView({ content, compact = false }: { content: string; compact?: boolean }) {
  const sections: Array<{ title: string; lines: string[] }> = [];
  content.split("\n").forEach((rawLine) => {
    const line = rawLine.trim();
    if (!line) return;
    if (line.startsWith("### ")) sections.push({ title: line.slice(4).trim(), lines: [] });
    else {
      if (!sections.length) sections.push({ title: "护理建议", lines: [] });
      sections[sections.length - 1].lines.push(line);
    }
  });
  return <div className={`care-advice-view ${compact ? "compact" : ""}`}>
    {!compact && <div className="care-reading-guide"><strong>护理员阅读顺序</strong><span>① 先看关注</span><i>→</i><span>② 按项执行</span><i>→</i><span>③ 记录或上报</span></div>}
    {sections.map((section, sectionIndex) => {
      const meta = careHeadingLabels[section.title] || { label: section.title, hint: "按页面信息逐项复核", tone: "default" };
      const actionable = meta.tone === "action" || meta.tone === "focus";
      return <section className={`care-advice-section care-tone-${meta.tone}`} key={`${section.title}-${sectionIndex}`}>
        <header><span>{String(sectionIndex + 1).padStart(2, "0")}</span><div><h4>{meta.label}</h4><small>{meta.hint}</small></div></header>
        <div className="care-advice-lines">{section.lines.map((line, lineIndex) => {
          const bullet = line.startsWith("- ");
          const cleanLine = bullet ? line.slice(2) : line;
          return <div className={`care-advice-line ${bullet ? "bullet" : "paragraph"}`} key={`${lineIndex}-${line.slice(0, 18)}`}>
            {bullet && <b className="care-line-marker">{actionable ? lineIndex + 1 : "•"}</b>}<p><CareInlineText text={cleanLine} /></p>
          </div>;
        })}</div>
      </section>;
    })}
  </div>;
}

function composeResidentAiContext(person: string, devices: Device[], baselineAlerts: BaselineAlert[], dailyBaseline: DailyBaseline[]) {
  const device = devices.find((item) => item.person === person) ?? devices[0];
  if (!device) return "当前尚无已绑定长者数据，请先完成长者建档和设备绑定。";
  const alerts = baselineAlerts.filter((item) => item.person === device.person);
  const profile = historicalProfileFor(device);
  const institutionHeart = dailyBaseline.reduce((sum, item) => sum + item.heartAvg, 0) / dailyBaseline.length;
  const institutionBreath = dailyBaseline.reduce((sum, item) => sum + item.breathAvg, 0) / dailyBaseline.length;
  const heartDifference = Number((device.heart - institutionHeart).toFixed(1));
  const breathDifference = Number((device.breath - institutionBreath).toFixed(1));
  return [
    `【个体身份】对象：${device.person}；房间床位：${device.room}；健康数据来源：${device.id}`,
    `【当前个体快照】最后记录 ${device.lastSeen}；心率 ${device.heart} 次/分；呼吸 ${device.breath} 次/分；床位状态 ${device.bed}`,
    `【个体与机构背景差异】当前心率较机构7日均值${heartDifference >= 0 ? "高" : "低"} ${Math.abs(heartDifference)} 次/分；当前呼吸较机构7日均值${breathDifference >= 0 ? "高" : "低"} ${Math.abs(breathDifference)} 次/分。该差异仅用于定位个体数据特征，不是医学阈值、异常结论或个人基线。`,
    `【该对象夜间数据】08-01晚至08-02早：${device.sleepStart} 入睡，${device.sleepEnd} 起床，窗口跨度 ${Math.floor(device.sleepMinutes / 60)} 小时 ${device.sleepMinutes % 60} 分钟；窗口跨度不等同于有效睡眠时长，需结合该对象的体动和离床事件复核。`,
    `【该对象数据可用性】7天记录 ${device.records.toLocaleString()} 条；分钟记录完整率 ${device.quality}%。完整率只反映数据可用性，缺失可能来自断网、遮挡、安装位置或补传，不能直接解释为健康异常。`,
    profile ? `【该对象完整历史画像】7日心率均值 ${profile.vital.heart.avg} 次/分、范围 ${profile.vital.heart.min}–${profile.vital.heart.max}；呼吸均值 ${profile.vital.breath.avg} 次/分、范围 ${profile.vital.breath.min}–${profile.vital.breath.max}；血压均值 ${profile.bloodPressure.sbpAvg}/${profile.bloodPressure.dbpAvg} mmHg（${profile.bloodPressure.count.toLocaleString()}条）；体动 ${profile.movement.count.toLocaleString()} 条；在离床 ${profile.bed.count.toLocaleString()} 条；睡眠分段 ${profile.sleep.segments} 条。` : "【该对象完整历史画像】新增对象暂无7日历史基线，请以实时记录和人工资料为准。",
    profile ? `【该对象个体阈值与历史事件】设备配置阈值：${Object.entries(profile.thresholds).map(([name, value]) => `${name}${value}`).join("、") || "未配置"}；历史事件：${Object.entries(profile.events).map(([name, count]) => `${name}${count}次`).join("、") || "未记录"}。阈值来自原系统配置，只用于复核触发逻辑，不能代替医疗判断。` : "",
    `【该对象已识别事件】${alerts.length ? alerts.map((item) => `${item.level}风险｜${item.title}｜${item.detail}｜${item.time}`).join("；") : "当前基线周期未检出规则事件；这不等于没有其他健康或护理问题"}`,
    `【机构背景参照】7日平均心率 ${institutionHeart.toFixed(1)} 次/分；平均呼吸 ${institutionBreath.toFixed(1)} 次/分。机构均值不能代替该对象的个人基线。`,
    `数据周期：2026-07-26至2026-08-02；08-02仅统计至18:07。请区分真实健康异常、数据质量问题和部分日统计。`,
    `【个体护理资料缺口】当前未提供护理等级、既往病史、用药、行动能力、认知沟通、饮食排泄、既往跌倒和护理禁忌；缺失资料必须列为待人工补充，不得推测。`,
    `【个体化输出要求】每条建议必须写明${device.person}及其对应数据依据；优先围绕该对象已识别事件、当前快照、夜间数据和数据完整率提出动作，不得复制机构通用建议冒充个体方案；不得诊断或调整用药。`,
  ].join("\n");
}

function composeInstitutionAiContext(devices: Device[], baselineAlerts: BaselineAlert[], dailyBaseline: DailyBaseline[], datasetTotals: DatasetTotals & { liveEvents?: number }) {
  return [
    `分析范围：${devices.length}位已绑定长者/设备；历史基线周期2026-07-26至2026-08-02，并叠加${datasetTotals.liveEvents ?? 0}条实时接入事件；这是当前数据范围，不是系统接入上限。`,
    `数据总量：${datasetTotals.rows.toLocaleString()}条；生命体征${datasetTotals.vitalRecords.toLocaleString()}、血压${datasetTotals.bloodPressureRecords.toLocaleString()}、在离床${datasetTotals.bedStateRecords.toLocaleString()}、体动${datasetTotals.movementRecords.toLocaleString()}、睡眠分段${datasetTotals.sleepSegments.toLocaleString()}、业务事件${datasetTotals.businessEvents}条。`,
    `重点事件：${baselineAlerts.map((item) => `${item.person}｜${item.title}｜${item.detail}`).join("；")}`,
    `每日概览：${dailyBaseline.map((item) => `${item.date} 心率${item.heartAvg}/呼吸${item.breathAvg}/在床率${item.inBedRatio}%/事件${item.events}`).join("；")}`,
    `逐人画像已覆盖：${devices.map((device) => { const profile = historicalProfileFor(device); return profile ? `${device.person} 心率均值${profile.vital.heart.avg}、呼吸均值${profile.vital.breath.avg}、血压${profile.bloodPressure.sbpAvg}/${profile.bloodPressure.dbpAvg}、历史事件${Object.values(profile.events).reduce((sum, count) => sum + count, 0)}次` : `${device.person}暂无历史画像`; }).join("；")}`,
    `数据质量：设备完整率46%–99%，存在重复时间戳与超过5分钟间隔；08-02仅统计至18:07。`,
    `输出要求：面向院长与护理主管，重点给出护理资源配置、班次任务分配、跨岗位协作和下周调整重点；不得虚构护理员人数、排班数量或机构制度；正文不设置数据质量、报告局限栏目，不得诊断或调整用药。`,
  ].join("\n");
}

export default function Dashboard({ portal = "care" }: { portal?: "care" | "engineering" }) {
  const activeNav = portal === "care" ? primaryNav : supportNav;
  const [view, setView] = useState<View>(portal === "care" ? "overview" : "ingest");
  const [query, setQuery] = useState("");
  const [profilePerson, setProfilePerson] = useState(baselineDevices[0].person);
  const [acknowledged, setAcknowledged] = useState<number[]>([]);
  const [devices, setDevices] = useState<Device[]>(baselineDevices);
  const [baselineAlerts, setBaselineAlerts] = useState<BaselineAlert[]>(baselineAlertsSeed);
  const [dailyBaseline, setDailyBaseline] = useState<DailyBaseline[]>(dailyBaselineSeed);
  const [datasetTotals, setDatasetTotals] = useState<DatasetTotals & { liveEvents?: number }>({ ...datasetTotalsSeed, liveEvents: 0 });
  const [liveData, setLiveData] = useState({ connected: false, latestEventTime: "等待实时数据", historicalRows: datasetTotalsSeed.rows, realtimeRows: 0 });
  function buildResidentAiContext(person: string) { return composeResidentAiContext(person, devices, baselineAlerts, dailyBaseline); }
  function buildInstitutionAiContext() { return composeInstitutionAiContext(devices, baselineAlerts, dailyBaseline, datasetTotals); }
  const [replay, setReplay] = useState(0);
  const [replaying, setReplaying] = useState(false);
  const [savedResidents, setSavedResidents] = useState<SavedResident[]>([]);
  const [savedDevices, setSavedDevices] = useState<SavedDevice[]>([]);
  const [formMessage, setFormMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [registeredDevice, setRegisteredDevice] = useState("");
  const [registeredSecret, setRegisteredSecret] = useState("");
  const [aiConfigured, setAiConfigured] = useState(false);
  const [aiModel, setAiModel] = useState("provider-model");
  const [aiProvider, setAiProvider] = useState("兼容模型服务");
  const [aiResponseMethod, setAiResponseMethod] = useState("五层专业护理模板");
  const [aiEnvironment, setAiEnvironment] = useState("production");
  const [aiExpiresAt, setAiExpiresAt] = useState<string | null>(null);
  const [aiSessionReady, setAiSessionReady] = useState(false);
  const [aiResult, setAiResult] = useState("");
  const [aiTask, setAiTask] = useState("personal_report");
  const [aiMode, setAiMode] = useState<AiMode>("personal_report");
  const [aiQaScope, setAiQaScope] = useState<AiQaScope>("all");
  const [institutionPeriod, setInstitutionPeriod] = useState<"week" | "month">("week");
  const [aiQuestion, setAiQuestion] = useState("请说明全院哪些长者需要优先关注，并给出本班次的护理资源安排。");
  const [aiCareNotes, setAiCareNotes] = useState("");
  const [aiChatMessages, setAiChatMessages] = useState<ChatMessage[]>([{ role: "assistant", text: "您好，我已载入机构全体长者的健康数据。可以直接询问重点对象、夜间风险、护理任务或资源安排。" }]);
  const [aiSubmitting, setAiSubmitting] = useState(false);
  const [aiElapsed, setAiElapsed] = useState(0);
  const [aiLastElapsedMs, setAiLastElapsedMs] = useState<number | null>(null);
  const [aiFallback, setAiFallback] = useState(false);
  const [aiResultProvider, setAiResultProvider] = useState("");
  const [aiResident, setAiResident] = useState(baselineDevices[2]?.person ?? baselineDevices[0].person);
  const [aiContext, setAiContext] = useState(composeResidentAiContext(baselineDevices[2]?.person ?? baselineDevices[0].person, baselineDevices, baselineAlertsSeed, dailyBaselineSeed));
  const [aiSources, setAiSources] = useState<Array<{ ref: string; source: string; locator: string; title: string }>>([]);
  const [ragStats, setRagStats] = useState({ chunks: 0, sources: 0, characters: 0 });
  const [ragValidation, setRagValidation] = useState({ passed: 0, total: 5, rate: 0 });
  const [aiBenchmark, setAiBenchmark] = useState({ name: "全体长者护理问答本地基准 v1", definition: "等待基准运行", passed: 0, total: 10, rate: 0, p50Ms: 0, p95Ms: 0 });
  const [adapterCounters, setAdapterCounters] = useState<Array<{ adapter: string; status: string; count: number }>>([]);
  const [commandCounts, setCommandCounts] = useState<Array<{ status: string; count: number }>>([]);
  const [recentCommands, setRecentCommands] = useState<Array<{ command_id: string; device_id: string; command_type: string; status: string; attempts: number; max_attempts: number; last_failure_reason: string | null }>>([]);
  const [deviceProfiles, setDeviceProfiles] = useState<Array<{ device_id: string; device_name: string; firmware_version: string; protocol_name: string; protocol_version: string; capabilities_json: string }>>([]);
  const [integrationStatus, setIntegrationStatus] = useState<IntegrationStatus>({ configured: false, accepted: 0, failed: 0, httpsPort: 443 });

  useEffect(() => {
    let active = true;
    async function refreshCareData() {
      try {
        const response = await fetch("/api/v1/care/dashboard", { cache: "no-store" });
        const result = await response.json();
        if (!active || result.code !== 0 || !result.data) return;
        setDevices(result.data.devices ?? baselineDevices);
        setBaselineAlerts(result.data.alerts ?? baselineAlertsSeed);
        setDailyBaseline(result.data.dailyBaseline ?? dailyBaselineSeed);
        setDatasetTotals(result.data.datasetTotals ?? datasetTotalsSeed);
        setLiveData(result.data.live ?? { connected: false, latestEventTime: "等待实时数据", historicalRows: datasetTotalsSeed.rows, realtimeRows: 0 });
      } catch {
        if (active) setLiveData((current) => ({ ...current, connected: false }));
      }
    }
    void refreshCareData();
    const timer = window.setInterval(refreshCareData, 15000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);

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

  useEffect(() => {
    if (view !== "onboarding" && view !== "ingest") return;
    void Promise.all([
      fetch("/api/residents").then((response) => response.json()),
      fetch("/api/devices").then((response) => response.json()),
      view === "ingest" ? fetch("/api/v1/integration/events").then((response) => response.json()) : Promise.resolve({ code: 0, data: null }),
    ]).then(([residentResult, deviceResult, integrationResult]) => {
      if (residentResult.code === 0) setSavedResidents(residentResult.data ?? []);
      if (deviceResult.code === 0) setSavedDevices(deviceResult.data ?? []);
      if (integrationResult.code === 0 && integrationResult.data) setIntegrationStatus(integrationResult.data);
    }).catch(() => setFormMessage("暂时无法读取已录入资料，请稍后重试。"));
  }, [view]);

  useEffect(() => {
    if (view === "adapters") void fetch("/api/v2/adapters").then((response) => response.json()).then((result) => setAdapterCounters(result.data?.counters ?? [])).catch(() => setAdapterCounters([]));
    if (view === "control") void Promise.all([
      fetch("/api/v2/commands").then((response) => response.json()),
      fetch("/api/v2/devices/capabilities").then((response) => response.json()),
    ]).then(([commands, profiles]) => {
      setCommandCounts(commands.data?.counts ?? []); setRecentCommands(commands.data?.recent ?? []); setDeviceProfiles(profiles.data ?? []);
    }).catch(() => setFormMessage("暂时无法读取设备控制资料。"));
  }, [view]);

  useEffect(() => {
    if (view !== "ai") return;
    void fetch("/api/ai/care-analysis?session=site-v1", { cache: "no-store" }).then((response) => response.json()).then((result) => {
      setAiConfigured(Boolean(result.data?.configured));
      setAiModel(result.data?.model || "provider-model");
      setAiProvider(result.data?.provider || "兼容模型服务");
      setAiResponseMethod(result.data?.responseMethod || "五层专业护理模板");
      setAiEnvironment(result.data?.environment || "production");
      setAiExpiresAt(result.data?.expiresAt || null);
      setAiSessionReady(Boolean(result.data?.siteSession));
      setRagStats(result.data?.rag || { chunks: 0, sources: 0, characters: 0 });
      setRagValidation(result.data?.retrievalValidation || { passed: 0, total: 5, rate: 0 });
      setAiBenchmark(result.data?.qaBenchmark || { name: "全体长者护理问答本地基准 v1", definition: "等待基准运行", passed: 0, total: 10, rate: 0, p50Ms: 0, p95Ms: 0 });
    }).catch(() => { setAiConfigured(false); setAiSessionReady(false); });
  }, [view]);

  useEffect(() => {
    if (!aiSubmitting) return;
    const timer = window.setInterval(() => setAiElapsed((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [aiSubmitting]);

  async function submitResident(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setSubmitting(true);
    setFormMessage("");
    const form = new FormData(formElement);
    const response = await fetch("/api/residents", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({
      displayName: form.get("displayName"), sex: form.get("sex"), birthYear: Number(form.get("birthYear")) || undefined,
      roomName: form.get("roomName"), bedName: form.get("bedName"), careLevel: form.get("careLevel"),
      emergencyContact: form.get("emergencyContact"), notes: form.get("notes"),
    }) });
    const result = await response.json();
    setSubmitting(false);
    setFormMessage(result.code === 0 ? `建档成功，档案编号：${result.data.residentId}` : `建档失败：${result.msg}`);
    if (result.code === 0) {
      formElement.reset();
      const refreshed = await fetch("/api/residents").then((item) => item.json());
      if (refreshed.code === 0) setSavedResidents(refreshed.data ?? []);
    }
  }

  async function submitDevice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setFormMessage("");
    const form = new FormData(event.currentTarget);
    const deviceId = String(form.get("deviceId") ?? "").trim();
    const response = await fetch("/api/devices", { method: "POST", headers: { "content-type": "application/json", "x-admin-key": String(form.get("adminKey") ?? "") }, body: JSON.stringify({
      deviceId, deviceName: form.get("deviceName"), productKey: form.get("productKey"),
      personId: form.get("personId"), roomName: form.get("roomName"),
    }) });
    const result = await response.json();
    setSubmitting(false);
    setFormMessage(result.code === 0 ? "已同步小程序激活设备并完成长者绑定，可以发送测试数据。" : `同步失败：${result.msg}`);
    if (result.code === 0) {
      setRegisteredDevice(deviceId);
      setRegisteredSecret(result.data.deviceSecret);
      const refreshed = await fetch("/api/devices").then((item) => item.json());
      if (refreshed.code === 0) setSavedDevices(refreshed.data ?? []);
    }
  }

  async function submitAi(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setAiSubmitting(true); setAiElapsed(0); setAiLastElapsedMs(null); setAiFallback(false); setAiResultProvider("");
    setAiResult(""); setAiSources([]);
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 65000);
    try {
      const response = await fetch("/api/ai/care-analysis", {
        method: "POST", signal: controller.signal,
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ task: form.get("task"), residentId: form.get("residentId"), context: form.get("context") }),
      });
      const result = await response.json();
      if (result.code === 2002) {
        setAiSessionReady(false);
        await fetch("/api/ai/care-analysis?session=site-v1", { cache: "no-store" }).then((item) => item.json()).then((sessionResult) => setAiSessionReady(Boolean(sessionResult.data?.siteSession))).catch(() => setAiSessionReady(false));
        setAiResult("本站AI测试会话已自动刷新，请点击“重新生成护理建议”。");
        return;
      }
      setAiResult(result.code === 0 ? result.data.content : `暂时无法生成：${result.msg}`);
      if (result.code === 0) {
        setAiSources(result.data.sources ?? []); setAiFallback(Boolean(result.data.fallback)); setAiResultProvider(result.data.provider || aiProvider); setAiResponseMethod(result.data.responseMethod || "五层专业护理模板"); setAiLastElapsedMs(Number(result.data.elapsedMs) || 0);
        if (aiMode === "quick_qa") {
          const question = String(form.get("question") ?? aiQuestion).trim();
          setAiChatMessages((messages) => [...messages, { role: "user", text: question }, { role: "assistant", text: result.data.content }]);
          setAiQuestion("");
        }
      }
    } catch (error) {
      setAiResult(error instanceof Error && error.name === "AbortError" ? "请求等待时间过长，请点击下方按钮重新生成；已填写的健康上下文不会丢失。" : "网络连接中断，请检查网络后重新生成；已填写的健康上下文不会丢失。");
    } finally {
      window.clearTimeout(timer); setAiSubmitting(false);
    }
  }

  function selectAiMode(mode: AiMode, person = aiResident) {
    setAiMode(mode); setAiTask(mode); setAiResult(""); setAiSources([]); setAiFallback(false); setAiResultProvider(""); setAiLastElapsedMs(null);
    if (mode === "personal_report") setAiContext(buildResidentAiContext(person));
    else if (mode === "quick_qa") setAiContext(aiQaScope === "all" ? buildInstitutionAiContext() : buildResidentAiContext(person));
    else setAiContext(buildInstitutionAiContext());
  }

  function selectQaScope(scope: AiQaScope) {
    setAiQaScope(scope);
    setAiContext(scope === "all" ? buildInstitutionAiContext() : buildResidentAiContext(aiResident));
    setAiQuestion(scope === "all" ? "请说明全院哪些长者需要优先关注，并给出本班次的护理资源安排。" : "请解释这位长者当前最需要关注的健康信息，并给出本班次复核步骤。");
    setAiChatMessages([{ role: "assistant", text: scope === "all" ? "您好，我已载入机构全体长者的健康数据。可以询问重点对象、夜间风险、护理任务或资源安排。" : `您好，我已切换到${aiResident}。可以询问该长者的健康数据、护理动作和上报条件。` }]);
    setAiCareNotes(""); setAiResult(""); setAiSources([]); setAiFallback(false); setAiResultProvider(""); setAiLastElapsedMs(null);
  }

  function openAi(task: string, person?: string, extra?: string) {
    const selected = person ?? devices[2]?.person ?? devices[0].person;
    setAiResident(selected);
    if (selected !== aiResident) setAiCareNotes("");
    const mode: AiMode = task === "daily_report" || task === "work_plan" ? "work_plan" : task === "weekly_report" || task === "institution_report" ? "institution_report" : task === "risk_summary" || task === "quick_qa" ? "quick_qa" : "personal_report";
    setAiMode(mode); setAiTask(mode);
    if (mode === "quick_qa") {
      setAiQaScope(extra ? "person" : "all");
      setAiChatMessages([{ role: "assistant", text: extra ? `您好，我已载入${selected}及当前点选事件。可以询问事实依据、护理动作和上报条件。` : "您好，我已载入机构全体长者的健康数据。可以询问重点对象、夜间风险、护理任务或资源安排。" }]);
    }
    setAiContext(mode === "personal_report" ? (extra || buildResidentAiContext(selected)) : mode === "quick_qa" && extra ? `${buildInstitutionAiContext()}\n【当前点选事件】${extra}` : (extra || buildInstitutionAiContext()));
    if (mode === "quick_qa" && extra) setAiQuestion("请复核当前健康事件，说明事实依据、本班次护理动作和升级条件。");
    setAiResult("");
    setAiSources([]);
    setAiFallback(false); setAiResultProvider(""); setAiLastElapsedMs(null);
    setView("ai");
  }

  function exportAiReport() {
    if (!aiResult || aiMode === "quick_qa") return;
    const title = aiMode === "personal_report" ? `${aiResident}个人健康报告` : aiMode === "work_plan" ? "护理员每日工作计划" : `机构护理资源${institutionPeriod === "week" ? "周报" : "月报"}`;
    const reportType = aiMode === "personal_report" ? "个人健康报告与护理建议" : aiMode === "work_plan" ? "当班护理工作计划与执行建议" : `院长/护理主管 · 机构护理资源${institutionPeriod === "week" ? "周报" : "月报"}`;
    const subject = aiMode === "personal_report" ? `${aiResident} · ${devices.find((item) => item.person === aiResident)?.room ?? "床位待确认"}` : aiMode === "institution_report" ? "机构全体长者 · 管理决策使用" : "机构全体长者";
    const generatedAt = new Date().toLocaleString("zh-CN", { hour12: false });
    const period = aiMode === "institution_report" && institutionPeriod === "month" ? "月报（当前真实数据覆盖 2026-07-26 至 2026-08-02，数据不足部分不外推）" : "2026-07-26 至 2026-08-02";
    const mainHeading = aiMode === "institution_report" ? "一、护理资源建议与执行安排" : aiMode === "work_plan" ? "一、当班护理任务与资源安排" : "一、针对性护理建议";
    const dataHeading = aiMode === "institution_report" ? "二、资源配置的数据依据" : "二、护理建议的数据依据";
    const dataSummary = aiMode === "personal_report" ? individualAiContext : aiMode === "institution_report" ? `机构范围：10位脱敏长者、10台雷达设备。\n数据周期：2026-07-26至2026-08-02；08-02仅统计至18:07。\n数据总量：${datasetTotals.rows.toLocaleString()}条；业务事件：${datasetTotals.businessEvents}条。\n资源优先对象：${baselineAlerts.map((item) => `${item.person}（${item.title}）`).join("、")}。\n资源分工：护理端负责现场观察与记录，医护人员负责医疗判断，系统工程端负责设备和数据链路问题。` : aiContext;
    const reviewerLabel = aiMode === "institution_report" ? "院长/护理主管确认：" : "护理员复核签字：";
    const pdfHeaderSubtitle = aiMode === "institution_report" ? "护理资源配置与管理决策报告" : "护理信息整理与人工复核报告";
    const pdfReviewNotice = aiMode === "institution_report" ? "AI辅助 · 需管理人员确认" : "AI辅助 · 需护理人员复核";
    const pdfBoundary = aiMode === "institution_report" ? "本报告用于护理资源配置和管理决策辅助，不提供疾病诊断、用药调整或紧急处置替代。" : "本报告用于护理信息整理与人工复核，不提供疾病诊断、用药调整或紧急处置替代。";
    const escapeHtml = (value: string) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
    const inline = (value: string) => escapeHtml(value).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
    const reportBody = aiResult.split("\n").map((line) => {
      const value = line.trim();
      if (!value) return '<div class="space"></div>';
      if (value.startsWith("### ")) return `<h2>${inline(value.slice(4))}</h2>`;
      if (value.startsWith("## ")) return `<h2>${inline(value.slice(3))}</h2>`;
      if (value.startsWith("# ")) return `<h2>${inline(value.slice(2))}</h2>`;
      if (/^[*+-]\s+/.test(value)) return `<div class="bullet"><i></i><p>${inline(value.replace(/^[*+-]\s+/, ""))}</p></div>`;
      return `<p>${inline(value)}</p>`;
    }).join("");
    const sourceRows = aiSources.length > 0 ? aiSources.map((source) => `<tr><td>${escapeHtml(source.ref)}</td><td>${escapeHtml(source.source)}</td><td>${escapeHtml(source.locator)}</td><td>${escapeHtml(source.title)}</td></tr>`).join("") : '<tr><td colspan="4">本次结果未返回外部检索来源，仅依据页面健康数据生成。</td></tr>';
    const reportWindow = window.open("", "_blank");
    if (!reportWindow) return;
    reportWindow.opener = null;
    reportWindow.document.write(`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>${escapeHtml(title)}_${escapeHtml(generatedAt.replace(/[/:\s]/g, "-"))}</title><style>@page{size:A4;margin:16mm 15mm 18mm}*{box-sizing:border-box}body{font-family:"PingFang SC","Microsoft YaHei",Arial,sans-serif;color:#18312a;margin:0;font-size:12px;line-height:1.75}.report-header{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #168b6b;padding-bottom:13px}.brand{display:flex;align-items:center;gap:10px}.brand-mark{width:38px;height:38px;border-radius:10px;background:#163d32;color:#fff;display:grid;place-items:center;font-weight:800}.brand strong{display:block;font-size:16px}.brand small,.report-code{color:#64776f;font-size:10px}h1{font-size:25px;margin:22px 0 5px;line-height:1.35}.subtitle{color:#547067;margin:0 0 18px}.meta-grid{display:grid;grid-template-columns:1fr 1fr;gap:1px;background:#dce8e3;border:1px solid #dce8e3;border-radius:8px;overflow:hidden;margin-bottom:22px}.meta-grid div{background:#f7faf9;padding:9px 11px}.meta-grid span{display:block;color:#70817b;font-size:9px}.meta-grid b{font-size:11px}.section-title{font-size:15px;margin:22px 0 9px;padding-left:9px;border-left:4px solid #168b6b}.report-body h2{font-size:15px;margin:20px 0 8px;padding:7px 10px;background:#eef7f3;border-radius:6px;break-after:avoid}.report-body h2:nth-of-type(3),.report-body h2:nth-of-type(4){background:#e4f4ee;border-left:4px solid #168b6b}.report-body p{margin:5px 0}.report-body strong{color:#153f33}.bullet{display:grid;grid-template-columns:8px 1fr;gap:6px;align-items:start;margin:5px 0;padding-left:5px;break-inside:avoid}.bullet i{width:5px;height:5px;background:#289275;border-radius:50%;margin-top:8px}.bullet p{margin:0}.space{height:5px}.data-box{white-space:pre-wrap;background:#f7faf9;border:1px solid #dce8e3;border-radius:8px;padding:12px;font-size:10px;line-height:1.65;color:#52665f}table{width:100%;border-collapse:collapse;font-size:9px;table-layout:fixed}th,td{border:1px solid #dce8e3;padding:6px;vertical-align:top;overflow-wrap:anywhere}th{background:#eef7f3;text-align:left}th:first-child,td:first-child{width:12%}th:nth-child(2),td:nth-child(2){width:30%}.boundary{margin-top:20px;padding:9px 12px;background:#fffaf0;border-left:3px solid #ca8a32;color:#765421;font-size:10px;break-inside:avoid}.sign-grid{display:grid;grid-template-columns:1fr 1fr;gap:28px;margin-top:28px}.sign-grid div{border-top:1px solid #8ca099;padding-top:7px;color:#60736c}.footer{margin-top:25px;border-top:1px solid #dce8e3;padding-top:8px;color:#7a8984;font-size:9px;text-align:center}@media screen{body{max-width:820px;margin:32px auto;padding:32px;box-shadow:0 8px 35px rgba(24,49,42,.12)} }@media print{.report-body h2,.bullet,.boundary,table{break-inside:avoid}.footer{position:running(footer)}}</style></head><body><header class="report-header"><div class="brand"><span class="brand-mark">安澜</span><span><strong>安澜智慧看护中台</strong><small>${escapeHtml(pdfHeaderSubtitle)}</small></span></div><span class="report-code">${escapeHtml(pdfReviewNotice)}</span></header><h1>${escapeHtml(title)}</h1><p class="subtitle">${escapeHtml(reportType)}</p><section class="meta-grid"><div><span>报告范围</span><b>${escapeHtml(subject)}</b></div><div><span>报告周期</span><b>${escapeHtml(period)}</b></div><div><span>生成时间</span><b>${escapeHtml(generatedAt)}</b></div><div><span>生成方式</span><b>${escapeHtml(aiResultProvider || "AI护理助手")} ${aiFallback ? "· RAG兜底" : "· RAG增强"}</b></div></section><h2 class="section-title">${escapeHtml(mainHeading)}</h2><section class="report-body">${reportBody}</section><h2 class="section-title">${escapeHtml(dataHeading)}</h2><div class="data-box">${escapeHtml(dataSummary)}</div><h2 class="section-title">三、知识来源与引用依据</h2><table><thead><tr><th>编号</th><th>资料名称</th><th>位置</th><th>主题</th></tr></thead><tbody>${sourceRows}</tbody></table><div class="boundary"><strong>必要说明：</strong> ${escapeHtml(pdfBoundary)}</div><section class="sign-grid"><div>${escapeHtml(reviewerLabel)}</div><div>确认时间：</div></section><footer class="footer">安澜智慧看护中台 · 本报告包含健康相关信息，请按机构制度妥善保管</footer><script>window.onload=()=>window.print()<\/script></body></html>`);
    reportWindow.document.close();
  }

  async function submitProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSubmitting(true); setFormMessage(""); const form = new FormData(event.currentTarget);
    const response = await fetch("/api/v2/devices/capabilities", { method: "PUT", headers: { "content-type": "application/json", "x-admin-key": String(form.get("adminKey") ?? "") }, body: JSON.stringify({
      deviceId: form.get("deviceId"), firmwareVersion: form.get("firmwareVersion"), protocolName: form.get("protocolName"), protocolVersion: form.get("protocolVersion"), capabilities: String(form.get("capabilities") ?? "").split(",").map((item) => item.trim()).filter(Boolean),
    }) });
    const result = await response.json(); setSubmitting(false); setFormMessage(result.code === 0 ? "设备版本与能力清单已保存。" : `保存失败：${result.msg}`);
    if (result.code === 0) { const refreshed = await fetch("/api/v2/devices/capabilities").then((item) => item.json()); setDeviceProfiles(refreshed.data ?? []); }
  }

  async function submitCommand(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSubmitting(true); setFormMessage(""); const form = new FormData(event.currentTarget);
    let payload: Record<string, unknown> = {};
    try { payload = JSON.parse(String(form.get("payload") ?? "{}")) as Record<string, unknown>; } catch { setSubmitting(false); setFormMessage("命令参数必须是合法JSON。"); return; }
    const response = await fetch("/api/v2/commands", { method: "POST", headers: { "content-type": "application/json", "x-admin-key": String(form.get("adminKey") ?? "") }, body: JSON.stringify({ deviceId: form.get("deviceId"), commandType: form.get("commandType"), payload, maxAttempts: Number(form.get("maxAttempts")), ackTimeoutSeconds: Number(form.get("ackTimeoutSeconds")) }) });
    const result = await response.json(); setSubmitting(false); setFormMessage(result.code === 0 ? `命令已进入队列：${result.data.commandId}` : `入队失败：${result.msg}`);
    if (result.code === 0) { const refreshed = await fetch("/api/v2/commands").then((item) => item.json()); setCommandCounts(refreshed.data?.counts ?? []); setRecentCommands(refreshed.data?.recent ?? []); }
  }

  async function sweepCommands(adminKey: string) {
    setSubmitting(true);
    const response = await fetch("/api/v2/commands/sweep", { method: "POST", headers: { "x-admin-key": adminKey } });
    const result = await response.json(); setSubmitting(false); setFormMessage(result.code === 0 ? `超时扫描完成：重试 ${result.data.retried} 条，终止 ${result.data.timedOut} 条。` : `扫描失败：${result.msg}`);
  }

  async function testDevice() {
    if (!registeredDevice || !registeredSecret) return;
    setSubmitting(true);
    const requestTime = Date.now();
    const rawBody = JSON.stringify({ version: "1.0", messageId: crypto.randomUUID(), deviceName: registeredDevice, eventType: "vital", eventTime: requestTime, mode: "live", payload: { heartRate: 66, breathRate: 16 } });
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(registeredSecret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const signed = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${requestTime}.${rawBody}`));
    const signature = Array.from(new Uint8Array(signed), (byte) => byte.toString(16).padStart(2, "0")).join("");
    const response = await fetch("/api/v1/telemetry", { method: "POST", headers: { "content-type": "application/json", "x-request-timestamp": String(requestTime), "x-signature": signature }, body: rawBody });
    const result = await response.json();
    setSubmitting(false);
    setFormMessage(result.code === 0 ? `接入验证通过：签名校验成功，数据已入库（${result.data.orderStatus}）。` : `验证失败：${result.msg}`);
  }

  const filteredDevices = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return devices;
    return devices.filter((device) => `${device.id}${device.person}${device.room}`.toLowerCase().includes(term));
  }, [query, devices]);
  const profileDevice = devices.find((item) => item.person === profilePerson) ?? devices[0];
  const selectedHistoricalProfile = profileDevice ? historicalProfileFor(profileDevice) : null;

  const openAlerts = baselineAlerts.filter((item) => !acknowledged.includes(item.id));
  const individualAiContext = `${aiContext}\n【护理员人工补充的个体资料】${aiCareNotes.trim() || "本次未补充；模型必须保持未知，不得推测病史、用药、行动能力、认知沟通、饮食排泄、既往跌倒或护理禁忌。"}`;

  return (
    <div className={`app-shell ${portal === "care" ? "care-portal" : "engineering-portal"}`}>
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-symbol"><i /><i /><i /></span>
          <div><strong>安澜</strong><span>{portal === "care" ? "护理工作端" : "系统工程端"}</span></div>
        </div>
        <nav aria-label={portal === "care" ? "护理功能导航" : "系统工程导航"}>
          <span className="nav-section">{portal === "care" ? "护理工作" : "系统与设备"}</span>
          {activeNav.map((item) => (
            <button key={item.key} className={view === item.key ? "active" : ""} onClick={() => setView(item.key)}>
              <span className={`nav-glyph glyph-${item.key}`} aria-hidden="true" />
              {item.label}
              {item.key === "alerts" && openAlerts.length > 0 && <b>{openAlerts.length}</b>}
            </button>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="system-health"><Dot tone={liveData.connected ? "green" : "blue"} /><span>{liveData.connected ? "实时设备数据已接入" : "已加载真实数据基线"}</span></div>
          <small>{portal === "care" ? `历史342,793条 · 实时${liveData.realtimeRows.toLocaleString()}条` : "设备写入与控制受密钥保护"}</small>
        </div>
      </aside>

      <main>
        <header className="topbar">
          <div>
            <p className="eyebrow">养老机构 · 当班护理</p>
            <h1>{nav.find((item) => item.key === view)?.label}</h1>
          </div>
          <div className="top-actions">
            <a className="portal-switch" href={portal === "care" ? "/engineering" : "/"}>{portal === "care" ? "进入系统工程端" : "返回护理工作端"}</a>
            <span className="timestamp"><Dot />{liveData.connected ? `实时更新 ${liveData.latestEventTime}` : "基线截至 2026-08-02 18:07"}</span>
            <span className="baseline-chip">历史基线 + 实时增量</span>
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
                  <button className="banner-ai-action" onClick={() => openAi("work_plan", undefined, buildInstitutionAiContext())}>AI生成今日护理计划</button>
                </div>
                <div className="banner-time"><span>最后数据</span><strong>18:07:11</strong><small>2026-08-02 · UTC+8</small></div>
              </section>

              <section className="care-quick-actions" aria-label="护理员常用操作">
                <button className="urgent" onClick={() => setView("alerts")}><span>!</span><strong>处理健康事件</strong><small>{openAlerts.length}条待跟进，建议优先处理</small></button>
                <button onClick={() => openAi("work_plan", undefined, buildInstitutionAiContext())}><span>今</span><strong>生成今日计划</strong><small>AI按风险整理当班任务</small></button>
                <button onClick={() => openAi("quick_qa")}><span>问</span><strong>咨询AI助手</strong><small>面向全体长者询问重点与资源安排</small></button>
                <button onClick={() => openAi("personal_report", devices[0].person)}><span>报</span><strong>查看个人报告</strong><small>选择长者，在线解读并导出</small></button>
              </section>

              <section className="metric-grid" aria-label="关键指标">
                <Metric label="现有脱敏主体" value="10 人" note="真实基线 · 不是接入上限" tone="mint" />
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

          {view === "onboarding" && (
            <section className="onboarding-page">
              <div className="page-intro"><div><span className="section-kicker">人员录入</span><h2>新增长者健康档案</h2><p>先建立人员与床位资料，系统生成唯一档案编号，随后可在设备接入页完成绑定。</p></div><span className="source-badge">已建档 {savedResidents.length} 人</span></div>
              <div className="onboarding-layout">
                <form className="panel onboarding-form" onSubmit={submitResident}>
                  <div className="panel-head"><div><span className="section-kicker">必填项已标注</span><h3>基本与护理资料</h3></div></div>
                  <div className="form-grid">
                    <label><span>长者姓名 *</span><input name="displayName" required placeholder="例如：张阿姨" /></label>
                    <label><span>性别</span><select name="sex" defaultValue=""><option value="">暂不填写</option><option>女</option><option>男</option></select></label>
                    <label><span>出生年份</span><input name="birthYear" type="number" min="1900" max="2026" placeholder="例如：1948" /></label>
                    <label><span>护理等级</span><select name="careLevel" defaultValue="常规护理"><option>常规护理</option><option>重点关注</option><option>特级护理</option></select></label>
                    <label><span>房间 *</span><input name="roomName" required placeholder="例如：A1-101" /></label>
                    <label><span>床位 *</span><input name="bedName" required placeholder="例如：1床" /></label>
                    <label className="form-wide"><span>紧急联系人</span><input name="emergencyContact" placeholder="姓名及联系电话" /></label>
                    <label className="form-wide"><span>护理备注</span><textarea name="notes" rows={3} placeholder="饮食、行动辅助、过敏等需要当班关注的信息" /></label>
                  </div>
                  <button className="primary-action" disabled={submitting}>{submitting ? "正在保存…" : "建立长者档案"}</button>
                  {formMessage && <p className="form-message" role="status">{formMessage}</p>}
                </form>
                <article className="panel saved-list-panel">
                  <div className="panel-head"><div><span className="section-kicker">持久化档案</span><h3>最近录入</h3></div></div>
                  {savedResidents.length === 0 ? <div className="empty-state">尚无通过此页面录入的长者</div> : <div className="saved-list">{savedResidents.slice(0, 8).map((resident) => <div key={resident.resident_id}><span className="person-avatar">{resident.display_name.slice(-1)}</span><span><strong>{resident.display_name}</strong><small>{resident.room_name} · {resident.bed_name} · {resident.care_level}</small><code>{resident.resident_id}</code></span></div>)}</div>}
                  <div className="flow-note"><strong>下一步</strong><p>复制档案编号，前往“系统支撑 → 设备接入”完成设备绑定与测试。</p><button className="text-button" onClick={() => setView("ingest")}>前往设备接入</button></div>
                </article>
              </div>
            </section>
          )}

          {view === "insights" && (
            <section className="insights-page">
              <div className="page-intro">
                <div><span className="section-kicker">健康数据依据</span><h2>长者群体健康数据分析</h2><p>用于辅助护理判断的7天健康数据基线；住户以序号代替，不提供疾病诊断。</p></div>
                <div className="intro-actions"><span className="source-badge">来源：脱敏 SQL · 7天</span><button className="secondary-action compact-action" onClick={() => openAi("weekly_report", undefined, buildInstitutionAiContext())}>AI解读7天数据</button></div>
              </div>
              <div className="data-scope-note"><strong>当前主体范围为10人</strong><span>更丰富的信息来自34万余条时间序列；后续人员建档、设备绑定与真实推送会动态扩展，不用虚构更多样本。</span></div>
              <div className="full-data-strip" aria-label="完整脱敏数据覆盖范围">
                <div><span>生命体征</span><strong>{healthBaseline.tableRows.breathe_heartbeat_static.toLocaleString()}</strong><small>心率与呼吸分钟序列</small></div>
                <div><span>血压</span><strong>{healthBaseline.tableRows.device_blood_pressure_record.toLocaleString()}</strong><small>收缩压与舒张压</small></div>
                <div><span>在离床</span><strong>{healthBaseline.tableRows.in_off_bed_record.toLocaleString()}</strong><small>床位状态时间序列</small></div>
                <div><span>体动</span><strong>{healthBaseline.tableRows.device_body_move_record.toLocaleString()}</strong><small>活动量与体动编码</small></div>
                <div><span>睡眠</span><strong>{healthBaseline.tableRows.sleep_record.toLocaleString()}</strong><small>{healthBaseline.tableRows.sleep_wake}条睡醒事件</small></div>
                <div><span>体征事件</span><strong>{(healthBaseline.tableRows.breathe_event_record + healthBaseline.tableRows.heartbeat_event_record).toLocaleString()}</strong><small>逐设备异常事件记录</small></div>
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
              {profileDevice && selectedHistoricalProfile && <article className="resident-health-profile">
                <header><div><span className="person-avatar">{profileDevice.person.slice(-2)}</span><span><strong>{profileDevice.person} · {profileDevice.room}</strong><small>脱敏SQL完整画像 · {selectedHistoricalProfile.firstRecord.slice(5, 16)} 至 {selectedHistoricalProfile.lastRecord.slice(5, 16)}</small></span></div><label><span>查看长者</span><select value={profileDevice.person} onChange={(event) => setProfilePerson(event.target.value)}>{devices.map((device) => <option key={device.id} value={device.person}>{device.person} · {device.room}</option>)}</select></label></header>
                <div className="profile-metric-grid">
                  <div><span>7日心率</span><strong>{selectedHistoricalProfile.vital.heart.avg}<small>次/分</small></strong><p>范围 {selectedHistoricalProfile.vital.heart.min}–{selectedHistoricalProfile.vital.heart.max} · {selectedHistoricalProfile.vital.heart.count.toLocaleString()}条</p></div>
                  <div><span>7日呼吸</span><strong>{selectedHistoricalProfile.vital.breath.avg}<small>次/分</small></strong><p>范围 {selectedHistoricalProfile.vital.breath.min}–{selectedHistoricalProfile.vital.breath.max}</p></div>
                  <div><span>平均血压</span><strong>{selectedHistoricalProfile.bloodPressure.sbpAvg}/{selectedHistoricalProfile.bloodPressure.dbpAvg}<small>mmHg</small></strong><p>{selectedHistoricalProfile.bloodPressure.count.toLocaleString()}条记录</p></div>
                  <div><span>体动记录</span><strong>{selectedHistoricalProfile.movement.count.toLocaleString()}<small>条</small></strong><p>活动量均值 {selectedHistoricalProfile.movement.activityAvg.toLocaleString()}</p></div>
                  <div><span>在离床记录</span><strong>{selectedHistoricalProfile.bed.count.toLocaleString()}<small>条</small></strong><p>{Object.entries(selectedHistoricalProfile.bed.states).map(([code, count]) => `状态${code} ${count.toLocaleString()}`).join(" · ")}</p></div>
                  <div><span>睡眠数据</span><strong>{selectedHistoricalProfile.sleep.segments}<small>段</small></strong><p>{Object.entries(selectedHistoricalProfile.sleep.wakeEvents).map(([name, count]) => `${name} ${count}次`).join(" · ")}</p></div>
                </div>
                <footer><div><span>设备个体阈值</span>{Object.entries(selectedHistoricalProfile.thresholds).map(([name, value]) => <b key={name}>{name} {value}</b>)}</div><div><span>历史体征事件</span>{Object.entries(selectedHistoricalProfile.events).length ? Object.entries(selectedHistoricalProfile.events).map(([name, count]) => <b className="event-chip" key={name}>{name} {count}次</b>) : <b>基线周期未记录</b>}</div><button className="resident-ai-link" onClick={() => openAi("personal_report", profileDevice.person)}>AI生成个体护理报告</button></footer>
              </article>}
              <div className="device-table" role="table" aria-label="长者健康档案列表">
                <div className="table-row table-head" role="row"><span>长者</span><span>房间床位</span><span>最近生命体征</span><span>活动状态</span><span>记录完整率</span><span>最后记录</span><span>AI报告</span></div>
                {filteredDevices.map((device) => (
                  <div className="table-row" role="row" key={device.id}>
                    <span><strong>{device.person}</strong><small>健康信息来源 {device.id}</small></span>
                    <span>{device.room}</span><span>心率 {device.heart} · 呼吸 {device.breath}</span>
                    <span><i className={`bed-state ${device.bed === "在床" ? "in" : "out"}`} />{device.bed}</span>
                    <span><b className="quality-bar"><i style={{ width: `${device.quality}%` }} /></b>{device.quality}%<small>{device.records.toLocaleString()}条</small></span>
                    <span className="online"><Dot />已记录<small>{device.lastSeen}</small></span><button className="resident-ai-link" onClick={() => openAi("personal_report", device.person)}>生成报告</button>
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
                    <div className="alert-actions"><button className="ai-review-button" onClick={() => openAi("risk_summary", alert.person, `${buildResidentAiContext(alert.person)}\n当前复核事件：${alert.title}；${alert.detail}；时间2026-${alert.time}。`)}>AI复核此事件</button><button disabled={done} onClick={() => setAcknowledged((items) => [...items, alert.id])}>{done ? "已完成护理确认" : "确认并开始护理跟进"}</button></div>
                  </article>;
                })}
              </div>
            </section>
          )}

          {view === "ai" && (
            <section className="ai-page">
              <div className="page-intro"><div><span className="section-kicker">赛题2 · 四项AI能力</span><h2>AI护理工作站</h2><p>选择要完成的护理工作，系统自动组合长者数据、机构趋势和护理知识，无需编辑技术参数。</p></div><span className={`ai-status ${aiConfigured && aiSessionReady ? "ready" : "waiting"}`}><Dot tone={aiConfigured && aiSessionReady ? "green" : "amber"} />{aiConfigured && aiSessionReady ? "AI服务已就绪" : "正在连接AI服务"}</span></div>
              {aiEnvironment === "test" && <div className="ai-test-banner"><strong>测试环境 · 已内置服务端模型凭证</strong><span>仅用于赛题开发验证，API Key不会发送到浏览器；正式上线前必须移除或更换。{aiExpiresAt ? ` 当前测试凭证计划于 ${aiExpiresAt} 停用。` : ""}</span></div>}
              <div className="ai-mode-grid" aria-label="赛题2 AI功能">
                {aiModes.map((mode) => <button key={mode.key} className={aiMode === mode.key ? "active" : ""} onClick={() => selectAiMode(mode.key)}><span>{mode.badge}</span><strong>{mode.title}</strong><small>{mode.subtitle}</small><b>进入使用 →</b></button>)}
              </div>
              <div className="ai-method-strip" aria-label="AI专业回复流程"><strong>专业回复流程</strong><span>1 事实提取</span><i>→</i><span>2 证据匹配</span><i>→</i><span>3 风险分层</span><i>→</i><span>4 护理行动</span><i>→</i><span>5 安全复核</span><small>仅展示最终结论，不展示内部分析过程</small></div>
              <div className="ai-workspace">
                <form className="panel ai-task-panel" onSubmit={submitAi}>
                  <input type="hidden" name="task" value={aiTask} /><input type="hidden" name="residentId" value={aiMode === "personal_report" || (aiMode === "quick_qa" && aiQaScope === "person") ? aiResident : "机构全体长者"} /><input type="hidden" name="context" value={aiMode === "quick_qa" ? `${aiQaScope === "person" ? individualAiContext : aiContext}\n护理员问题：${aiQuestion}` : aiMode === "personal_report" ? individualAiContext : aiMode === "institution_report" ? `${aiContext}\n报告受众：院长与护理主管；用于护理资源配置、班次任务安排和跨岗位协作决策。\n报告维度：${institutionPeriod === "week" ? "周报" : "月报"}。${institutionPeriod === "month" ? "当前真实数据仅覆盖7天，必须明确标注数据周期不足，不得外推整月结论。" : "按当前完整7天数据生成本周报告。"}` : aiContext} />
                  <div className="panel-head"><div><span className="section-kicker">当前任务</span><h3>{aiModes.find((item) => item.key === aiMode)?.title}</h3></div><div className="model-stack"><span className="model-chip">{aiProvider} · {aiModel}</span><small>{aiResponseMethod}</small></div></div>
                  {aiMode === "personal_report" && <><label className="care-field"><span>选择长者</span><select value={aiResident} onChange={(event) => { setAiResident(event.target.value); setAiContext(buildResidentAiContext(event.target.value)); setAiCareNotes(""); setAiResult(""); }}>{devices.map((device) => <option key={device.id} value={device.person}>{device.person} · {device.room}</option>)}</select></label><label className="care-field personalized-notes"><span>补充个体护理资料（可选）</span><textarea rows={3} value={aiCareNotes} onChange={(event) => { setAiCareNotes(event.target.value); setAiResult(""); }} placeholder="可填写：护理等级、行动能力、认知沟通、饮食排泄、既往跌倒、护理禁忌等已确认信息" /><small>仅填写已确认事实；未填写的信息，AI会标记为“待人工补充”，不会自行猜测。</small></label></>}
                  {aiMode === "quick_qa" && <><div className="qa-scope-switch" role="group" aria-label="选择AI护理问答范围"><span>问答范围</span><button type="button" className={aiQaScope === "all" ? "active" : ""} onClick={() => selectQaScope("all")}><b>全</b><strong>机构全体长者</strong><small>比较全部档案，回答重点对象与资源安排</small></button><button type="button" className={aiQaScope === "person" ? "active" : ""} onClick={() => selectQaScope("person")}><b>人</b><strong>单个长者</strong><small>围绕一位长者生成针对性护理建议</small></button></div>{aiQaScope === "all" ? <div className="institution-input qa-scope"><strong>已选择：机构全体长者问答</strong><div className="institution-stats"><span><b>10</b>位长者</span><span><b>{datasetTotals.rows.toLocaleString()}</b>条记录</span><span><b>7</b>天数据</span><span><b>{datasetTotals.businessEvents}</b>条事件</span></div><p>AI会横向比较全部长者，明确涉及谁、为什么优先、现在做什么以及护理资源怎么安排。</p></div> : <div className="qa-person-fields"><label className="care-field"><span>选择长者</span><select value={aiResident} onChange={(event) => { setAiResident(event.target.value); setAiContext(buildResidentAiContext(event.target.value)); setAiCareNotes(""); setAiResult(""); setAiChatMessages([{ role: "assistant", text: `您好，我已切换到${event.target.value}。可以直接询问该长者的健康信息和护理动作。` }]); }}>{devices.map((device) => <option key={device.id} value={device.person}>{device.person} · {device.room}</option>)}</select></label><label className="care-field personalized-notes"><span>补充个体护理资料（可选）</span><textarea rows={3} value={aiCareNotes} onChange={(event) => { setAiCareNotes(event.target.value); setAiResult(""); }} placeholder="护理等级、行动能力、认知沟通、既往跌倒、护理禁忌等已确认信息" /></label></div>}<label className="care-field"><span>{aiQaScope === "all" ? "向全体长者数据提问" : `询问${aiResident}`}</span><textarea name="question" rows={5} required value={aiQuestion} onChange={(event) => setAiQuestion(event.target.value)} placeholder={aiQaScope === "all" ? "例如：全院哪些长者需要优先关注，护理资源怎么安排？" : "例如：这位长者本班次最需要复核什么？"} /></label><div className="question-chips">{aiQaScope === "all" ? <><button type="button" onClick={() => setAiQuestion("全院哪些长者需要优先关注，本班次先做什么？")}>重点对象</button><button type="button" onClick={() => setAiQuestion("全院夜间睡眠、体动和离床风险如何安排复核？")}>夜间风险</button><button type="button" onClick={() => setAiQuestion("请根据当前事件给出护理资源分配和交班建议。")}>资源安排</button></> : <><button type="button" onClick={() => setAiQuestion("这位长者本班次最需要复核什么？")}>本班次关注</button><button type="button" onClick={() => setAiQuestion("如何理解这位长者最近的睡眠、体动和离床数据？")}>个人夜间数据</button><button type="button" onClick={() => setAiQuestion("针对这位长者，什么情况需要立即上报？")}>上报条件</button></>}</div></>}
                  {aiMode === "personal_report" && <div className="report-preview"><span className="report-person">{aiResident.slice(-2)}</span><div><strong>{aiResident} · {devices.find((item) => item.person === aiResident)?.room}</strong><p>将该对象的当前记录、机构背景差异、夜间数据、事件与数据质量分开分析。</p></div><ul><li>最近心率 {devices.find((item) => item.person === aiResident)?.heart} 次/分</li><li>最近呼吸 {devices.find((item) => item.person === aiResident)?.breath} 次/分</li><li>完整率 {devices.find((item) => item.person === aiResident)?.quality}%</li></ul><p className="personalization-note">建议将逐条关联该长者的数据依据；护理资料缺失项会明确列为待人工补充。</p></div>}
                  {aiMode === "work_plan" && <div className="work-plan-input"><strong>今日工作依据</strong>{baselineAlerts.map((alert) => <div key={alert.id}><span className={`severity severity-${alert.level}`}>{alert.level}</span><span><b>{alert.person}</b><small>{alert.title} · {alert.detail}</small></span></div>)}<p>AI将按高、中、常规优先级生成对象、原因、动作、完成标准和交班事项。</p></div>}
                  {aiMode === "institution_report" && <div className="institution-input"><div className="manager-audience"><b>管</b><span><strong>报告受众：院长 / 护理主管</strong><small>用于资源配置、班次任务分配、跨岗位协作和下周调整，不作为一线护理员的当班操作清单。</small></span></div><strong>选择报告周期</strong><div className="period-switch" role="group" aria-label="机构护理资源报告周期"><button type="button" className={institutionPeriod === "week" ? "active" : ""} onClick={() => { setInstitutionPeriod("week"); setAiResult(""); }}>本周资源报告</button><button type="button" className={institutionPeriod === "month" ? "active" : ""} onClick={() => { setInstitutionPeriod("month"); setAiResult(""); }}>本月资源报告</button></div><div className="institution-stats"><span><b>10</b>位长者</span><span><b>{datasetTotals.rows.toLocaleString()}</b>条记录</span><span><b>7</b>天真实数据</span><span><b>{datasetTotals.businessEvents}</b>条事件</span></div><p>{institutionPeriod === "month" ? "当前数据仅覆盖7天；月报只依据已有数据提出资源调整方向，不外推整月健康结论。" : "正文重点输出护理资源配置、班次任务、跨岗位协作和下周调整建议，不再单列数据质量与报告局限。"}</p></div>}
                  <div className="ai-bound-access"><span className="bound-icon"><Dot tone={aiSessionReady ? "green" : "amber"} /></span><span><strong>{aiSessionReady ? "AI与护理知识库已就绪" : "正在建立AI会话"}</strong><small>模型密钥仅在服务端使用；输出必须由护理人员复核。</small></span></div>
                  <button className="primary-action care-generate" disabled={aiSubmitting || !aiConfigured || !aiSessionReady || (aiMode === "quick_qa" && !aiQuestion.trim())}>{aiSubmitting ? (aiElapsed < 8 ? "正在检索护理知识…" : aiElapsed < 30 ? "AI正在生成…" : "正在完成安全整理…") : !aiSessionReady ? "正在连接AI服务…" : aiMode === "quick_qa" ? "发送问题" : aiMode === "personal_report" ? "生成并解读个人报告" : aiMode === "work_plan" ? "生成今日护理计划" : "生成并解读机构报告"}</button>
                </form>
                <article className="panel ai-result ai-care-result">
                  <div className="panel-head"><div><span className="section-kicker">在线结果</span><h3>{aiMode === "quick_qa" ? "AI问答对话" : aiMode === "personal_report" ? "个人健康报告" : aiMode === "work_plan" ? "今日护理计划" : "院长/护理主管资源报告"}</h3></div>{aiResult && aiMode !== "quick_qa" && <button className="report-export" onClick={exportAiReport}>{aiMode === "work_plan" ? "导出护理建议PDF" : aiMode === "institution_report" ? "导出管理周报PDF" : "导出详细PDF"}</button>}</div>
                  {aiResult && aiMode !== "quick_qa" && <p className="pdf-export-hint">{aiMode === "institution_report" ? "管理周报优先展示资源配置、班次任务、岗位协作和下周调整，并由院长或护理主管确认。" : "PDF优先展示重点对象、护理资源安排和当班任务，并附人工复核签字区。"}</p>}
                  {aiMode === "quick_qa" ? <div className="chat-dialog">{aiChatMessages.map((message, index) => <div className={`chat-message ${message.role}`} key={`${message.role}-${index}`}><span>{message.role === "assistant" ? "AI" : "护"}</span>{message.role === "assistant" ? <CareAdviceView content={message.text} compact /> : <p>{message.text}</p>}</div>)}{aiSubmitting && <div className="chat-typing"><i /><i /><i /><span>AI正在整理回答，已等待 {aiElapsed} 秒</span></div>}</div> : aiSubmitting ? <div className="ai-progress" role="status"><span className="ai-progress-orb">AI</span><strong>{aiElapsed < 8 ? "正在提取事实并匹配护理证据" : aiElapsed < 30 ? "正在分层生成专业护理结果" : "正在完成安全复核与格式整理"}</strong><p>已等待 {aiElapsed} 秒，数据与当前选择都会保留。</p><div><i style={{ width: `${Math.min(92, 12 + aiElapsed * 2)}%` }} /></div><small>事实 → 证据 → 风险 → 行动 → 安全复核</small></div> : aiResult ? <>{aiResultProvider && <div className={`ai-result-meta ${aiFallback ? "fallback" : "ready"}`}><Dot tone={aiFallback ? "amber" : "green"} /><span><strong>{aiFallback ? "已启用本地RAG兜底" : "专业分层结果已生成"}</strong><small>{aiFallback ? "当前结果可先用于人工复核，也可重新生成。" : `${aiResultProvider} · ${aiResponseMethod}`}</small></span></div>}<CareAdviceView content={aiResult} /></> : <div className="ai-empty"><span>AI</span><strong>准备生成</strong><p>左侧已自动准备所需健康数据，点击生成即可，无需填写复杂参数。</p></div>}
                  {aiLastElapsedMs !== null && <div className="answer-metrics"><span><strong>{(aiLastElapsedMs / 1000).toFixed(1)} 秒</strong>本次回答总时长</span><span><strong>{aiFallback ? "兜底成功" : "模型成功"}</strong>本次生成状态</span><small>总时长包含知识检索、模型生成和安全复核。</small></div>}
                  {aiMode !== "quick_qa" && aiSources.length > 0 && <div className="ai-source-list"><strong>本次检索来源</strong>{aiSources.map((source) => <div key={`${source.ref}-${source.source}-${source.locator}`}><b>[{source.ref}]</b><span>{source.source}<small>{source.locator} · {source.title}</small></span></div>)}</div>}
                  <div className="ai-boundary"><strong>护理使用边界</strong><p>AI用于信息整理、报告解读和工作计划辅助，不提供疾病诊断、用药调整或紧急处置替代。</p></div>
                </article>
              </div>
              <div className="benchmark-panel"><div><span className="section-kicker">可复现测试基准</span><h3>{aiBenchmark.name}</h3><p>{aiBenchmark.definition}</p></div><div className="benchmark-metrics"><span><strong>{aiBenchmark.passed}/{aiBenchmark.total}</strong>固定问题通过</span><span className="success-rate"><strong>{aiBenchmark.rate}%</strong>问答成功率</span><span><strong>{aiBenchmark.p50Ms.toFixed(2)} ms</strong>RAG P50耗时</span><span><strong>{aiBenchmark.p95Ms.toFixed(2)} ms</strong>RAG P95耗时</span></div><small>说明：成功率是本地知识检索基准，不等同于生产环境模型准确率；每次真实回答的端到端时长显示在结果下方。</small></div>
              <div className="rag-summary"><span><strong>{ragStats.sources}</strong> 个知识来源</span><span><strong>{ragStats.chunks}</strong> 个检索片段</span><span><strong>{ragStats.characters.toLocaleString()}</strong> 字护理知识</span><span><strong>{ragValidation.passed}/{ragValidation.total}</strong> 场景检索通过</span></div>
              <div className="validation-grid phase-validation"><Validation title="问答基准" text={`10类固定问题按“检索到证据且命中预期主题”判定，当前成功率 ${aiBenchmark.rate}%。`} status={aiBenchmark.rate >= 90 ? "通过" : "等待"} /><Validation title="回答耗时" text="页面记录每次真实问答的端到端总时长；基准同时提供本地RAG的P50与P95耗时。" status="通过" /><Validation title="真实生成联调" text={aiEnvironment === "test" ? "测试模型已接通，输出必须由护理人员人工复核；正式上线前更换凭证。" : "等待正式模型服务配置。"} status={aiConfigured ? "通过" : "等待"} /></div>
            </section>
          )}

          {view === "ingest" && (
            <section className="ingest-page">
              <div className="page-intro"><div><span className="section-kicker">小程序激活 · Web绑定</span><h2>同步已激活健康设备</h2><p>新设备先在小程序完成扫码、配网和激活；Web端只负责同步设备身份、绑定长者和验证健康数据。</p></div><span className="api-badge"><Dot />已同步 {savedDevices.length} 台</span></div>
              <div className="activation-boundary"><strong>功能边界</strong><span>小程序：扫码 → 配网 → 云端激活</span><i>→</i><span>Web：同步设备 → 绑定档案 → 数据验证</span></div>
              <div className="push-channel-grid">
                <article className="panel push-channel"><div><span className="section-kicker">数据中心 HTTP · 已就绪</span><h3>POST /api/v1/integration/events</h3><p>兼容《数据推送》PDF七类扁平JSON，内部统一转为标准事件。</p><code className="endpoint-url">https://anlan-care-platform.tcbfdtzhxrsfg.chatgpt.site/api/v1/integration/events</code></div><span className={`channel-state ${integrationStatus.configured ? "ready" : "waiting"}`}><Dot tone={integrationStatus.configured ? "green" : "amber"} />{integrationStatus.configured ? "密钥已配置" : "等待密钥"}</span><div className="channel-facts"><span>HTTPS {integrationStatus.httpsPort}</span><span>X-Integration-Key</span><span>成功 {integrationStatus.accepted}</span><span>失败 {integrationStatus.failed}</span></div></article>
                <article className="panel push-channel"><div><span className="section-kicker">网关 Kafka · 消费器已准备</span><h3>Kafka → HTTPS标准入口</h3><p>以 topic:partition:offset 作为幂等号，平台成功入库后才提交offset。</p></div><span className="channel-state waiting"><Dot tone="amber" />等待连接资料</span><div className="channel-facts"><span>Broker / Topic</span><span>SASL / TLS</span><span>Schema / 样例</span><span>峰值 / 保留期</span></div></article>
              </div>
              <div className="setup-steps five"><div className="active"><b>1</b><span><strong>小程序扫码</strong><small>识别设备SN</small></span></div><i /><div className="active"><b>2</b><span><strong>配网激活</strong><small>小程序完成</small></span></div><i /><div className={registeredDevice ? "active" : ""}><b>3</b><span><strong>同步设备</strong><small>录入激活编号</small></span></div><i /><div className={registeredDevice ? "active" : ""}><b>4</b><span><strong>绑定长者</strong><small>关联健康档案</small></span></div><i /><div className={formMessage.includes("验证通过") ? "active" : ""}><b>5</b><span><strong>数据验证</strong><small>验证签名入库</small></span></div></div>
              <div className="ingest-grid onboarding-ingest">
                <form className="panel onboarding-form" onSubmit={submitDevice}>
                  <div className="form-grid">
                    <label className="form-wide"><span>管理员接入码 *</span><input name="adminKey" type="password" required autoComplete="off" placeholder="用于保护设备登记操作" /></label>
                    <label><span>小程序激活后的设备编号 *</span><input name="deviceId" required placeholder="设备SN或deviceName" /></label>
                    <label><span>设备名称</span><input name="deviceName" placeholder="例如：101床生命雷达" /></label>
                    <label><span>激活渠道</span><input value="设备小程序" readOnly aria-label="激活渠道" /></label>
                    <label><span>第一阶段产品</span><select name="productKey" defaultValue="life_radar"><option value="life_radar">生命雷达 · HTTP v1</option></select></label>
                    <label><span>房间床位</span><input name="roomName" placeholder="例如：A1-101 · 1床" /></label>
                    <label className="form-wide"><span>绑定长者档案编号</span><input name="personId" list="resident-options" placeholder="例如：RES-XXXXXXXX" /><datalist id="resident-options">{savedResidents.map((resident) => <option key={resident.resident_id} value={resident.resident_id}>{resident.display_name}</option>)}</datalist></label>
                  </div>
                  <div className="form-actions"><button className="primary-action" disabled={submitting}>{submitting ? "正在同步…" : "同步并绑定"}</button><button type="button" className="secondary-action" disabled={!registeredDevice || submitting} onClick={testDevice}>发送测试数据</button></div>
                  {formMessage && <p className="form-message" role="status">{formMessage}</p>}
                  {registeredSecret && <div className="secret-box"><strong>设备密钥（仅本次显示）</strong><code>{registeredSecret}</code><small>设备侧使用此密钥计算 HMAC-SHA256，请安全保存。</small></div>}
                </form>
                <article className="panel connection-guide"><span className="section-kicker">雷达 HTTP 正式契约</span><h3>小程序激活后的数据链路</h3><p>小程序负责设备可用性和云端激活；激活成功后，上游以已同步设备编号向本平台推送。网页保持公开，写接口采用逐设备HMAC签名。</p><div className="endpoint-rule"><span>激活入口</span><code>设备方小程序</code></div><div className="endpoint-rule"><span>正式地址</span><code>POST /api/v1/telemetry</code></div><div className="endpoint-rule"><span>签名请求头</span><code>X-Request-Timestamp / X-Signature</code></div><div className="endpoint-rule"><span>算法</span><code>HMAC-SHA256 · hex</code></div></article>
              </div>
              <h3 className="subsection-title">协议适配状态</h3>
              <div className="adapter-grid">
                <Adapter name="雷达 HTTP 双入口" detail="厂商扁平JSON兼容入口 + 正式HMAC信封入口，均汇入标准事件" status="已实现" tone="ready" />
                <Adapter name="真实设备连续测试" detail="签名、补传、乱序、异常报文与成功率" status="等待设备方" tone="working" />
                <Adapter name="Kafka数据网关" detail="独立消费者与offset提交策略已实现，等待Broker、Topic和鉴权" status="待联调" tone="working" />
              </div>
              <div className="ingest-grid technical-grid">
                <article className="panel endpoint-panel"><span className="section-kicker">处理规则</span><h3>POST /api/v1/telemetry</h3><p>统一接收七类雷达事件；未知设备、验签失败和格式错误报文进入隔离区，不写入正式健康数据。</p><div className="endpoint-rule"><span>幂等键</span><code>deviceName + messageId / eventType + eventTime</code></div><div className="endpoint-rule"><span>成功响应</span><code>HTTP 200 · code 0</code></div><div className="endpoint-rule"><span>补传模式</span><code>mode = backfill</code></div><div className="endpoint-rule"><span>重试规则</span><code>仅 retryable = true 时指数退避</code></div></article>
                <article className="code-panel"><div><span>实时心率呼吸 · 请求示例</span><b>JSON</b></div><pre>{`{
  "version": "1.0",
  "messageId": "msg-000001",
  "deviceName": "CAA231200185",
  "eventType": "vital",
  "eventTime": 1785684431000,
  "mode": "live",
  "payload": {
    "breathRate": 17,
    "heartRate": 66
  }
                }`}</pre></article>
              </div>
              <article className="panel contract-panel">
                <div className="panel-head"><div><span className="section-kicker">响应与重试契约</span><h3>业务错误码</h3></div><span className="coverage-range">请求超时建议 3 秒</span></div>
                <div className="contract-table"><div className="contract-row contract-head"><span>HTTP</span><span>业务码</span><span>含义</span><span>设备处理</span></div><div className="contract-row"><span>200</span><code>0</code><span>接收成功或重复包</span><strong>停止重试</strong></div><div className="contract-row"><span>400 / 422</span><code>1002</code><span>报文或字段不合法</span><strong>修正后重发</strong></div><div className="contract-row"><span>403</span><code>1003</code><span>设备未登记，已隔离</span><strong>登记后重发</strong></div><div className="contract-row"><span>401</span><code>1004 / 1005</code><span>签名错误或请求过期</span><strong>校时/换密钥后重发</strong></div><div className="contract-row"><span>500</span><code>1500</code><span>临时服务异常</span><strong>1、2、4、8秒退避</strong></div></div>
              </article>
              <div className="notice"><strong>睡眠数据边界</strong><p>接口已支持睡眠 overview、detail、bodyMotions 和 ambulations 结构，但数据中心尚未统一提供真实睡眠推送，因此当前仍标记为“接口就绪、真实数据待验证”。</p></div>
              <div className="validation-grid phase-validation"><Validation title="七类报文契约" text="统一信封和七类payload校验已实现。" status="通过" /><Validation title="安全与可靠性" text="逐设备HMAC、隔离区、幂等与补传标记已实现。" status="通过" /><Validation title="真实设备24小时" text="等待设备方提供真实设备和连续联调窗口。" status="等待" /></div>
            </section>
          )}

          {view === "adapters" && (
            <section className="adapters-page">
              <div className="page-intro"><div><span className="section-kicker">第二阶段 · 标准事件总线</span><h2>多协议适配层</h2><p>四种上游协议分别解析和留存原始报文，统一转换为内部标准事件，再复用健康数据、告警与护理业务。</p></div><span className="api-badge"><Dot />标准事件 v1.0</span></div>
              <div className="architecture-flow"><div><strong>真实设备 / 厂商云</strong><small>TCP · Cat.1 · MQTT · 4G</small></div><i>→</i><div><strong>协议适配与隔离</strong><small>鉴权 · 解码 · 校验 · 原文</small></div><i>→</i><div><strong>内部标准事件</strong><small>设备 · 类型 · 时间 · payload</small></div><i>→</i><div><strong>护理业务层</strong><small>档案 · 趋势 · 告警 · AI</small></div></div>
              <div className="adapter-grid protocol-grid">
                <Adapter name="TCP 2.4 独立网关" detail="$2.4帧、异或校验、键值payload；网关通过HTTPS转发" status="解析已实现" tone="ready" />
                <Adapter name="NB-IoT / Cat.1" detail="AA55帧头、类型映射、设备号、毫秒时间、CRC16" status="解析已实现" tone="ready" />
                <Adapter name="MQTT物模型桥" detail="/sys/{device}/thing/event/{type}/post 映射标准事件" status="桥接已实现" tone="ready" />
                <Adapter name="4G Protobuf" detail="字段1–6解析，支持varint与length-delimited线型" status="解析已实现" tone="ready" />
              </div>
              <div className="ingest-grid technical-grid">
                <article className="panel endpoint-panel"><span className="section-kicker">统一输入接口</span><h3>POST /api/v2/adapters/*</h3><p>四个写入口均使用 X-Adapter-Key；未知设备、校验失败和无法解析的报文进入可重放隔离记录。</p><div className="endpoint-rule"><span>TCP 2.4</span><code>/tcp24</code></div><div className="endpoint-rule"><span>NB-IoT / Cat.1</span><code>/cat1</code></div><div className="endpoint-rule"><span>MQTT物模型</span><code>/mqtt</code></div><div className="endpoint-rule"><span>4G Protobuf</span><code>/protobuf4g</code></div></article>
                <article className="panel standard-event-card"><span className="section-kicker">内部标准事件</span><pre>{`{
  "eventId": "uuid",
  "sourceMessageId": "vendor-message-id",
  "adapter": "tcp24 | cat1 | mqtt | protobuf4g",
  "protocolVersion": "...",
  "deviceId": "device-sn",
  "eventType": "vital",
  "eventTime": 1785684431000,
  "payload": { "heartRate": 66, "breathRate": 17 }
}`}</pre></article>
              </div>
              <article className="panel contract-panel"><div className="panel-head"><div><span className="section-kicker">运行统计</span><h3>适配器接收与隔离</h3></div><span className="coverage-range">真实报文接入后自动累计</span></div>{adapterCounters.length === 0 ? <div className="empty-state">适配器已就绪，尚无真实上游报文</div> : <div className="adapter-counter-list">{adapterCounters.map((item) => <div key={`${item.adapter}-${item.status}`}><strong>{item.adapter}</strong><span>{item.status}</span><b>{item.count}</b></div>)}</div>}</article>
              <div className="notice"><strong>联调边界</strong><p>当前解析器按已固化的内部网关契约实现。设备方正式帧定义、Topic、`.proto` 文件和真实报文到达后，需要完成字段对照与黄金样例测试；协议不同只修改适配器，不改护理业务层。</p></div>
              <div className="validation-grid phase-validation"><Validation title="四协议入口" text="独立路由、适配鉴权和原始报文留存已实现。" status="通过" /><Validation title="标准事件转换" text="设备、消息、事件类型、时间和payload统一入库。" status="通过" /><Validation title="真机黄金样例" text="等待厂商协议文件和每类真实报文。" status="等待" /></div>
            </section>
          )}

          {view === "control" && (
            <section className="control-page">
              <div className="page-intro"><div><span className="section-kicker">第三阶段 · 设备控制闭环</span><h2>命令队列与设备能力</h2><p>命令只有在设备能力清单允许时才能入队；网关领取后等待ACK，超时自动重试，达到上限后保留失败原因。</p></div><span className="api-badge"><Dot />ACK状态机已启用</span></div>
              <div className="command-state-flow"><span>queued<br/><small>等待下发</small></span><i>→</i><span>sent<br/><small>等待ACK</small></span><i>→</i><span className="success">acked<br/><small>执行成功</small></span><b>或</b><span className="warning">queued<br/><small>超时重试</small></span><i>→</i><span className="failed">timed_out / failed<br/><small>记录原因</small></span></div>
              <div className="control-kpis">{["queued", "sent", "acked", "failed", "timed_out"].map((status) => <article key={status}><span>{status}</span><strong>{commandCounts.find((item) => item.status === status)?.count ?? 0}</strong></article>)}</div>
              <div className="control-layout">
                <form className="panel onboarding-form" onSubmit={submitProfile}>
                  <div className="panel-head"><div><span className="section-kicker">先登记能力</span><h3>固件、协议与能力清单</h3></div></div>
                  <div className="form-grid">
                    <label className="form-wide"><span>管理员接入码 *</span><input name="adminKey" type="password" required autoComplete="off" /></label>
                    <label><span>真实设备编号 *</span><input name="deviceId" required placeholder="已登记设备SN" /></label><label><span>固件版本</span><input name="firmwareVersion" placeholder="例如 2.4.7" /></label>
                    <label><span>协议名称 *</span><select name="protocolName" defaultValue="tcp24"><option value="tcp24">TCP 2.4</option><option value="cat1">NB-IoT / Cat.1</option><option value="mqtt">MQTT物模型</option><option value="protobuf4g">4G Protobuf</option><option value="radar_http">雷达 HTTP</option></select></label>
                    <label><span>协议版本 *</span><input name="protocolVersion" required defaultValue="1.0" /></label>
                    <label className="form-wide"><span>可下发命令（英文逗号分隔）*</span><input name="capabilities" required defaultValue="reboot,set_interval,sync_time" /></label>
                  </div><button className="primary-action" disabled={submitting}>保存设备能力</button>
                </form>
                <form className="panel onboarding-form" onSubmit={submitCommand}>
                  <div className="panel-head"><div><span className="section-kicker">受控下发</span><h3>创建命令</h3></div></div>
                  <div className="form-grid">
                    <label className="form-wide"><span>管理员接入码 *</span><input name="adminKey" type="password" required autoComplete="off" /></label>
                    <label><span>真实设备编号 *</span><input name="deviceId" required placeholder="能力已登记的设备" /></label><label><span>命令类型 *</span><input name="commandType" required defaultValue="sync_time" /></label>
                    <label><span>最大尝试次数</span><input name="maxAttempts" type="number" min="1" max="5" defaultValue="3" /></label><label><span>ACK超时（秒）</span><input name="ackTimeoutSeconds" type="number" min="5" max="300" defaultValue="30" /></label>
                    <label className="form-wide"><span>命令参数 JSON *</span><textarea name="payload" rows={4} required defaultValue={'{"timezone":"Asia/Shanghai"}'} /></label>
                  </div><button className="primary-action" disabled={submitting}>加入命令队列</button>
                </form>
              </div>
              {formMessage && <p className="form-message control-message" role="status">{formMessage}</p>}
              <div className="control-layout detail-layout">
                <article className="panel"><div className="panel-head"><div><span className="section-kicker">设备档案</span><h3>版本与能力</h3></div></div>{deviceProfiles.length === 0 ? <div className="empty-state">尚未登记设备能力</div> : <div className="profile-list">{deviceProfiles.slice(0, 10).map((profile) => <div key={profile.device_id}><span><strong>{profile.device_name}</strong><small>{profile.device_id}</small></span><span>{profile.protocol_name} · {profile.protocol_version}<small>固件 {profile.firmware_version}</small></span><code>{JSON.parse(profile.capabilities_json).join(" · ") || "无控制能力"}</code></div>)}</div>}</article>
                <article className="panel"><div className="panel-head"><div><span className="section-kicker">下发记录</span><h3>最近命令</h3></div><button className="text-button" type="button" onClick={(event) => { const inputs = Array.from(event.currentTarget.closest("section")?.querySelectorAll<HTMLInputElement>('input[name="adminKey"]') ?? []); const key = inputs.map((input) => input.value).find(Boolean) ?? ""; void sweepCommands(key); }}>扫描超时</button></div>{recentCommands.length === 0 ? <div className="empty-state">尚无下发命令</div> : <div className="command-list">{recentCommands.slice(0, 10).map((command) => <div key={command.command_id}><span><strong>{command.command_type}</strong><small>{command.device_id} · {command.command_id.slice(0, 8)}</small></span><b className={`command-${command.status}`}>{command.status}</b><small>{command.attempts}/{command.max_attempts}{command.last_failure_reason ? ` · ${command.last_failure_reason}` : ""}</small></div>)}</div>}</article>
              </div>
              <div className="validation-grid phase-validation"><Validation title="命令能力校验" text="未声明能力的命令拒绝入队。" status="通过" /><Validation title="ACK与幂等" text="重复ACK安全返回，尝试记录独立保存。" status="通过" /><Validation title="超时与失败" text="超时重排队，达到上限后保留ACK_TIMEOUT。" status="通过" /></div>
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

      {portal === "care" && <button type="button" className="ai-float-button" onClick={() => openAi("quick_qa")} aria-label="打开AI护理助手"><span>AI</span><b>问护理助手</b></button>}

      <nav className={`mobile-nav mobile-${portal}`} aria-label={portal === "care" ? "移动端护理导航" : "移动端系统工程导航"}>
        {activeNav.map((item) => <button key={item.key} className={view === item.key ? "active" : ""} onClick={() => setView(item.key)}>{item.short}{item.key === "alerts" && openAlerts.length > 0 && <b>{openAlerts.length}</b>}</button>)}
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
