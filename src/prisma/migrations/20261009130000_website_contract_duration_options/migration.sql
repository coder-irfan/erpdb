INSERT INTO `option` (`id`, `category`, `label`, `value`, `sort_order`, `is_active`, `is_default`, `requires_invoice`, `allowed_days_per_year`, `created_at`, `updated_at`)
VALUES
    ('contract-duration-3-months', 'CONTRACT_DURATION', '3 Months', '3_MONTHS', 1, TRUE, FALSE, FALSE, 18.0, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3)),
    ('contract-duration-6-months', 'CONTRACT_DURATION', '6 Months', '6_MONTHS', 2, TRUE, FALSE, FALSE, 18.0, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3))
ON DUPLICATE KEY UPDATE
    `label` = VALUES(`label`),
    `sort_order` = VALUES(`sort_order`),
    `is_active` = TRUE,
    `updated_at` = CURRENT_TIMESTAMP(3);

UPDATE `option`
SET `sort_order` = CASE `value`
    WHEN '1_YEAR' THEN 3
    WHEN '2_YEARS' THEN 4
    WHEN '3_YEARS' THEN 5
    WHEN '5_YEARS' THEN 6
    ELSE `sort_order`
END
WHERE `category` = 'CONTRACT_DURATION'
  AND `value` IN ('1_YEAR', '2_YEARS', '3_YEARS', '5_YEARS');
