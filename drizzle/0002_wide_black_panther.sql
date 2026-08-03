CREATE TABLE `ingest_quarantine` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`message_id` text,
	`claimed_device_id` text,
	`event_type` text,
	`event_time` integer,
	`reason_code` text NOT NULL,
	`reason_detail` text NOT NULL,
	`raw_json` text NOT NULL,
	`replay_status` text DEFAULT 'pending' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_quarantine_status_time` ON `ingest_quarantine` (`replay_status`,`created_at`);--> statement-breakpoint
CREATE TABLE `telemetry_v1` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`message_id` text NOT NULL,
	`device_id` text NOT NULL,
	`protocol_version` text DEFAULT '1.0' NOT NULL,
	`event_type` text NOT NULL,
	`event_time` integer NOT NULL,
	`request_time` integer NOT NULL,
	`transfer_mode` text DEFAULT 'live' NOT NULL,
	`order_status` text DEFAULT 'normal' NOT NULL,
	`payload_json` text NOT NULL,
	`raw_json` text NOT NULL,
	`received_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_telemetry_v1_device_message` ON `telemetry_v1` (`device_id`,`message_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `uq_telemetry_v1_device_type_time` ON `telemetry_v1` (`device_id`,`event_type`,`event_time`);--> statement-breakpoint
CREATE INDEX `idx_telemetry_v1_device_time` ON `telemetry_v1` (`device_id`,`event_time`);--> statement-breakpoint
PRAGMA optimize;
