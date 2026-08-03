import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const devices = sqliteTable("devices", {
  deviceId: text("device_id").primaryKey(),
  deviceName: text("device_name").notNull(),
  productKey: text("product_key").notNull().default("life_radar"),
  status: integer("status").notNull().default(0),
  personId: text("person_id"),
  roomName: text("room_name"),
  lastSeenAt: integer("last_seen_at"),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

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
