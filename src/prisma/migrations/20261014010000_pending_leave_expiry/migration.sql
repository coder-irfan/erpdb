INSERT INTO `option` (
  `id`, `category`, `label`, `value`, `color_code`, `sort_order`, `is_active`, `is_default`, `created_at`, `updated_at`
)
SELECT
  'system_leave_status_expired', 'LEAVE_STATUS', 'Expired', 'EXPIRED', 'secondary', 4, 1, 0, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1
  FROM `option`
  WHERE `category` = 'LEAVE_STATUS' AND `value` = 'EXPIRED'
);
