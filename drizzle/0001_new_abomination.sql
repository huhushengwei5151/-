CREATE TABLE `residents` (
	`resident_id` text PRIMARY KEY NOT NULL,
	`display_name` text NOT NULL,
	`sex` text,
	`birth_year` integer,
	`room_name` text NOT NULL,
	`bed_name` text NOT NULL,
	`care_level` text DEFAULT '常规护理' NOT NULL,
	`emergency_contact` text,
	`notes` text,
	`status` text DEFAULT 'active' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_residents_status_room` ON `residents` (`status`,`room_name`);--> statement-breakpoint
CREATE INDEX `idx_devices_person_id` ON `devices` (`person_id`);--> statement-breakpoint
PRAGMA optimize;
