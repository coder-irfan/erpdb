ALTER TABLE `inventorymovement`
  ADD COLUMN `expected_quantity` INTEGER NULL,
  ADD COLUMN `counted_quantity` INTEGER NULL;

ALTER TABLE `financeexpense`
  ADD COLUMN `inventory_movement_id` VARCHAR(191) NULL,
  ADD COLUMN `is_inventory_allocation` BOOLEAN NOT NULL DEFAULT false;

CREATE UNIQUE INDEX `FinanceExpense_inventory_movement_id_key`
  ON `financeexpense`(`inventory_movement_id`);

CREATE INDEX `FinanceExpense_is_inventory_allocation_idx`
  ON `financeexpense`(`is_inventory_allocation`);

ALTER TABLE `financeexpense`
  ADD CONSTRAINT `FinanceExpense_inventory_movement_id_fkey`
  FOREIGN KEY (`inventory_movement_id`) REFERENCES `inventorymovement`(`id`)
  ON DELETE RESTRICT ON UPDATE CASCADE;
