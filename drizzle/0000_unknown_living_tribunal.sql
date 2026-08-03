CREATE TABLE `alerts` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`device_id` text NOT NULL,
	`alert_type` text NOT NULL,
	`level` text NOT NULL,
	`title` text NOT NULL,
	`detail` text NOT NULL,
	`event_time` integer NOT NULL,
	`status` text DEFAULT 'open' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_alerts_status_time` ON `alerts` (`status`,`event_time`);--> statement-breakpoint
CREATE TABLE `devices` (
	`device_id` text PRIMARY KEY NOT NULL,
	`device_name` text NOT NULL,
	`product_key` text DEFAULT 'life_radar' NOT NULL,
	`status` integer DEFAULT 0 NOT NULL,
	`person_id` text,
	`room_name` text,
	`last_seen_at` integer,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE `telemetry` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`device_id` text NOT NULL,
	`data_type` text NOT NULL,
	`event_time` integer NOT NULL,
	`heart_rate` integer,
	`breath_rate` integer,
	`numeric_value` integer,
	`status_code` integer,
	`raw_json` text NOT NULL,
	`received_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_telemetry_device_type_time` ON `telemetry` (`device_id`,`data_type`,`event_time`);--> statement-breakpoint
CREATE INDEX `idx_telemetry_device_time` ON `telemetry` (`device_id`,`event_time`);