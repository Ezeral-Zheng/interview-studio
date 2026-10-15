CREATE TABLE `usage_calls` (
	`id` text PRIMARY KEY NOT NULL,
	`job_id` text NOT NULL,
	`order_id` text NOT NULL,
	`version` integer NOT NULL,
	`kind` text NOT NULL,
	`reserved_tokens` integer NOT NULL,
	`actual_tokens` integer,
	`status` text NOT NULL,
	`created_at` text NOT NULL
);
