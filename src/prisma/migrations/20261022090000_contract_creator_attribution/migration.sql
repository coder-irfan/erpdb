ALTER TABLE `contract`
  ADD COLUMN `created_by_user_id` VARCHAR(191) NULL;

CREATE INDEX `Contract_created_by_user_id_idx` ON `contract`(`created_by_user_id`);

ALTER TABLE `contract`
  ADD CONSTRAINT `Contract_created_by_user_id_fkey`
  FOREIGN KEY (`created_by_user_id`) REFERENCES `user`(`id`)
  ON DELETE SET NULL ON UPDATE CASCADE;
