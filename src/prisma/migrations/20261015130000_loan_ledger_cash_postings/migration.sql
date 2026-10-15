ALTER TABLE `generalledgerentry`
  MODIFY COLUMN `expense_id` VARCHAR(191) NULL,
  ADD COLUMN `loan_id` VARCHAR(191) NULL,
  ADD COLUMN `loan_repayment_id` VARCHAR(191) NULL;

CREATE INDEX `GeneralLedgerEntry_loan_id_idx` ON `generalledgerentry`(`loan_id`);
CREATE INDEX `GeneralLedgerEntry_loan_repayment_id_idx` ON `generalledgerentry`(`loan_repayment_id`);

ALTER TABLE `generalledgerentry`
  ADD CONSTRAINT `GeneralLedgerEntry_loan_id_fkey`
  FOREIGN KEY (`loan_id`) REFERENCES `financeloan`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `GeneralLedgerEntry_loan_repayment_id_fkey`
  FOREIGN KEY (`loan_repayment_id`) REFERENCES `loanrepayment`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `financeloan`
  ADD COLUMN `funding_payment_method_id` VARCHAR(191) NULL;

CREATE INDEX `FinanceLoan_funding_payment_method_id_idx` ON `financeloan`(`funding_payment_method_id`);

ALTER TABLE `financeloan`
  ADD CONSTRAINT `FinanceLoan_funding_payment_method_id_fkey`
  FOREIGN KEY (`funding_payment_method_id`) REFERENCES `option`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
