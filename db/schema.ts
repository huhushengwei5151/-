import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const residents = sqliteTable("residents", {
  residentId: text("resident_id").primaryKey(),
  displayName: text("display_name").notNull(),
  sex: text("sex"),
  birthYear: integer("birth_year"),
  roomName: text("room_name").notNull(),
  bedName: text("bed_name").notNull(),
  careLevel: text("care_level").notNull().default("常规护理"),
  emergencyContact: text("emergency_contact"),
  notes: text("notes"),
  status: text("status").notNull().default("active"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  index("idx_residents_status_room").on(table.status, table.roomName),
]);

export const devices = sqliteTable("devices", {
  deviceId: text("device_id").primaryKey(),
  deviceName: text("device_name").notNull(),
  productKey: text("product_key").notNull().default("life_radar"),
  status: integer("status").notNull().default(0),
  personId: text("person_id"),
  roomName: text("room_name"),
  lastSeenAt: integer("last_seen_at"),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  index("idx_devices_person_id").on(table.personId),
]);

export const telemetry = sqliteTable("telemetry", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  deviceId: text("device_id").notNull(),
  dataType: text("data_type").notNull(),
  eventTime: integer("event_time").notNull(),
  heartRate: integer("heart_rate"),
  breathRate: integer("breath_rate"),
  numericValue: integer("numeric_value"),
  statusCode: integer("status_code"),
  rawJson: text("raw_json").notNull(),
  receivedAt: text("received_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  uniqueIndex("uq_telemetry_device_type_time").on(table.deviceId, table.dataType, table.eventTime),
  index("idx_telemetry_device_time").on(table.deviceId, table.eventTime),
]);

export const telemetryV1 = sqliteTable("telemetry_v1", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  messageId: text("message_id").notNull(),
  deviceId: text("device_id").notNull(),
  protocolVersion: text("protocol_version").notNull().default("1.0"),
  eventType: text("event_type").notNull(),
  eventTime: integer("event_time").notNull(),
  requestTime: integer("request_time").notNull(),
  transferMode: text("transfer_mode").notNull().default("live"),
  orderStatus: text("order_status").notNull().default("normal"),
  payloadJson: text("payload_json").notNull(),
  rawJson: text("raw_json").notNull(),
  receivedAt: text("received_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  uniqueIndex("uq_telemetry_v1_device_message").on(table.deviceId, table.messageId),
  uniqueIndex("uq_telemetry_v1_device_type_time").on(table.deviceId, table.eventType, table.eventTime),
  index("idx_telemetry_v1_device_time").on(table.deviceId, table.eventTime),
]);

export const ingestQuarantine = sqliteTable("ingest_quarantine", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  messageId: text("message_id"),
  claimedDeviceId: text("claimed_device_id"),
  eventType: text("event_type"),
  eventTime: integer("event_time"),
  reasonCode: text("reason_code").notNull(),
  reasonDetail: text("reason_detail").notNull(),
  rawJson: text("raw_json").notNull(),
  replayStatus: text("replay_status").notNull().default("pending"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  index("idx_quarantine_status_time").on(table.replayStatus, table.createdAt),
]);

export const alerts = sqliteTable("alerts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  deviceId: text("device_id").notNull(),
  alertType: text("alert_type").notNull(),
  level: text("level").notNull(),
  title: text("title").notNull(),
  detail: text("detail").notNull(),
  eventTime: integer("event_time").notNull(),
  status: text("status").notNull().default("open"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  index("idx_alerts_status_time").on(table.status, table.eventTime),
]);
