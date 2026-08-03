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

export const deviceProfiles = sqliteTable("device_profiles", {
  deviceId: text("device_id").primaryKey(), firmwareVersion: text("firmware_version").notNull().default("unknown"),
  protocolName: text("protocol_name").notNull().default("radar_http"), protocolVersion: text("protocol_version").notNull().default("1.0"),
  capabilitiesJson: text("capabilities_json").notNull().default("[]"), updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const adapterMessages = sqliteTable("adapter_messages", {
  id: integer("id").primaryKey({ autoIncrement: true }), adapter: text("adapter").notNull(),
  sourceMessageId: text("source_message_id").notNull(), deviceId: text("device_id"), rawEncoding: text("raw_encoding").notNull(),
  rawPayload: text("raw_payload").notNull(), normalizedJson: text("normalized_json"), status: text("status").notNull(),
  failureReason: text("failure_reason"), receivedAt: text("received_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [uniqueIndex("uq_adapter_source_message").on(table.adapter, table.sourceMessageId), index("idx_adapter_status_received").on(table.status, table.receivedAt)]);

export const standardEvents = sqliteTable("standard_events", {
  eventId: text("event_id").primaryKey(), sourceMessageId: text("source_message_id").notNull(), adapter: text("adapter").notNull(),
  deviceId: text("device_id").notNull(), eventType: text("event_type").notNull(), eventTime: integer("event_time").notNull(),
  protocolVersion: text("protocol_version").notNull(), payloadJson: text("payload_json").notNull(),
  orderStatus: text("order_status").notNull().default("normal"), receivedAt: text("received_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [uniqueIndex("uq_standard_device_source").on(table.deviceId, table.sourceMessageId), index("idx_standard_device_time").on(table.deviceId, table.eventTime)]);

export const deviceCommands = sqliteTable("device_commands", {
  commandId: text("command_id").primaryKey(), deviceId: text("device_id").notNull(), commandType: text("command_type").notNull(),
  payloadJson: text("payload_json").notNull(), status: text("status").notNull().default("queued"), attempts: integer("attempts").notNull().default(0),
  maxAttempts: integer("max_attempts").notNull().default(3), ackTimeoutSeconds: integer("ack_timeout_seconds").notNull().default(30),
  ackDeadline: integer("ack_deadline"), lastFailureReason: text("last_failure_reason"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`), updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [index("idx_commands_device_status").on(table.deviceId, table.status), index("idx_commands_status_deadline").on(table.status, table.ackDeadline)]);

export const commandAttempts = sqliteTable("command_attempts", {
  id: integer("id").primaryKey({ autoIncrement: true }), commandId: text("command_id").notNull(), attemptNo: integer("attempt_no").notNull(),
  adapter: text("adapter").notNull(), status: text("status").notNull(), failureReason: text("failure_reason"), sentAt: integer("sent_at").notNull(), ackedAt: integer("acked_at"),
}, (table) => [uniqueIndex("uq_command_attempt").on(table.commandId, table.attemptNo)]);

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
