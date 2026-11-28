CREATE TABLE `collection_runs` (
  `id` text PRIMARY KEY NOT NULL,
  `programme_id` text NOT NULL,
  `status` text NOT NULL,
  `created_at` text NOT NULL,
  `data` text NOT NULL
);
CREATE INDEX `collection_runs_programme` ON `collection_runs` (`programme_id`);
CREATE TABLE `collection_requests` (
  `id` text PRIMARY KEY NOT NULL,
  `run_id` text NOT NULL,
  `sequence` integer NOT NULL,
  `status` text NOT NULL,
  `data` text NOT NULL
);
CREATE UNIQUE INDEX `collection_requests_sequence` ON `collection_requests` (`run_id`, `sequence`);
CREATE TABLE `collection_posts` (
  `run_id` text NOT NULL,
  `note_id` text NOT NULL,
  `data` text NOT NULL,
  PRIMARY KEY (`run_id`, `note_id`)
);
