-- Add default language choices for service-contract metadata. They can be managed
-- through Contract Management > Countries & Languages after deployment.
INSERT INTO `option` (`id`, `category`, `label`, `value`, `sort_order`, `is_active`, `is_default`, `requires_invoice`, `allowed_days_per_year`, `created_at`, `updated_at`)
VALUES
    ('contract-language-english', 'CONTRACT_LANGUAGE', 'English', 'ENGLISH', 1, TRUE, TRUE, FALSE, 18.0, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3)),
    ('contract-language-dari', 'CONTRACT_LANGUAGE', 'Dari', 'DARI', 2, TRUE, FALSE, FALSE, 18.0, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3)),
    ('contract-language-pashto', 'CONTRACT_LANGUAGE', 'Pashto', 'PASHTO', 3, TRUE, FALSE, FALSE, 18.0, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3)),
    ('contract-language-arabic', 'CONTRACT_LANGUAGE', 'Arabic', 'ARABIC', 4, TRUE, FALSE, FALSE, 18.0, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3)),
    ('contract-language-urdu', 'CONTRACT_LANGUAGE', 'Urdu', 'URDU', 5, TRUE, FALSE, FALSE, 18.0, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3))
ON DUPLICATE KEY UPDATE
    `label` = VALUES(`label`),
    `sort_order` = VALUES(`sort_order`),
    `is_active` = TRUE,
    `updated_at` = CURRENT_TIMESTAMP(3);
