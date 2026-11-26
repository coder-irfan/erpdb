CREATE TABLE `hrmteam` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` TEXT NULL,
    `leader_staff_id` VARCHAR(191) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    UNIQUE INDEX `HrmTeam_name_key`(`name`),
    INDEX `HrmTeam_leader_staff_id_fkey`(`leader_staff_id`),
    INDEX `HrmTeam_is_active_idx`(`is_active`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `hrmteammember` (
    `id` VARCHAR(191) NOT NULL,
    `team_id` VARCHAR(191) NOT NULL,
    `staff_id` VARCHAR(191) NOT NULL,
    `assigned_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    UNIQUE INDEX `HrmTeamMember_team_id_staff_id_key`(`team_id`, `staff_id`),
    INDEX `HrmTeamMember_staff_id_idx`(`staff_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `projectteam` (
    `id` VARCHAR(191) NOT NULL,
    `project_id` VARCHAR(191) NOT NULL,
    `team_id` VARCHAR(191) NOT NULL,
    `assigned_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    UNIQUE INDEX `ProjectTeam_project_id_team_id_key`(`project_id`, `team_id`),
    INDEX `ProjectTeam_team_id_idx`(`team_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `hrmteam` ADD CONSTRAINT `HrmTeam_leader_staff_id_fkey` FOREIGN KEY (`leader_staff_id`) REFERENCES `hrmstaff`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `hrmteammember` ADD CONSTRAINT `HrmTeamMember_team_id_fkey` FOREIGN KEY (`team_id`) REFERENCES `hrmteam`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `hrmteammember` ADD CONSTRAINT `HrmTeamMember_staff_id_fkey` FOREIGN KEY (`staff_id`) REFERENCES `hrmstaff`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `projectteam` ADD CONSTRAINT `ProjectTeam_project_id_fkey` FOREIGN KEY (`project_id`) REFERENCES `project`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `projectteam` ADD CONSTRAINT `ProjectTeam_team_id_fkey` FOREIGN KEY (`team_id`) REFERENCES `hrmteam`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
