import { baselineAlerts, dailyBaseline, datasetTotals, devices as baselineDevices, type Device } from "../../../../baseline";
import { ensureOperationalSchema } from "../../../../../db/runtime";

type EventRow = { device_id: string; event_type: string; event_time: number; payload_json: string };
type DeviceRow = { device_id: string; status: number; person_id: string | null; room_name: string | null; last_seen_at: number | null; display_name: string | null; resident_room: string | null; bed_name: string | null };
type AlertRow = { id: number; device_id: string; level: string; title: string; detail: string; event_time: number; display_name: string | null };
type DailyRow = { day: string; vital_records: number; heart_avg: number | null; breath_avg: number | null; movement_events: number; in_bed_events: number; bed_events: number; sleep_segments: number; events: number };

const formatter = new Intl.DateTimeFormat("zh-CN", { timeZone: "Asia/Shanghai", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false });

function maskedDeviceId(deviceId: string) {
  return deviceId.length > 6 ? `${deviceId.slice(0, 7)}••${deviceId.slice(-3)}` : deviceId;
}

function formatTime(value: number | null) {
  if (!value) return "等待实时数据";
  return formatter.format(new Date(value)).replaceAll("/", "-").replace(",", "");
}

function safePayload(row?: EventRow) {
  if (!row) return {} as Record<string, unknown>;
  try { return JSON.parse(row.payload_json) as Record<string, unknown>; } catch { return {}; }
}

export async function GET() {
  const db = await ensureOperationalSchema();
  const [eventsResult, devicesResult, alertsResult, dailyResult, eventCount] = await Promise.all([
    db.prepare(`SELECT device_id, event_type, event_time, payload_json FROM telemetry_v1
      ORDER BY event_time DESC, id DESC LIMIT 10000`).all<EventRow>(),
    db.prepare(`SELECT d.device_id, d.status, d.person_id, d.room_name, d.last_seen_at,
      r.display_name, r.room_name AS resident_room, r.bed_name
      FROM devices d LEFT JOIN residents r ON r.resident_id = d.person_id
      ORDER BY COALESCE(r.room_name, d.room_name), r.bed_name, d.device_id`).all<DeviceRow>(),
    db.prepare(`SELECT a.id, a.device_id, a.level, a.title, a.detail, a.event_time, r.display_name
      FROM alerts a LEFT JOIN devices d ON d.device_id = a.device_id LEFT JOIN residents r ON r.resident_id = d.person_id
      WHERE a.status = 'open' ORDER BY a.event_time DESC LIMIT 100`).all<AlertRow>(),
    db.prepare(`SELECT strftime('%Y-%m-%d', event_time / 1000, 'unixepoch', '+8 hours') AS day,
      SUM(CASE WHEN event_type = 'vital' THEN 1 ELSE 0 END) AS vital_records,
      AVG(CASE WHEN event_type = 'vital' THEN json_extract(payload_json, '$.heartRate') END) AS heart_avg,
      AVG(CASE WHEN event_type = 'vital' THEN json_extract(payload_json, '$.breathRate') END) AS breath_avg,
      SUM(CASE WHEN event_type IN ('movement', 'activity') THEN 1 ELSE 0 END) AS movement_events,
      SUM(CASE WHEN event_type = 'outbed' AND json_extract(payload_json, '$.outbed') = 3 THEN 1 ELSE 0 END) AS in_bed_events,
      SUM(CASE WHEN event_type = 'outbed' THEN 1 ELSE 0 END) AS bed_events,
      SUM(CASE WHEN event_type = 'sleep' THEN 1 ELSE 0 END) AS sleep_segments,
      COUNT(*) AS events
      FROM telemetry_v1 GROUP BY day ORDER BY day DESC LIMIT 14`).all<DailyRow>(),
    db.prepare("SELECT COUNT(*) AS count FROM telemetry_v1").first<{ count: number }>(),
  ]);
  const eventRows = eventsResult.results as EventRow[];
  const deviceRows = devicesResult.results as DeviceRow[];
  const alertRows = alertsResult.results as AlertRow[];
  const dailyRows = dailyResult.results as DailyRow[];

  const latest = new Map<string, EventRow>();
  for (const row of eventRows) {
    const key = `${row.device_id}:${row.event_type}`;
    if (!latest.has(key)) latest.set(key, row);
  }
  const rowByDevice = new Map(deviceRows.map((row) => [row.device_id, row]));
  const baselineBySuffix = new Map(baselineDevices.map((item) => [item.id.slice(-3), item]));

  const devices: Device[] = deviceRows.map((row) => {
    const baseline = baselineBySuffix.get(row.device_id.slice(-3));
    const vital = safePayload(latest.get(`${row.device_id}:vital`));
    const bed = safePayload(latest.get(`${row.device_id}:outbed`));
    const bedCode = typeof bed.outbed === "number" ? bed.outbed : null;
    const fallback: Device = baseline ?? {
      id: maskedDeviceId(row.device_id), person: row.display_name || `未绑定设备 ${row.device_id.slice(-4)}`,
      room: row.room_name || "床位待绑定", heart: 0, breath: 0, bed: "离床", status: "离线",
      quality: 0, records: 0, lastSeen: "等待实时数据", sleepStart: "—", sleepEnd: "—", sleepMinutes: 0,
    };
    return {
      ...fallback,
      id: maskedDeviceId(row.device_id),
      person: row.display_name || fallback.person,
      room: row.resident_room && row.bed_name ? `${row.resident_room} · ${row.bed_name}` : row.room_name || fallback.room,
      heart: typeof vital.heartRate === "number" ? Math.round(vital.heartRate) : fallback.heart,
      breath: typeof vital.breathRate === "number" ? Math.round(vital.breathRate) : fallback.breath,
      bed: bedCode === null ? fallback.bed : [1, 2, 4].includes(bedCode) ? "离床" : bedCode === 3 ? "在床" : fallback.bed,
      status: row.last_seen_at ? (row.status === 1 ? "在线" : "离线") : fallback.status,
      records: fallback.records + eventRows.filter((item) => item.device_id === row.device_id).length,
      lastSeen: row.last_seen_at ? formatTime(row.last_seen_at) : fallback.lastSeen,
    };
  });

  const realtimeAlerts = alertRows.map((item) => ({
    id: 1_000_000 + item.id,
    level: item.level === "critical" || item.level === "high" ? "高" : item.level === "medium" ? "中" : "低",
    title: item.title,
    person: item.display_name || baselineBySuffix.get(item.device_id.slice(-3))?.person || `设备 ${item.device_id.slice(-4)}`,
    time: formatTime(item.event_time),
    detail: item.detail,
    source: "实时设备",
  }));

  const realtimeDaily = dailyRows.reverse().map((item) => ({
    date: item.day.slice(5), vitalRecords: item.vital_records, heartAvg: Number((item.heart_avg ?? 0).toFixed(1)),
    breathAvg: Number((item.breath_avg ?? 0).toFixed(1)), sbpAvg: 0, dbpAvg: 0,
    movementEvents: item.movement_events, inBedRatio: item.bed_events ? Number((item.in_bed_events / item.bed_events * 100).toFixed(1)) : 0,
    sleepSegments: item.sleep_segments, events: item.events,
  }));
  const realtimeDays = new Set(realtimeDaily.map((item) => item.date));
  const mergedDaily = [...dailyBaseline.filter((item) => !realtimeDays.has(item.date)), ...realtimeDaily].slice(-14);
  const latestEventAt = eventRows[0]?.event_time ?? null;

  return Response.json({ code: 0, msg: "", data: {
    devices: devices.length ? devices : baselineDevices,
    alerts: [...realtimeAlerts, ...baselineAlerts],
    dailyBaseline: mergedDaily,
    datasetTotals: { ...datasetTotals, rows: datasetTotals.rows + (eventCount?.count ?? 0), devices: Math.max(datasetTotals.devices, rowByDevice.size), liveEvents: eventCount?.count ?? 0 },
    live: { connected: Boolean(latestEventAt), latestEventAt, latestEventTime: formatTime(latestEventAt), historicalRows: datasetTotals.rows, realtimeRows: eventCount?.count ?? 0 },
  } });
}
