ALTER TABLE `contractinvoice`
    ADD COLUMN `invoice_type` VARCHAR(191) NOT NULL DEFAULT 'CONTRACT',
    MODIFY COLUMN `contract_id` VARCHAR(191) NULL;

CREATE INDEX `ContractInvoice_invoice_type_status_id_idx`
    ON `contractinvoice`(`invoice_type`, `status_id`);

CREATE INDEX `ContractInvoice_contract_id_idx`
    ON `contractinvoice`(`contract_id`);

DROP INDEX `ContractInvoice_contract_id_status_id_idx` ON `contractinvoice`;

CREATE TABLE `invoiceitem` (
    `id` VARCHAR(191) NOT NULL,
    `invoice_id` VARCHAR(191) NOT NULL,
    `description` VARCHAR(191) NOT NULL,
    `quantity` DECIMAL(12, 2) NOT NULL DEFAULT 1,
    `unit_price` DECIMAL(12, 2) NOT NULL,
    `total_amount` DECIMAL(12, 2) NOT NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `InvoiceItem_invoice_id_fkey`(`invoice_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `invoiceitem`
    ADD CONSTRAINT `invoiceitem_invoice_id_fkey`
    FOREIGN KEY (`invoice_id`) REFERENCES `contractinvoice`(`id`)
    ON DELETE CASCADE ON UPDATE CASCADE;
