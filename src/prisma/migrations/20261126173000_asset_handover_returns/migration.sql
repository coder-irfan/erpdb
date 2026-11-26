CREATE TABLE `assethandoverreturn` (
  `id` VARCHAR(191) NOT NULL,
  `handover_id` VARCHAR(191) NOT NULL,
  `notes` TEXT NULL,
  `returned_by_user_id` VARCHAR(191) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  INDEX `AssetHandoverReturn_handover_id_created_at_idx`(`handover_id`, `created_at`),
  INDEX `AssetHandoverReturn_returned_by_user_id_idx`(`returned_by_user_id`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `assethandoverreturnitem` (
  `id` VARCHAR(191) NOT NULL,
  `handover_return_id` VARCHAR(191) NOT NULL,
  `handover_item_id` VARCHAR(191) NOT NULL,
  `inventory_id` VARCHAR(191) NOT NULL,
  `movement_id` VARCHAR(191) NOT NULL,
  `quantity` INTEGER NOT NULL,

  UNIQUE INDEX `AssetHandoverReturnItem_movement_id_key`(`movement_id`),
  INDEX `AssetHandoverReturnItem_return_id_idx`(`handover_return_id`),
  INDEX `AssetHandoverReturnItem_handover_item_id_idx`(`handover_item_id`),
  INDEX `AssetHandoverReturnItem_inventory_id_idx`(`inventory_id`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `assethandoverreturn`
  ADD CONSTRAINT `AssetHandoverReturn_handover_id_fkey`
  FOREIGN KEY (`handover_id`) REFERENCES `assethandover`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `AssetHandoverReturn_returned_by_user_id_fkey`
  FOREIGN KEY (`returned_by_user_id`) REFERENCES `user`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `assethandoverreturnitem`
  ADD CONSTRAINT `AssetHandoverReturnItem_return_id_fkey`
  FOREIGN KEY (`handover_return_id`) REFERENCES `assethandoverreturn`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `AssetHandoverReturnItem_handover_item_id_fkey`
  FOREIGN KEY (`handover_item_id`) REFERENCES `assethandoveritem`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `AssetHandoverReturnItem_inventory_id_fkey`
  FOREIGN KEY (`inventory_id`) REFERENCES `inventory`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `AssetHandoverReturnItem_movement_id_fkey`
  FOREIGN KEY (`movement_id`) REFERENCES `inventorymovement`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
