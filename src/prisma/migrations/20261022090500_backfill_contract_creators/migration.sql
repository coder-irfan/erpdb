UPDATE `contract` AS `contract_record`
INNER JOIN `auditlog` AS `audit_record`
  ON JSON_UNQUOTE(JSON_EXTRACT(`audit_record`.`details`, '$.contractId')) = `contract_record`.`id`
SET `contract_record`.`created_by_user_id` = `audit_record`.`user_id`
WHERE `contract_record`.`created_by_user_id` IS NULL
  AND `audit_record`.`action` = 'CONTRACT_CREATED'
  AND `audit_record`.`user_id` IS NOT NULL;
