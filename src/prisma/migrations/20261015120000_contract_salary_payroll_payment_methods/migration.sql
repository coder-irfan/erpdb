ALTER TABLE `hrmstaffcontract`
  ADD COLUMN `base_salary` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  ADD COLUMN `salary_currency` VARCHAR(191) NOT NULL DEFAULT 'AFN',
  ADD COLUMN `salary_exchange_rate` DECIMAL(12,4) NOT NULL DEFAULT 65.0000;

UPDATE `hrmstaffcontract` contract
INNER JOIN `hrmstaff` staff ON staff.id = contract.staff_id
SET contract.base_salary = staff.salary,
    contract.salary_currency = staff.salary_currency,
    contract.salary_exchange_rate = staff.salary_exchange_rate;

ALTER TABLE `financesalary`
  ADD COLUMN `payment_method_id` VARCHAR(191) NULL,
  ADD COLUMN `reversal_reason` TEXT NULL;

CREATE INDEX `FinanceSalary_payment_method_id_idx` ON `financesalary`(`payment_method_id`);
ALTER TABLE `financesalary`
  ADD CONSTRAINT `FinanceSalary_payment_method_id_fkey`
  FOREIGN KEY (`payment_method_id`) REFERENCES `option`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `financesalary`
  MODIFY `status` ENUM('DRAFT','FINALIZED','PAID','REVERSED') NOT NULL DEFAULT 'DRAFT';

INSERT INTO `permission` (`id`, `key`, `module`, `description`, `created_at`)
SELECT 'finance-salary-reversal', 'finance_salary:reverse', 'Finance', 'Reverse paid salaries', CURRENT_TIMESTAMP(3)
WHERE NOT EXISTS (SELECT 1 FROM `permission` WHERE `key` = 'finance_salary:reverse');
