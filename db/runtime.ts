import { env } from "cloudflare:workers";

const historicalResidents = [
  ["BASE-01", "长者 01", "A1", "101床", "CAA241100587"],
  ["BASE-02", "长者 02", "A1", "102床", "CAA241100690"],
  ["BASE-03", "长者 03", "A1", "103床", "CAA241100708"],
  ["BASE-04", "长者 04", "A2", "101床", "CAA241100716"],
  ["BASE-05", "长者 05", "A2", "102床", "CAA241100756"],
  ["BASE-06", "长者 06", "A2", "103床", "CAA241100774"],
  ["BASE-07", "长者 07", "B3", "101床", "CAA241100810"],
  ["BASE-08", "长者 08", "B3", "102床", "CAA241100851"],
  ["BASE-09", "长者 09", "B3", "103床", "CAA241100882"],
  ["BASE-10", "长者 10", "B4", "101床", "CAA241100914"],
] as const;

export async function ensureOperationalSchema() {
  const db = env.DB;
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS residents (
      resident_id TEXT PRIMARY KEY, display_name TEXT NOT NULL, sex TEXT,
      birth_year INTEGER, room_name TEXT NOT NULL, bed_name TEXT NOT NULL,
      care_level TEXT NOT NULL DEFAULT '常规护理', emergency_contact TEXT,
      notes TEXT, status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_residents_status_room ON residents(status, room_name)"),
    db.prepare(`CREATE TABLE IF NOT EXISTS devices (
      device_id TEXT PRIMARY KEY, device_name TEXT NOT NULL, product_key TEXT NOT NULL DEFAULT 'life_radar',
      status INTEGER NOT NULL DEFAULT 0, person_id TEXT, room_name TEXT, last_seen_at INTEGER,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_devices_person_id ON devices(person_id)"),
    db.prepare(`CREATE TABLE IF NOT EXISTS device_profiles (
      device_id TEXT PRIMARY KEY, firmware_version TEXT NOT NULL DEFAULT 'unknown', protocol_name TEXT NOT NULL DEFAULT 'radar_http',
      protocol_version TEXT NOT NULL DEFAULT '1.0', capabilities_json TEXT NOT NULL DEFAULT '[]', updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS adapter_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT, adapter TEXT NOT NULL, source_message_id TEXT NOT NULL, device_id TEXT,
      raw_encoding TEXT NOT NULL, raw_payload TEXT NOT NULL, normalized_json TEXT, status TEXT NOT NULL,
      failure_reason TEXT, received_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`),
    db.prepare("CREATE UNIQUE INDEX IF NOT EXISTS uq_adapter_source_message ON adapter_messages(adapter, source_message_id)"),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_adapter_status_received ON adapter_messages(status, received_at)"),
    db.prepare(`CREATE TABLE IF NOT EXISTS standard_events (
      event_id TEXT PRIMARY KEY, source_message_id TEXT NOT NULL, adapter TEXT NOT NULL, device_id TEXT NOT NULL,
      event_type TEXT NOT NULL, event_time INTEGER NOT NULL, protocol_version TEXT NOT NULL, payload_json TEXT NOT NULL,
      order_status TEXT NOT NULL DEFAULT 'normal', received_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`),
    db.prepare("CREATE UNIQUE INDEX IF NOT EXISTS uq_standard_device_source ON standard_events(device_id, source_message_id)"),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_standard_device_time ON standard_events(device_id, event_time)"),
    db.prepare(`CREATE TABLE IF NOT EXISTS device_commands (
      command_id TEXT PRIMARY KEY, device_id TEXT NOT NULL, command_type TEXT NOT NULL, payload_json TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'queued', attempts INTEGER NOT NULL DEFAULT 0, max_attempts INTEGER NOT NULL DEFAULT 3,
      ack_timeout_seconds INTEGER NOT NULL DEFAULT 30, ack_deadline INTEGER, last_failure_reason TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_commands_device_status ON device_commands(device_id, status)"),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_commands_status_deadline ON device_commands(status, ack_deadline)"),
    db.prepare(`CREATE TABLE IF NOT EXISTS command_attempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT, command_id TEXT NOT NULL, attempt_no INTEGER NOT NULL,
      adapter TEXT NOT NULL, status TEXT NOT NULL, failure_reason TEXT, sent_at INTEGER NOT NULL, acked_at INTEGER
    )`),
    db.prepare("CREATE UNIQUE INDEX IF NOT EXISTS uq_command_attempt ON command_attempts(command_id, attempt_no)"),
    db.prepare(`CREATE TABLE IF NOT EXISTS telemetry (
      id INTEGER PRIMARY KEY AUTOINCREMENT, device_id TEXT NOT NULL, data_type TEXT NOT NULL,
      event_time INTEGER NOT NULL, heart_rate INTEGER, breath_rate INTEGER, numeric_value INTEGER,
      status_code INTEGER, raw_json TEXT NOT NULL, received_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`),
    db.prepare("CREATE UNIQUE INDEX IF NOT EXISTS uq_telemetry_device_type_time ON telemetry(device_id, data_type, event_time)"),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_telemetry_device_time ON telemetry(device_id, event_time)"),
    db.prepare(`CREATE TABLE IF NOT EXISTS telemetry_v1 (
      id INTEGER PRIMARY KEY AUTOINCREMENT, message_id TEXT NOT NULL, device_id TEXT NOT NULL,
      protocol_version TEXT NOT NULL DEFAULT '1.0', event_type TEXT NOT NULL, event_time INTEGER NOT NULL,
      request_time INTEGER NOT NULL, transfer_mode TEXT NOT NULL DEFAULT 'live', order_status TEXT NOT NULL DEFAULT 'normal',
      payload_json TEXT NOT NULL, raw_json TEXT NOT NULL, received_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`),
    db.prepare("CREATE UNIQUE INDEX IF NOT EXISTS uq_telemetry_v1_device_message ON telemetry_v1(device_id, message_id)"),
    db.prepare("CREATE UNIQUE INDEX IF NOT EXISTS uq_telemetry_v1_device_type_time ON telemetry_v1(device_id, event_type, event_time)"),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_telemetry_v1_device_time ON telemetry_v1(device_id, event_time)"),
    db.prepare(`CREATE TABLE IF NOT EXISTS ingest_quarantine (
      id INTEGER PRIMARY KEY AUTOINCREMENT, message_id TEXT, claimed_device_id TEXT, event_type TEXT,
      event_time INTEGER, reason_code TEXT NOT NULL, reason_detail TEXT NOT NULL, raw_json TEXT NOT NULL,
      replay_status TEXT NOT NULL DEFAULT 'pending', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_quarantine_status_time ON ingest_quarantine(replay_status, created_at)"),
    db.prepare(`CREATE TABLE IF NOT EXISTS alerts (
      id INTEGER PRIMARY KEY AUTOINCREMENT, device_id TEXT NOT NULL, alert_type TEXT NOT NULL,
      level TEXT NOT NULL, title TEXT NOT NULL, detail TEXT NOT NULL, event_time INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'open', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_alerts_status_time ON alerts(status, event_time)"),
  ]);
  await db.batch(historicalResidents.flatMap(([residentId, displayName, roomName, bedName, deviceId]) => [
    db.prepare(`INSERT OR IGNORE INTO residents(resident_id, display_name, room_name, bed_name, care_level, notes)
      VALUES(?, ?, ?, ?, '常规护理', '来源：2026-07-26至2026-08-02脱敏历史数据基线')`)
      .bind(residentId, displayName, roomName, bedName),
    db.prepare(`INSERT OR IGNORE INTO devices(device_id, device_name, product_key, status, person_id, room_name)
      VALUES(?, ?, 'life_radar', 0, ?, ?)`)
      .bind(deviceId, `雷达-${deviceId.slice(-3)}`, residentId, `${roomName} · ${bedName}`),
    db.prepare(`INSERT OR IGNORE INTO device_profiles(device_id, firmware_version, protocol_name, protocol_version, capabilities_json)
      VALUES(?, 'unknown', 'radar_http', 'pdf-v0.5', ?)`)
      .bind(deviceId, JSON.stringify(["status", "vital", "fall", "activity", "outbed", "movement", "sleep"])),
  ]));
  return db;
}
