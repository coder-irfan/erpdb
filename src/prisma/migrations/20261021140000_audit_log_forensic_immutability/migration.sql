-- Audit logs are retained as an append-only forensic record. The application database
-- identity may INSERT new events only; existing events can never be altered or erased.
-- Revoke the retired destructive permission from every role before removing it.
DELETE `rolepermission`
FROM `rolepermission`
INNER JOIN `permission` ON `permission`.`id` = `rolepermission`.`permission_id`
WHERE `permission`.`key` = 'audit:delete';

DELETE FROM `permission` WHERE `key` = 'audit:delete';

ALTER TABLE `auditlog`
  ADD COLUMN `entity_type` VARCHAR(64) NULL,
  ADD COLUMN `entity_id` VARCHAR(191) NULL;

-- Backfill searchable entity metadata from the structured payload used by existing events.
UPDATE `auditlog`
SET
  `entity_id` = COALESCE(
    JSON_UNQUOTE(JSON_EXTRACT(`details`, '$.entityId')),
    JSON_UNQUOTE(JSON_EXTRACT(`details`, '$.contractId')),
    JSON_UNQUOTE(JSON_EXTRACT(`details`, '$.invoiceId')),
    JSON_UNQUOTE(JSON_EXTRACT(`details`, '$.projectId')),
    JSON_UNQUOTE(JSON_EXTRACT(`details`, '$.taskId')),
    JSON_UNQUOTE(JSON_EXTRACT(`details`, '$.clientId')),
    JSON_UNQUOTE(JSON_EXTRACT(`details`, '$.leadId')),
    JSON_UNQUOTE(JSON_EXTRACT(`details`, '$.visitorId')),
    JSON_UNQUOTE(JSON_EXTRACT(`details`, '$.expenseId')),
    JSON_UNQUOTE(JSON_EXTRACT(`details`, '$.incomeId')),
    JSON_UNQUOTE(JSON_EXTRACT(`details`, '$.salaryId')),
    JSON_UNQUOTE(JSON_EXTRACT(`details`, '$.loanId')),
    JSON_UNQUOTE(JSON_EXTRACT(`details`, '$.inventoryId')),
    JSON_UNQUOTE(JSON_EXTRACT(`details`, '$.movementId')),
    JSON_UNQUOTE(JSON_EXTRACT(`details`, '$.leaveId')),
    JSON_UNQUOTE(JSON_EXTRACT(`details`, '$.staffId')),
    JSON_UNQUOTE(JSON_EXTRACT(`details`, '$.roleId')),
    JSON_UNQUOTE(JSON_EXTRACT(`details`, '$.userId')),
    JSON_UNQUOTE(JSON_EXTRACT(`details`, '$.activityId'))
  ),
  `entity_type` = CASE
    WHEN JSON_EXTRACT(`details`, '$.entityType') IS NOT NULL THEN JSON_UNQUOTE(JSON_EXTRACT(`details`, '$.entityType'))
    WHEN JSON_EXTRACT(`details`, '$.contractId') IS NOT NULL THEN IF(`module` = 'HRM', 'STAFF_CONTRACT', 'CONTRACT')
    WHEN JSON_EXTRACT(`details`, '$.invoiceId') IS NOT NULL THEN 'INVOICE'
    WHEN JSON_EXTRACT(`details`, '$.projectId') IS NOT NULL THEN 'PROJECT'
    WHEN JSON_EXTRACT(`details`, '$.taskId') IS NOT NULL THEN 'TASK'
    WHEN JSON_EXTRACT(`details`, '$.clientId') IS NOT NULL THEN 'CRM_CLIENT'
    WHEN JSON_EXTRACT(`details`, '$.leadId') IS NOT NULL THEN 'CRM_LEAD'
    WHEN JSON_EXTRACT(`details`, '$.visitorId') IS NOT NULL THEN 'CRM_VISITOR'
    WHEN JSON_EXTRACT(`details`, '$.expenseId') IS NOT NULL THEN 'FINANCE_EXPENSE'
    WHEN JSON_EXTRACT(`details`, '$.incomeId') IS NOT NULL THEN 'FINANCE_INCOME'
    WHEN JSON_EXTRACT(`details`, '$.salaryId') IS NOT NULL THEN 'FINANCE_SALARY'
    WHEN JSON_EXTRACT(`details`, '$.loanId') IS NOT NULL THEN 'FINANCE_LOAN'
    WHEN JSON_EXTRACT(`details`, '$.inventoryId') IS NOT NULL THEN 'INVENTORY_ITEM'
    WHEN JSON_EXTRACT(`details`, '$.movementId') IS NOT NULL THEN 'INVENTORY_MOVEMENT'
    WHEN JSON_EXTRACT(`details`, '$.leaveId') IS NOT NULL THEN 'LEAVE_REQUEST'
    WHEN JSON_EXTRACT(`details`, '$.staffId') IS NOT NULL THEN 'STAFF_MEMBER'
    WHEN JSON_EXTRACT(`details`, '$.roleId') IS NOT NULL THEN 'ROLE'
    WHEN JSON_EXTRACT(`details`, '$.userId') IS NOT NULL THEN 'USER'
    WHEN JSON_EXTRACT(`details`, '$.activityId') IS NOT NULL THEN 'CRM_ACTIVITY'
    ELSE NULL
  END
WHERE `details` IS NOT NULL;

CREATE INDEX `AuditLog_entity_created_at_idx` ON `auditlog`(`entity_type`, `entity_id`, `created_at`);
CREATE INDEX `AuditLog_action_created_at_idx` ON `auditlog`(`action`, `created_at`);
CREATE INDEX `AuditLog_created_at_idx` ON `auditlog`(`created_at`);

-- Application-level checks are insufficient for an audit trail. These triggers protect
-- the table from accidental or deliberate UPDATE/DELETE statements by every database client.
CREATE TRIGGER `AuditLog_prevent_update`
BEFORE UPDATE ON `auditlog`
FOR EACH ROW
SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Audit logs are append-only and cannot be updated';

CREATE TRIGGER `AuditLog_prevent_delete`
BEFORE DELETE ON `auditlog`
FOR EACH ROW
SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Audit logs are append-only and cannot be deleted';
