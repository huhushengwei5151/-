CREATE TABLE `adapter_messages` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`adapter` text NOT NULL,
	`source_message_id` text NOT NULL,
	`device_id` text,
	`raw_encoding` text NOT NULL,
	`raw_payload` text NOT NULL,
	`normalized_json` text,
	`status` text NOT NULL,
	`failure_reason` text,
	`received_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_adapter_source_message` ON `adapter_messages` (`adapter`,`source_message_id`);--> statement-breakpoint
CREATE INDEX `idx_adapter_status_received` ON `adapter_messages` (`status`,`received_at`);--> statement-breakpoint
CREATE TABLE `command_attempts` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`command_id` text NOT NULL,
	`attempt_no` integer NOT NULL,
	`adapter` text NOT NULL,
	`status` text NOT NULL,
	`failure_reason` text,
	`sent_at` integer NOT NULL,
	`acked_at` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_command_attempt` ON `command_attempts` (`command_id`,`attempt_no`);--> statement-breakpoint
CREATE TABLE `device_commands` (
	`command_id` text PRIMARY KEY NOT NULL,
	`device_id` text NOT NULL,
	`command_type` text NOT NULL,
	`payload_json` text NOT NULL,
	`status` text DEFAULT 'queued' NOT NULL,
	`attempts` integer DEFAULT 0 NOT NULL,
	`max_attempts` integer DEFAULT 3 NOT NULL,
	`ack_timeout_seconds` integer DEFAULT 30 NOT NULL,
	`ack_deadline` integer,
	`last_failure_reason` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_commands_device_status` ON `device_commands` (`device_id`,`status`);--> statement-breakpoint
CREATE INDEX `idx_commands_status_deadline` ON `device_commands` (`status`,`ack_deadline`);--> statement-breakpoint
CREATE TABLE `device_profiles` (
	`device_id` text PRIMARY KEY NOT NULL,
	`firmware_version` text DEFAULT 'unknown' NOT NULL,
	`protocol_name` text DEFAULT 'radar_http' NOT NULL,
	`protocol_version` text DEFAULT '1.0' NOT NULL,
	`capabilities_json` text DEFAULT '[]' NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE `standard_events` (
	`event_id` text PRIMARY KEY NOT NULL,
	`source_message_id` text NOT NULL,
	`adapter` text NOT NULL,
	`device_id` text NOT NULL,
	`event_type` text NOT NULL,
	`event_time` integer NOT NULL,
	`protocol_version` text NOT NULL,
	`payload_json` text NOT NULL,
	`order_status` text DEFAULT 'normal' NOT NULL,
	`received_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_standard_device_source` ON `standard_events` (`device_id`,`source_message_id`);--> statement-breakpoint
CREATE INDEX `idx_standard_device_time` ON `standard_events` (`device_id`,`event_time`);