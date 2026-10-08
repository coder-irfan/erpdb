INSERT INTO `permission` (`id`, `key`, `module`, `description`, `created_at`)
VALUES ('perm_crm_overview_read', 'crm_overview:read', 'CRM', 'View the combined CRM overview', CURRENT_TIMESTAMP(3))
ON DUPLICATE KEY UPDATE
  `module` = VALUES(`module`),
  `description` = VALUES(`description`);

INSERT IGNORE INTO `rolepermission` (`id`, `role_id`, `permission_id`, `granted_at`)
SELECT CONCAT('crm_overview_', role_record.`id`), role_record.`id`, permission_record.`id`, CURRENT_TIMESTAMP(3)
FROM `role` AS role_record
INNER JOIN `permission` AS permission_record ON permission_record.`key` = 'crm_overview:read'
WHERE role_record.`name` = 'super_admin';
