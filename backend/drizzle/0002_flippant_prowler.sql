CREATE TABLE `todos` (
	`id` text PRIMARY KEY NOT NULL,
	`task` text NOT NULL,
	`done` integer DEFAULT false,
	`user_id` text NOT NULL,
	`created_at` text
);
--> statement-breakpoint
DROP TABLE `user`;