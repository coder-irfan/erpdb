-- CreateTable
CREATE TABLE `smtpconfig` (
    `id` VARCHAR(191) NOT NULL DEFAULT 'global',
    `smtpHost` VARCHAR(191) NOT NULL,
    `smtpPort` INTEGER NOT NULL DEFAULT 465,
    `smtpSecure` BOOLEAN NOT NULL DEFAULT true,
    `smtpUser` VARCHAR(191) NOT NULL,
    `smtpPass` TEXT NOT NULL,
    `emailFromName` VARCHAR(191) NOT NULL,
    `emailFromAddress` VARCHAR(191) NOT NULL,
    `isSmtpActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Add the dedicated permission and grant it to roles that already manage company setup.
INSERT IGNORE INTO `permission` (`id`, `key`, `module`, `description`, `created_at`)
VALUES ('perm_setup_company_manage', 'setup.company.manage', 'Setup', 'Manage company email and SMTP settings', CURRENT_TIMESTAMP(3));

INSERT IGNORE INTO `rolepermission` (`id`, `role_id`, `permission_id`, `granted_at`)
SELECT CONCAT('smtp_', legacy_permission.`role_id`), legacy_permission.`role_id`, 'perm_setup_company_manage', CURRENT_TIMESTAMP(3)
FROM `rolepermission` AS legacy_permission
INNER JOIN `permission` AS permission_record ON permission_record.`id` = legacy_permission.`permission_id`
WHERE permission_record.`key` = 'setup:manage';
