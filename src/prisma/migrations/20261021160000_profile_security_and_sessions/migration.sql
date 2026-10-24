ALTER TABLE `user`
  ADD COLUMN `pending_email` VARCHAR(191) NULL,
  ADD COLUMN `session_version` INTEGER NOT NULL DEFAULT 1;

CREATE UNIQUE INDEX `User_pending_email_key` ON `user`(`pending_email`);

CREATE TABLE `useractivesession` (
  `id` VARCHAR(191) NOT NULL,
  `user_id` VARCHAR(191) NOT NULL,
  `issued_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `last_active_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `revoked_at` DATETIME(3) NULL,
  `revoked_reason` VARCHAR(100) NULL,
  `ip_address` VARCHAR(64) NULL,
  `user_agent` TEXT NULL,
  PRIMARY KEY (`id`),
  CONSTRAINT `UserActiveSession_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE INDEX `UserActiveSession_user_active_idx` ON `useractivesession`(`user_id`, `revoked_at`, `last_active_at`);
CREATE INDEX `UserActiveSession_user_issued_idx` ON `useractivesession`(`user_id`, `issued_at`);

CREATE TABLE `profilesecurity` (
  `id` VARCHAR(191) NOT NULL,
  `user_id` VARCHAR(191) NOT NULL,
  `mfa_enabled` BOOLEAN NOT NULL DEFAULT false,
  `mfa_secret_encrypted` TEXT NULL,
  `mfa_pending_secret_encrypted` TEXT NULL,
  `recovery_code_hashes` JSON NULL,
  `email_notifications` BOOLEAN NOT NULL DEFAULT true,
  `in_app_notifications` BOOLEAN NOT NULL DEFAULT true,
  `approval_notifications` BOOLEAN NOT NULL DEFAULT true,
  `support_notifications` BOOLEAN NOT NULL DEFAULT true,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL,
  UNIQUE INDEX `ProfileSecurity_user_id_key`(`user_id`),
  PRIMARY KEY (`id`),
  CONSTRAINT `ProfileSecurity_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
