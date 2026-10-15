-- Keep posted cash immutable. Refunds are separate negative receipt entries.
ALTER TABLE `financeincome`
  ADD COLUMN `reversal_of_id` VARCHAR(191) NULL,
  ADD COLUMN `reversal_reason` TEXT NULL,
  ADD COLUMN `is_reversal` BOOLEAN NOT NULL DEFAULT false;

CREATE UNIQUE INDEX `FinanceIncome_reversal_of_id_key` ON `financeincome`(`reversal_of_id`);
CREATE INDEX `financeincome_is_reversal_idx` ON `financeincome`(`is_reversal`);

ALTER TABLE `financeincome`
  ADD CONSTRAINT `FinanceIncome_reversal_of_id_fkey`
  FOREIGN KEY (`reversal_of_id`) REFERENCES `financeincome`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

INSERT INTO `permission` (`id`, `key`, `module`, `description`, `created_at`)
SELECT 'finance-income-reversal', 'finance_income:reverse', 'Finance', 'Reverse or refund a posted income receipt', CURRENT_TIMESTAMP(3)
WHERE NOT EXISTS (SELECT 1 FROM `permission` WHERE `key` = 'finance_income:reverse');
