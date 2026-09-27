ALTER TABLE `hrmstaffcontract`
  ADD COLUMN `previous_contract_id` VARCHAR(191) NULL;

CREATE UNIQUE INDEX `HrmStaffContract_previous_contract_id_key`
  ON `hrmstaffcontract`(`previous_contract_id`);

ALTER TABLE `hrmstaffcontract`
  ADD CONSTRAINT `HrmStaffContract_previous_contract_id_fkey`
  FOREIGN KEY (`previous_contract_id`) REFERENCES `hrmstaffcontract`(`id`)
  ON DELETE SET NULL ON UPDATE CASCADE;
