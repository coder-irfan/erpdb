-- Expand single-date company holidays into managed closure ranges.
ALTER TABLE `companyholiday`
  DROP INDEX `CompanyHoliday_date_key`,
  ADD COLUMN `end_date` DATE NULL,
  ADD COLUMN `type` VARCHAR(191) NOT NULL DEFAULT 'PAID',
  ADD COLUMN `description` TEXT NULL;

UPDATE `companyholiday`
SET
  `end_date` = `date`
WHERE `end_date` IS NULL;

ALTER TABLE `companyholiday`
  MODIFY `end_date` DATE NOT NULL,
  ADD INDEX `CompanyHoliday_range_active_idx` (`date`, `end_date`, `is_active`);

ALTER TABLE `financesalary`
  ADD COLUMN `needs_recalculation` BOOLEAN NOT NULL DEFAULT false;
