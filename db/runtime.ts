import { env } from "cloudflare:workers";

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
  return db;
}
