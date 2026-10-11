-- Keep accidental contract records auditable without treating them as terminated.
INSERT INTO `option` (
  `id`,
  `category`,
  `label`,
  `value`,
  `color_code`,
  `sort_order`,
  `is_active`,
  `is_default`,
  `allowed_days_per_year`,
  `created_at`,
  `updated_at`,
  `description`
)
VALUES (
  'contract-status-cancelled',
  'CONTRACT_STATUS',
  'Cancelled',
  'CANCELLED',
  'secondary',
  5,
  TRUE,
  FALSE,
  18.0,
  CURRENT_TIMESTAMP(3),
  CURRENT_TIMESTAMP(3),
  NULL
)
ON DUPLICATE KEY UPDATE
  `label` = VALUES(`label`),
  `color_code` = VALUES(`color_code`),
  `sort_order` = VALUES(`sort_order`),
  `is_active` = TRUE,
  `is_default` = FALSE,
  `updated_at` = CURRENT_TIMESTAMP(3);
