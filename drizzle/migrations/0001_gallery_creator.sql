ALTER TABLE `event` ADD `created_by_user_id` text REFERENCES user(id) ON DELETE set null;
