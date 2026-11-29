ALTER TABLE `financesalary`
  ADD COLUMN `payroll_source` VARCHAR(20) NOT NULL DEFAULT 'CONTRACT',
  ADD COLUMN `manual_reason` TEXT NULL,
  ADD COLUMN `approved_by_user_id` VARCHAR(191) NULL;

CREATE INDEX `FinanceSalary_approved_by_user_id_idx` ON `financesalary`(`approved_by_user_id`);

ALTER TABLE `financesalary`
  ADD CONSTRAINT `FinanceSalary_approved_by_user_id_fkey`
  FOREIGN KEY (`approved_by_user_id`) REFERENCES `user`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
