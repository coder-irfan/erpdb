-- Register support permissions so the module is available immediately after deployment.
INSERT INTO `permission` (`id`, `key`, `module`, `description`, `created_at`)
VALUES
  ('perm_support_tickets_view', 'support.tickets.view', 'Support & Help', 'View the Support & Feedback page', CURRENT_TIMESTAMP(3)),
  ('perm_support_tickets_create', 'support.tickets.create', 'Support & Help', 'Submit support and feedback tickets', CURRENT_TIMESTAMP(3))
ON DUPLICATE KEY UPDATE
  `module` = VALUES(`module`),
  `description` = VALUES(`description`);

-- Keep the protected Super Admin role's displayed permission set complete.
INSERT IGNORE INTO `rolepermission` (`id`, `role_id`, `permission_id`, `granted_at`)
SELECT CONCAT('support_view_', role_record.`id`), role_record.`id`, permission_record.`id`, CURRENT_TIMESTAMP(3)
FROM `role` AS role_record
INNER JOIN `permission` AS permission_record ON permission_record.`key` = 'support.tickets.view'
WHERE role_record.`name` = 'super_admin';

INSERT IGNORE INTO `rolepermission` (`id`, `role_id`, `permission_id`, `granted_at`)
SELECT CONCAT('support_create_', role_record.`id`), role_record.`id`, permission_record.`id`, CURRENT_TIMESTAMP(3)
FROM `role` AS role_record
INNER JOIN `permission` AS permission_record ON permission_record.`key` = 'support.tickets.create'
WHERE role_record.`name` = 'super_admin';
