ALTER TABLE `financeexpense`
  ADD COLUMN `reversal_of_id` VARCHAR(191) NULL,
  ADD COLUMN `reversal_reason` TEXT NULL,
  ADD COLUMN `is_reversal` BOOLEAN NOT NULL DEFAULT false;

CREATE UNIQUE INDEX `FinanceExpense_reversal_of_id_key` ON `financeexpense`(`reversal_of_id`);
CREATE INDEX `financeexpense_is_reversal_idx` ON `financeexpense`(`is_reversal`);

ALTER TABLE `financeexpense`
  ADD CONSTRAINT `FinanceExpense_reversal_of_id_fkey`
  FOREIGN KEY (`reversal_of_id`) REFERENCES `financeexpense`(`id`)
  ON DELETE RESTRICT ON UPDATE CASCADE;
