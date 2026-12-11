-- Historical repair for payroll payments created before payroll posting kept
-- the salary's USD/AFN snapshot.  The payment itself is correctly recorded in
-- AFN; only its FX snapshot was incorrectly forced to 1.0000, which made an
-- AFN amount appear as the same amount in USD.
--
-- This migration does not alter salary amounts, expense amounts, payment
-- dates, statuses, or cash balances. It only corrects the affected immutable
-- FX metadata from the linked salary record.

UPDATE `financeexpense` AS `expense`
INNER JOIN `financesalary` AS `salary` ON `salary`.`id` = `expense`.`payroll_salary_id`
SET `expense`.`exchange_rate` = `salary`.`exchange_rate`
WHERE `salary`.`status` = 'PAID'
  AND `expense`.`currency` = 'AFN'
  AND `expense`.`exchange_rate` = 1.0000
  AND `salary`.`exchange_rate` > 0
  AND `salary`.`exchange_rate` <> 1.0000;

UPDATE `generalledgerjournal` AS `journal`
INNER JOIN `financesalary` AS `salary`
  ON `salary`.`id` = `journal`.`source_id`
INNER JOIN `financeexpense` AS `expense`
  ON `expense`.`payroll_salary_id` = `salary`.`id`
SET `journal`.`exchange_rate` = `salary`.`exchange_rate`
WHERE `journal`.`source_type` = 'PAYROLL_DISBURSEMENT'
  AND `journal`.`transaction_currency` = 'AFN'
  AND `journal`.`exchange_rate` = 1.0000
  AND `expense`.`currency` = 'AFN'
  AND `salary`.`exchange_rate` > 0
  AND `salary`.`exchange_rate` <> 1.0000;

UPDATE `generalledgerentry` AS `entry`
INNER JOIN `financeexpense` AS `expense` ON `expense`.`id` = `entry`.`expense_id`
INNER JOIN `financesalary` AS `salary` ON `salary`.`id` = `expense`.`payroll_salary_id`
SET `entry`.`exchange_rate` = `salary`.`exchange_rate`
WHERE `entry`.`transaction_currency` = 'AFN'
  AND `entry`.`exchange_rate` = 1.0000
  AND `expense`.`currency` = 'AFN'
  AND `salary`.`status` = 'PAID'
  AND `salary`.`exchange_rate` > 0
  AND `salary`.`exchange_rate` <> 1.0000;

-- Repair a historical payroll reversal journal in the same way, if one exists.
UPDATE `generalledgerjournal` AS `journal`
INNER JOIN `financeexpense` AS `reversal` ON `reversal`.`id` = `journal`.`source_id`
INNER JOIN `financeexpense` AS `original` ON `original`.`id` = `reversal`.`reversal_of_id`
INNER JOIN `financesalary` AS `salary` ON `salary`.`id` = `original`.`payroll_salary_id`
SET `journal`.`exchange_rate` = `salary`.`exchange_rate`
WHERE `journal`.`source_type` = 'PAYROLL_REVERSAL'
  AND `journal`.`transaction_currency` = 'AFN'
  AND `journal`.`exchange_rate` = 1.0000
  AND `salary`.`exchange_rate` > 0
  AND `salary`.`exchange_rate` <> 1.0000;

UPDATE `generalledgerentry` AS `entry`
INNER JOIN `financeexpense` AS `reversal` ON `reversal`.`id` = `entry`.`expense_id`
INNER JOIN `financeexpense` AS `original` ON `original`.`id` = `reversal`.`reversal_of_id`
INNER JOIN `financesalary` AS `salary` ON `salary`.`id` = `original`.`payroll_salary_id`
SET `entry`.`exchange_rate` = `salary`.`exchange_rate`
WHERE `entry`.`transaction_currency` = 'AFN'
  AND `entry`.`exchange_rate` = 1.0000
  AND `salary`.`exchange_rate` > 0
  AND `salary`.`exchange_rate` <> 1.0000;
