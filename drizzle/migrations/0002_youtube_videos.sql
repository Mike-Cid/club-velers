CREATE TABLE `youtube_video` (
	`id` text PRIMARY KEY NOT NULL,
	`event_id` text NOT NULL,
	`video_id` text NOT NULL,
	`uploader_name` text,
	`uploader_user_id` text,
	`status` text DEFAULT 'pending' NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`event_id`) REFERENCES `event`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`uploader_user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `youtube_event_idx` ON `youtube_video` (`event_id`,`status`);