ALTER TABLE `task`
  MODIFY `project_id` VARCHAR(191) NULL;

ALTER TABLE `task`
  DROP FOREIGN KEY `Task_project_id_fkey`;

ALTER TABLE `task`
  ADD CONSTRAINT `Task_project_id_fkey`
  FOREIGN KEY (`project_id`) REFERENCES `project`(`id`)
  ON DELETE SET NULL ON UPDATE CASCADE;
