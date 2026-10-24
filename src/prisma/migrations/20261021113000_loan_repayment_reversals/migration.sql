ALTER TABLE `loanrepayment`
  ADD COLUMN `reversal_of_id` VARCHAR(191) NULL;

CREATE UNIQUE INDEX `LoanRepayment_reversal_of_id_key` ON `loanrepayment`(`reversal_of_id`);

ALTER TABLE `loanrepayment`
  ADD CONSTRAINT `LoanRepayment_reversal_of_id_fkey`
  FOREIGN KEY (`reversal_of_id`) REFERENCES `loanrepayment`(`id`)
  ON DELETE RESTRICT ON UPDATE CASCADE;
