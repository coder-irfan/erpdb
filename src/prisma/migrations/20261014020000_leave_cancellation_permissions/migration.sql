INSERT INTO `option` (
  `id`, `category`, `label`, `value`, `color_code`, `sort_order`, `is_active`, `is_default`, `created_at`, `updated_at`
)
SELECT
  'system_leave_status_cancelled', 'LEAVE_STATUS', 'Cancelled', 'CANCELLED', 'secondary', 5, 1, 0, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1
  FROM `option`
  WHERE `category` = 'LEAVE_STATUS' AND `value` = 'CANCELLED'
);

INSERT INTO `permission` (`id`, `key`, `module`, `description`, `created_at`)
SELECT
  'permission_hrm_leave_cancel_approved', 'hrm_leave:cancel_approved', 'HRM', 'Cancel approved future leave requests', NOW()
WHERE NOT EXISTS (
  SELECT 1
  FROM `permission`
  WHERE `key` = 'hrm_leave:cancel_approved'
);

DELETE FROM `permission`
WHERE `key` = 'hrm_leave:delete';
