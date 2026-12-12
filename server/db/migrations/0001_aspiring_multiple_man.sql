CREATE TABLE `court_cases` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`slug` text NOT NULL,
	`title` text NOT NULL,
	`situation` text DEFAULT '' NOT NULL,
	`legal_position` text DEFAULT '' NOT NULL,
	`result` text DEFAULT '' NOT NULL,
	`status` text DEFAULT 'DRAFT' NOT NULL,
	`practice_area_id` integer,
	`published_at` text,
	FOREIGN KEY (`practice_area_id`) REFERENCES `practice_areas`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `case_slug_unique` ON `court_cases` (`slug`);--> statement-breakpoint
CREATE INDEX `case_status_date_idx` ON `court_cases` (`status`,`published_at`);--> statement-breakpoint
CREATE TABLE `practice_areas` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`slug` text NOT NULL,
	`title` text NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`content` text DEFAULT '' NOT NULL,
	`image` text,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`status` text DEFAULT 'DRAFT' NOT NULL,
	`seo_title` text,
	`seo_description` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `practice_slug_unique` ON `practice_areas` (`slug`);--> statement-breakpoint
CREATE INDEX `practice_status_order_idx` ON `practice_areas` (`status`,`sort_order`);--> statement-breakpoint
CREATE TABLE `publications` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`slug` text NOT NULL,
	`title` text NOT NULL,
	`excerpt` text DEFAULT '' NOT NULL,
	`content` text DEFAULT '' NOT NULL,
	`cover_image` text,
	`status` text DEFAULT 'DRAFT' NOT NULL,
	`published_at` text,
	`seo_title` text,
	`seo_description` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `publication_slug_unique` ON `publications` (`slug`);--> statement-breakpoint
CREATE INDEX `publication_status_date_idx` ON `publications` (`status`,`published_at`);