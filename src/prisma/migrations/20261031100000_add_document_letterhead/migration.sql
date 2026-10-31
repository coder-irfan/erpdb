-- Store the full-page document letterhead independently from the small print/report logo.
ALTER TABLE `setup` ADD COLUMN `letterhead_url` TEXT NULL;
