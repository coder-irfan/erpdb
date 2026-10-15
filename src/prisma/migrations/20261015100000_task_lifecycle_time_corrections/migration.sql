-- Preserve task time history and make corrections reversible instead of destructive.
ALTER TABLE `tasktimesheet`
  ADD COLUMN `is_reversed` BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN `reversed_at` DATETIME(3) NULL,
  ADD COLUMN `reversed_by_user_id` VARCHAR(191) NULL,
  ADD COLUMN `correction_reason` TEXT NULL,
  ADD COLUMN `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3);

CREATE INDEX `TaskTimesheet_task_id_is_reversed_idx` ON `tasktimesheet`(`task_id`, `is_reversed`);

INSERT INTO `option` (`id`, `label`, `value`, `category`, `color_code`, `sort_order`, `is_default`, `is_active`, `created_at`, `updated_at`)
SELECT 'task-status-cancelled', 'Cancelled', 'CANCELLED', 'TASK_STATUS', 'secondary', 5, false, true, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3)
WHERE NOT EXISTS (SELECT 1 FROM `option` WHERE `category` = 'TASK_STATUS' AND `value` = 'CANCELLED');

INSERT INTO `option` (`id`, `label`, `value`, `category`, `color_code`, `sort_order`, `is_default`, `is_active`, `created_at`, `updated_at`)
SELECT 'task-status-archived', 'Archived', 'ARCHIVED', 'TASK_STATUS', 'secondary', 6, false, true, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3)
WHERE NOT EXISTS (SELECT 1 FROM `option` WHERE `category` = 'TASK_STATUS' AND `value` = 'ARCHIVED');

INSERT INTO `permission` (`id`, `key`, `module`, `description`, `created_at`)
SELECT 'task-time-log-correction', 'tasks_time_logs:correct', 'Tasks', 'Correct or reverse task time logs', CURRENT_TIMESTAMP(3)
WHERE NOT EXISTS (SELECT 1 FROM `permission` WHERE `key` = 'tasks_time_logs:correct');

INSERT INTO `permission` (`id`, `key`, `module`, `description`, `created_at`)
SELECT 'task-history-reassignment', 'tasks:reassign_history', 'Tasks', 'Move a task with recorded time to another project', CURRENT_TIMESTAMP(3)
WHERE NOT EXISTS (SELECT 1 FROM `permission` WHERE `key` = 'tasks:reassign_history');
