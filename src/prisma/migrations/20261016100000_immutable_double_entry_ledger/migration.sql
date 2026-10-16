-- Preserve every existing monetary value. This migration only adds immutable
-- journal metadata and explicit debit/credit representations for legacy rows.
CREATE TABLE `generalledgerjournal` (
    `id` VARCHAR(191) NOT NULL,
    `source_type` VARCHAR(191) NOT NULL,
    `source_id` VARCHAR(191) NULL,
    `transaction_currency` VARCHAR(191) NOT NULL,
    `exchange_rate` DECIMAL(12, 4) NOT NULL,
    `entry_date` DATE NOT NULL,
    `description` TEXT NOT NULL,
    `reversal_of_journal_id` VARCHAR(191) NULL,
    `posted_by_user_id` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `GeneralLedgerJournal_source_type_source_id_idx`(`source_type`, `source_id`),
    INDEX `GeneralLedgerJournal_reversal_of_journal_id_idx`(`reversal_of_journal_id`),
    INDEX `GeneralLedgerJournal_posted_by_user_id_idx`(`posted_by_user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `generalledgerentry`
    ADD COLUMN `journal_id` VARCHAR(191) NULL,
    ADD COLUMN `debit_amount` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    ADD COLUMN `credit_amount` DECIMAL(12, 2) NOT NULL DEFAULT 0.00;

INSERT INTO `generalledgerjournal` (
    `id`, `source_type`, `source_id`, `transaction_currency`, `exchange_rate`,
    `entry_date`, `description`, `posted_by_user_id`, `created_at`
)
SELECT
    CONCAT('legacy-', `id`), 'LEGACY_ENTRY', `id`, `transaction_currency`, `exchange_rate`,
    `entry_date`, CONCAT('Legacy journal preserved: ', LEFT(`description`, 150)), `posted_by_user_id`, `created_at`
FROM `generalledgerentry`;

UPDATE `generalledgerentry`
SET
    `journal_id` = CONCAT('legacy-', `id`),
    `debit_amount` = CASE WHEN `entry_type` = 'DEBIT' THEN ABS(`transaction_amount`) ELSE 0.00 END,
    `credit_amount` = CASE WHEN `entry_type` = 'CREDIT' THEN ABS(`transaction_amount`) ELSE 0.00 END;

ALTER TABLE `generalledgerentry`
    MODIFY COLUMN `journal_id` VARCHAR(191) NOT NULL,
    ADD INDEX `GeneralLedgerEntry_journal_id_idx`(`journal_id`),
    ADD CONSTRAINT `GeneralLedgerEntry_journal_id_fkey`
      FOREIGN KEY (`journal_id`) REFERENCES `generalledgerjournal`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE `generalledgerjournal`
    ADD CONSTRAINT `GeneralLedgerJournal_reversal_of_journal_id_fkey`
      FOREIGN KEY (`reversal_of_journal_id`) REFERENCES `generalledgerjournal`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT `GeneralLedgerJournal_posted_by_user_id_fkey`
      FOREIGN KEY (`posted_by_user_id`) REFERENCES `user`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
