CREATE TABLE `HrmStaffDocument` (
  `id` VARCHAR(191) NOT NULL,
  `staff_id` VARCHAR(191) NOT NULL,
  `name` VARCHAR(191) NOT NULL,
  `original_name` VARCHAR(191) NOT NULL,
  `url` VARCHAR(191) NOT NULL,
  `mime_type` VARCHAR(191) NOT NULL,
  `file_size` INTEGER NOT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL,

  UNIQUE INDEX `HrmStaffDocument_url_key`(`url`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE INDEX `HrmStaffDocument_staff_id_created_at_idx` ON `HrmStaffDocument`(`staff_id`, `created_at`);

ALTER TABLE `HrmStaffDocument`
  ADD CONSTRAINT `HrmStaffDocument_staff_id_fkey`
  FOREIGN KEY (`staff_id`) REFERENCES `HrmStaff`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
