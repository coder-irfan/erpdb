CREATE TABLE `assethandover` (
  `id` VARCHAR(191) NOT NULL,
  `handover_number` VARCHAR(64) NOT NULL,
  `staff_id` VARCHAR(191) NOT NULL,
  `issued_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `notes` TEXT NULL,
  `created_by_user_id` VARCHAR(191) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL,

  UNIQUE INDEX `AssetHandover_handover_number_key`(`handover_number`),
  INDEX `AssetHandover_staff_id_issued_at_idx`(`staff_id`, `issued_at`),
  INDEX `AssetHandover_created_by_user_id_idx`(`created_by_user_id`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `assethandoveritem` (
  `id` VARCHAR(191) NOT NULL,
  `handover_id` VARCHAR(191) NOT NULL,
  `inventory_id` VARCHAR(191) NOT NULL,
  `movement_id` VARCHAR(191) NOT NULL,
  `item_name` VARCHAR(150) NOT NULL,
  `sku_code` VARCHAR(64) NOT NULL,
  `quantity` INTEGER NOT NULL,
  `asset_tag` VARCHAR(191) NULL,
  `condition` VARCHAR(32) NOT NULL DEFAULT 'GOOD',
  `notes` TEXT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  UNIQUE INDEX `AssetHandoverItem_movement_id_key`(`movement_id`),
  INDEX `AssetHandoverItem_handover_id_idx`(`handover_id`),
  INDEX `AssetHandoverItem_inventory_id_idx`(`inventory_id`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `assethandover`
  ADD CONSTRAINT `AssetHandover_staff_id_fkey`
  FOREIGN KEY (`staff_id`) REFERENCES `hrmstaff`(`id`)
  ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `AssetHandover_created_by_user_id_fkey`
  FOREIGN KEY (`created_by_user_id`) REFERENCES `user`(`id`)
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `assethandoveritem`
  ADD CONSTRAINT `AssetHandoverItem_handover_id_fkey`
  FOREIGN KEY (`handover_id`) REFERENCES `assethandover`(`id`)
  ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `AssetHandoverItem_inventory_id_fkey`
  FOREIGN KEY (`inventory_id`) REFERENCES `inventory`(`id`)
  ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `AssetHandoverItem_movement_id_fkey`
  FOREIGN KEY (`movement_id`) REFERENCES `inventorymovement`(`id`)
  ON DELETE RESTRICT ON UPDATE CASCADE;
