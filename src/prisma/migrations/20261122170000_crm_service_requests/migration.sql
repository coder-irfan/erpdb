ALTER TABLE `crmlead`
  ADD COLUMN `client_id` VARCHAR(191) NULL,
  ADD COLUMN `service_type_id` VARCHAR(191) NULL;

ALTER TABLE `crmvisitor`
  ADD COLUMN `service_type_id` VARCHAR(191) NULL;

INSERT INTO `option` (`id`, `category`, `label`, `value`, `color_code`, `sort_order`, `is_active`, `is_default`, `created_at`, `updated_at`)
VALUES ('system_lead_source_direct_client', 'LEAD_SOURCE', 'Direct Client', 'DIRECT_CLIENT', 'success', 6, true, false, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3))
ON DUPLICATE KEY UPDATE `label` = VALUES(`label`), `is_active` = true;

UPDATE `crmlead`
INNER JOIN `crmclient` ON `crmclient`.`lead_id` = `crmlead`.`id`
SET `crmlead`.`client_id` = `crmclient`.`id`;

CREATE INDEX `CrmLead_client_id_service_type_id_idx` ON `crmlead`(`client_id`, `service_type_id`);
CREATE INDEX `CrmVisitor_service_type_id_idx` ON `crmvisitor`(`service_type_id`);

ALTER TABLE `crmlead`
  ADD CONSTRAINT `CrmLead_client_id_fkey` FOREIGN KEY (`client_id`) REFERENCES `crmclient`(`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `CrmLead_service_type_id_fkey` FOREIGN KEY (`service_type_id`) REFERENCES `option`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `crmvisitor`
  ADD CONSTRAINT `CrmVisitor_service_type_id_fkey` FOREIGN KEY (`service_type_id`) REFERENCES `option`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
