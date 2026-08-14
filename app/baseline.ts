export type Device = {
  id: string;
  person: string;
  room: string;
  heart: number;
  breath: number;
  bed: "在床" | "离床";
  status: "在线" | "离线";
  quality: number;
  records: number;
  lastSeen: string;
  sleepStart: string;
  sleepEnd: string;
  sleepMinutes: number;
};

export type DailyBaseline = {
  date: string;
  vitalRecords: number;
  heartAvg: number;
  breathAvg: number;
  sbpAvg: number;
  dbpAvg: number;
  movementEvents: number;
  inBedRatio: number;
  sleepSegments: number;
  events: number;
};

export type DatasetTotals = typeof datasetTotals;

export type BaselineAlert = {
  id: number;
  level: string;
  title: string;
  person: string;
  time: string;
  detail: string;
};

export const devices: Device[] = [
  { id: "CAA2411••587", person: "长者 01", room: "A1 · 101床", heart: 65, breath: 16, bed: "离床", status: "在线", quality: 75, records: 7542, lastSeen: "08-02 18:07", sleepStart: "22:55", sleepEnd: "04:20", sleepMinutes: 325 },
  { id: "CAA2411••690", person: "长者 02", room: "A1 · 102床", heart: 63, breath: 15, bed: "离床", status: "在线", quality: 55, records: 5577, lastSeen: "08-02 16:40", sleepStart: "20:51", sleepEnd: "03:32", sleepMinutes: 402 },
  { id: "CAA2411••708", person: "长者 03", room: "A1 · 103床", heart: 62, breath: 14, bed: "离床", status: "在线", quality: 71, records: 7125, lastSeen: "08-02 18:07", sleepStart: "20:58", sleepEnd: "05:40", sleepMinutes: 523 },
  { id: "CAA2411••716", person: "长者 04", room: "A2 · 101床", heart: 63, breath: 14, bed: "离床", status: "在线", quality: 70, records: 7086, lastSeen: "08-02 18:06", sleepStart: "19:31", sleepEnd: "06:02", sleepMinutes: 631 },
  { id: "CAA2411••756", person: "长者 05", room: "A2 · 102床", heart: 76, breath: 18, bed: "离床", status: "在线", quality: 48, records: 4819, lastSeen: "08-02 14:29", sleepStart: "22:17", sleepEnd: "05:33", sleepMinutes: 435 },
  { id: "CAA2411••774", person: "长者 06", room: "A2 · 103床", heart: 64, breath: 19, bed: "在床", status: "在线", quality: 70, records: 7065, lastSeen: "08-02 18:07", sleepStart: "00:47", sleepEnd: "06:13", sleepMinutes: 326 },
  { id: "CAA2411••810", person: "长者 07", room: "B3 · 101床", heart: 67, breath: 14, bed: "离床", status: "在线", quality: 79, records: 7995, lastSeen: "08-02 18:07", sleepStart: "20:30", sleepEnd: "06:34", sleepMinutes: 604 },
  { id: "CAA2411••851", person: "长者 08", room: "B3 · 102床", heart: 61, breath: 14, bed: "离床", status: "在线", quality: 64, records: 6475, lastSeen: "08-02 17:48", sleepStart: "20:00", sleepEnd: "05:45", sleepMinutes: 585 },
  { id: "CAA2411••882", person: "长者 09", room: "B3 · 103床", heart: 55, breath: 12, bed: "在床", status: "在线", quality: 99, records: 9992, lastSeen: "08-02 18:07", sleepStart: "20:12", sleepEnd: "05:03", sleepMinutes: 531 },
  { id: "CAA2411••914", person: "长者 10", room: "B4 · 101床", heart: 84, breath: 13, bed: "离床", status: "在线", quality: 46, records: 4626, lastSeen: "08-02 17:55", sleepStart: "23:16", sleepEnd: "06:11", sleepMinutes: 415 },
];

export const dailyBaseline = [
  { date: "07-27", vitalRecords: 10191, heartAvg: 63.3, breathAvg: 16.2, sbpAvg: 121.4, dbpAvg: 72.4, movementEvents: 4120, inBedRatio: 60.2, sleepSegments: 193, events: 11 },
  { date: "07-28", vitalRecords: 10070, heartAvg: 62.7, breathAvg: 16.3, sbpAvg: 121.1, dbpAvg: 72.2, movementEvents: 4568, inBedRatio: 61.3, sleepSegments: 127, events: 7 },
  { date: "07-29", vitalRecords: 9639, heartAvg: 63.5, breathAvg: 16.5, sbpAvg: 120.7, dbpAvg: 71.8, movementEvents: 3941, inBedRatio: 55.6, sleepSegments: 153, events: 6 },
  { date: "07-30", vitalRecords: 9533, heartAvg: 62.6, breathAvg: 16.4, sbpAvg: 121.1, dbpAvg: 72.1, movementEvents: 4018, inBedRatio: 55.8, sleepSegments: 128, events: 6 },
  { date: "07-31", vitalRecords: 9472, heartAvg: 62.9, breathAvg: 16.7, sbpAvg: 119.1, dbpAvg: 71.2, movementEvents: 3168, inBedRatio: 65.8, sleepSegments: 159, events: 3 },
  { date: "08-01", vitalRecords: 9507, heartAvg: 62.0, breathAvg: 16.4, sbpAvg: 121.1, dbpAvg: 72.3, movementEvents: 3445, inBedRatio: 54.6, sleepSegments: 169, events: 9 },
  { date: "08-02", vitalRecords: 7137, heartAvg: 62.8, breathAvg: 16.3, sbpAvg: 120.7, dbpAvg: 71.8, movementEvents: 2618, inBedRatio: 55.5, sleepSegments: 112, events: 7 },
];

export const datasetTotals = {
  rows: 342793,
  schemaTables: 141,
  populatedTables: 33,
  devices: 10,
  people: 10,
  vitalRecords: 68302,
  bloodPressureRecords: 110297,
  bedStateRecords: 74781,
  movementRecords: 31485,
  sleepSegments: 1098,
  sleepWakeEvents: 133,
  businessEvents: 53,
};

export const baselineAlerts = [
  { id: 1, level: "高", title: "呼吸率低值记录", person: "长者 03", time: "08-02 16:20", detail: "呼吸率 7 次/分，低于统一参考下限 8 次/分" },
  { id: 2, level: "中", title: "心率连续低值", person: "长者 07", time: "08-01 05:02", detail: "连续两分钟心率 44 次/分，低于参考下限 45" },
  { id: 3, level: "中", title: "数据完整性偏低", person: "长者 10", time: "08-02 17:55", detail: "7天分钟记录完整率 46%，需检查安装环境与断传" },
];
