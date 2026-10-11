-- This flag was never enforced by the income workflow and has been removed from option management.
ALTER TABLE `Option` DROP COLUMN `requires_invoice`;
