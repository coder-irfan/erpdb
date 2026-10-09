-- Additive service classification and flexible service metadata.
-- Existing contract rows remain unchanged with NULL values in both new columns.
ALTER TABLE `contract`
    ADD COLUMN `service_type_id` VARCHAR(191) NULL,
    ADD COLUMN `service_metadata` JSON NULL;

CREATE INDEX `Contract_service_type_id_status_id_idx`
    ON `contract`(`service_type_id`, `status_id`);

ALTER TABLE `contract`
    ADD CONSTRAINT `Contract_service_type_id_fkey`
    FOREIGN KEY (`service_type_id`) REFERENCES `option`(`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE;

INSERT INTO `option` (`id`, `category`, `label`, `value`, `sort_order`, `is_active`, `is_default`, `requires_invoice`, `allowed_days_per_year`, `created_at`, `updated_at`)
VALUES
    ('contract-service-website-development', 'CONTRACT_SERVICE_TYPE', 'Website Development', 'WEBSITE_DEVELOPMENT', 1, TRUE, FALSE, FALSE, 18.0, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3)),
    ('contract-service-database', 'CONTRACT_SERVICE_TYPE', 'Database', 'DATABASE', 2, TRUE, FALSE, FALSE, 18.0, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3)),
    ('contract-service-graphic-design', 'CONTRACT_SERVICE_TYPE', 'Graphic Design', 'GRAPHIC_DESIGN', 3, TRUE, FALSE, FALSE, 18.0, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3)),
    ('contract-service-hosting-domain', 'CONTRACT_SERVICE_TYPE', 'Hosting & Domain', 'HOSTING_DOMAIN', 4, TRUE, FALSE, FALSE, 18.0, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3)),
    ('contract-service-other', 'CONTRACT_SERVICE_TYPE', 'Other', 'OTHER', 5, TRUE, FALSE, FALSE, 18.0, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3))
ON DUPLICATE KEY UPDATE
    `label` = VALUES(`label`),
    `sort_order` = VALUES(`sort_order`),
    `is_active` = TRUE,
    `updated_at` = CURRENT_TIMESTAMP(3);
