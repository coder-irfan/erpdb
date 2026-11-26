-- A customer hosting/domain renewal is a new, auditable contract term.
-- The unique predecessor reference prevents a contract from being renewed twice.
ALTER TABLE `contract`
  ADD COLUMN `previous_contract_id` VARCHAR(191) NULL,
  ADD UNIQUE INDEX `Contract_previous_contract_id_key`(`previous_contract_id`),
  ADD CONSTRAINT `Contract_previous_contract_id_fkey`
    FOREIGN KEY (`previous_contract_id`) REFERENCES `contract`(`id`)
    ON DELETE SET NULL ON UPDATE CASCADE;
