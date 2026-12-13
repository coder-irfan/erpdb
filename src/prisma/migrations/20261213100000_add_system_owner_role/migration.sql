-- Separate the immutable workspace owner from delegable Super Admin accounts.
INSERT INTO `role` (`id`, `name`, `display_name`, `description`, `is_system`, `is_active`, `created_at`, `updated_at`)
SELECT
  'system_owner_role',
  'system_owner',
  'System Owner',
  'The protected owner of this ERP workspace; can manage Super Admin accounts',
  1,
  1,
  NOW(3),
  NOW(3)
WHERE NOT EXISTS (
  SELECT 1
  FROM `role`
  WHERE `name` = 'system_owner'
);

-- System Owner has the same complete capability set as Super Admin, including the
-- hidden wildcard permission. Authorization differentiates the roles for account management.
INSERT INTO `rolepermission` (`id`, `role_id`, `permission_id`, `granted_at`)
SELECT
  CONCAT('system_owner_permission_', `permission`.`id`),
  `owner_role`.`id`,
  `permission`.`id`,
  NOW(3)
FROM `role` AS `owner_role`
CROSS JOIN `permission`
WHERE `owner_role`.`name` = 'system_owner'
  AND NOT EXISTS (
    SELECT 1
    FROM `rolepermission`
    WHERE `rolepermission`.`role_id` = `owner_role`.`id`
      AND `rolepermission`.`permission_id` = `permission`.`id`
  );

-- Promote the earliest existing Super Admin to the single System Owner. Prefer an
-- active account so an upgrade never leaves the workspace without an active owner.
INSERT INTO `_userroles` (`A`, `B`)
SELECT `owner_role`.`id`, `candidate`.`id`
FROM `role` AS `owner_role`
JOIN (
  SELECT `user`.`id`
  FROM `user`
  JOIN `_userroles` AS `user_role` ON `user_role`.`B` = `user`.`id`
  JOIN `role` AS `role_record` ON `role_record`.`id` = `user_role`.`A`
  WHERE `role_record`.`name` = 'super_admin'
  ORDER BY (`user`.`account_status` = 'ACTIVE') DESC, `user`.`created_at` ASC, `user`.`id` ASC
  LIMIT 1
) AS `candidate`
WHERE `owner_role`.`name` = 'system_owner'
  AND NOT EXISTS (
    SELECT 1
    FROM `_userroles` AS `existing_owner`
    JOIN `role` AS `existing_owner_role` ON `existing_owner_role`.`id` = `existing_owner`.`A`
    WHERE `existing_owner_role`.`name` = 'system_owner'
  );

-- The promoted account has one highest-level role, not both Owner and Super Admin.
DELETE `user_role`
FROM `_userroles` AS `user_role`
JOIN `role` AS `role_record` ON `role_record`.`id` = `user_role`.`A`
JOIN `_userroles` AS `owner_link` ON `owner_link`.`B` = `user_role`.`B`
JOIN `role` AS `owner_role` ON `owner_role`.`id` = `owner_link`.`A`
WHERE `role_record`.`name` = 'super_admin'
  AND `owner_role`.`name` = 'system_owner';

-- Refresh the promoted account's authorization claims on its next sign-in.
UPDATE `user`
JOIN `_userroles` AS `owner_link` ON `owner_link`.`B` = `user`.`id`
JOIN `role` AS `owner_role` ON `owner_role`.`id` = `owner_link`.`A`
SET `user`.`session_version` = `user`.`session_version` + 1
WHERE `owner_role`.`name` = 'system_owner';
