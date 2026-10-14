ALTER TABLE `hrmstaffcontract`
  ADD COLUMN `annual_leave_days` INT NOT NULL DEFAULT 25;

ALTER TABLE `financesalary`
  ADD COLUMN `unpaid_leave_days` DECIMAL(5, 1) NOT NULL DEFAULT 0.0;

ALTER TABLE `option`
  ADD COLUMN `leave_behavior` VARCHAR(32) NULL;

UPDATE `option`
SET `leave_behavior` = CASE
  WHEN `value` = 'UNPAID' THEN 'UNPAID'
  ELSE 'PAID_BALANCE'
END
WHERE `category` = 'LEAVE_TYPE';

ALTER TABLE `option`
  DROP COLUMN `allowed_days_per_year`;
