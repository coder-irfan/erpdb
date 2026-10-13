ALTER TABLE `option`
  ADD COLUMN `duration_amount` INTEGER NULL,
  ADD COLUMN `duration_unit` VARCHAR(16) NULL;

-- Preserve existing standard duration options without asking users to re-enter them.
-- Legacy week-based terms become their equivalent number of days.
UPDATE `option`
SET
  `duration_amount` = CASE
    WHEN LOWER(`label`) REGEXP '^[[:space:]]*[0-9]+[[:space:]]*(weeks?|wks?)[[:space:]]*$'
      THEN CAST(SUBSTRING_INDEX(TRIM(`label`), ' ', 1) AS UNSIGNED) * 7
    ELSE CAST(SUBSTRING_INDEX(TRIM(`label`), ' ', 1) AS UNSIGNED)
  END,
  `duration_unit` = CASE
    WHEN LOWER(`label`) REGEXP '^[[:space:]]*[0-9]+[[:space:]]*(days?|d)[[:space:]]*$' THEN 'DAY'
    WHEN LOWER(`label`) REGEXP '^[[:space:]]*[0-9]+[[:space:]]*(weeks?|wks?)[[:space:]]*$' THEN 'DAY'
    WHEN LOWER(`label`) REGEXP '^[[:space:]]*[0-9]+[[:space:]]*(months?|mos?|mo)[[:space:]]*$' THEN 'MONTH'
    WHEN LOWER(`label`) REGEXP '^[[:space:]]*[0-9]+[[:space:]]*(years?|yrs?|y)[[:space:]]*$' THEN 'YEAR'
    ELSE NULL
  END
WHERE `category` = 'CONTRACT_DURATION'
  AND LOWER(`label`) REGEXP '^[[:space:]]*[0-9]+[[:space:]]*(days?|d|weeks?|wks?|months?|mos?|mo|years?|yrs?|y)[[:space:]]*$';
