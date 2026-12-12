CREATE TABLE `media_files` (
	`id` text PRIMARY KEY NOT NULL,
	`filename` text NOT NULL,
	`size` integer NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `site_settings` (
	`id` integer PRIMARY KEY NOT NULL,
	`biography` text DEFAULT '' NOT NULL,
	`phone` text DEFAULT '' NOT NULL,
	`telegram` text DEFAULT '' NOT NULL,
	`vk` text DEFAULT '' NOT NULL,
	`photo_id` text,
	`seo_title` text DEFAULT '' NOT NULL,
	`seo_description` text DEFAULT '' NOT NULL,
	FOREIGN KEY (`photo_id`) REFERENCES `media_files`(`id`) ON UPDATE no action ON DELETE no action
);
