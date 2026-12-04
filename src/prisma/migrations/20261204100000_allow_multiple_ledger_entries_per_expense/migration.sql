-- A posted expense needs both its debit and credit lines linked to the same
-- expense. The previous unique index allowed only one of those ledger lines.
CREATE INDEX `GeneralLedgerEntry_expense_id_idx` ON `generalledgerentry`(`expense_id`);

DROP INDEX `GeneralLedgerEntry_expense_id_key` ON `generalledgerentry`;
