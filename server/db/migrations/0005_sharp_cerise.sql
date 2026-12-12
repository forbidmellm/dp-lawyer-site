CREATE TABLE `inquiries` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`contact` text NOT NULL,
	`message` text NOT NULL,
	`status` text DEFAULT 'NEW' NOT NULL,
	`legal_version_id` integer NOT NULL,
	`consent_at` integer NOT NULL,
	`expires_at` integer NOT NULL,
	FOREIGN KEY (`legal_version_id`) REFERENCES `legal_versions`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `inquiries_expiry_idx` ON `inquiries` (`expires_at`);--> statement-breakpoint
CREATE TABLE `legal_versions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`version` text NOT NULL,
	`policy` text NOT NULL,
	`consent` text NOT NULL,
	`retention_days` integer NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `legal_versions_version_unique` ON `legal_versions` (`version`);