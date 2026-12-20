-- Existing events all belong to the 2026 calendar; new rows always set their season.
ALTER TABLE `calendar_event` ADD `season` integer DEFAULT 2026 NOT NULL;
