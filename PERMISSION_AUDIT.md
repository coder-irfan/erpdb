# Permission Audit and Registry

The dashboard now has one canonical registry containing **237 permission keys across 12 modules**. Of those, **236 are assignable in the role UI** and the hidden `*` key is reserved for System Owner and Super Admin. The audit retained 73 existing keys for compatibility and added the following 164 keys.

## System (1)

- Platform access: `*` (hidden; System Owner and Super Admin only)

## HRM (26)

- Employee profiles: `hrm_staff:change_status`
- Teams: `hrm_team:read`, `hrm_team:manage`
- Employee profile tabs: `hrm_staff_salary:read`, `hrm_staff_contracts:read`, `hrm_staff_contracts:print`, `hrm_staff_attendance:read`
- Employee contracts: `hrm_contract:create`, `hrm_contract:update`, `hrm_contract:change_status`, `hrm_contract:delete`, `hrm_contract:print`
- Attendance and timesheets: `hrm_timesheet:create`, `hrm_timesheet:update`, `hrm_timesheet:bulk_update`, `hrm_timesheet:export_csv`, `hrm_timesheet:print`
- Leave requests: `hrm_leave:create`, `hrm_leave:update`, `hrm_leave:approve`
- Payroll: `hrm_payroll:generate`, `hrm_payroll:create`, `hrm_payroll:update`, `hrm_payroll:finalize`, `hrm_payroll:pay`, `hrm_payroll:print`
- HRM reports: `hrm_reports:export_csv`, `hrm_reports:print`

## Projects (13)

- Projects: `projects:create`, `projects:update`, `projects:change_status`
- Project detail tabs: `projects_members:read`, `projects_members:manage`, `projects_tasks:read`, `projects_contracts:read`, `projects_contracts:manage`, `projects_timesheets:read`, `projects_timesheets:attach`, `projects_finance:read`
- Compatibility bridges: `projects_members:write`, `projects_contracts:write`

## Contracts (22)

- Customer contracts: `contracts:create`, `contracts:update`, `contracts:change_status`, `contracts:print`, `contracts:audit`
- Other contracts: `contracts_other:read`, `contracts_other:create`, `contracts_other:update`, `contracts_other:change_status`, `contracts_other:delete`, `contracts_other:print`
- Contract invoices: `contracts_invoice:read`, `contracts_invoice:create`, `contracts_invoice:update`, `contracts_invoice:change_status`, `contracts_invoice:record_payment`, `contracts_invoice:delete`, `contracts_invoice:print`
- Contract notifications: `contracts_notification:read`, `contracts_notification:manage`
- Compatibility bridges: `contracts_invoice:write`, `contracts_notification:write`

## CRM (18)

- Clients: `crm_client:create`, `crm_client:update`
- Client detail tabs: `crm_client_projects:read`, `crm_client_contracts:read`, `crm_client_invoices:read`, `crm_client_activities:read`, `crm_client_activities:create`
- Leads: `crm_lead:create`, `crm_lead:update`, `crm_lead:change_status`, `crm_lead:convert`
- Lead detail tabs: `crm_lead_activities:read`, `crm_lead_activities:create`
- Visitors: `crm_visitor:create`, `crm_visitor:update`, `crm_visitor:checkout`, `crm_visitor:convert`, `crm_visitor:send_email`

## Tasks (11)

- Tasks: `tasks:create`, `tasks:update`, `tasks:change_status`, `tasks:assign_team`
- Time tracking: `tasks:log_hours`, `tasks_timesheets:attach`
- Task detail tabs: `tasks_subtasks:read`, `tasks_subtasks:manage`, `tasks_attachments:read`, `tasks_attachments:manage`, `tasks_comments:read`, `tasks_comments:manage`

## Finance (29)

- Income: `finance_income:create`, `finance_income:update`, `finance_income:mark_paid`, `finance_income:print`
- Expenses: `finance_expense:create`, `finance_expense:update`, `finance_expense:reject`, `finance_expense:print`, `finance_expense:download_attachment`
- Salary and payroll: `finance_salary:generate`, `finance_salary:create`, `finance_salary:update`, `finance_salary:finalize`, `finance_salary:pay`, `finance_salary:print`
- Loans: `finance_loan:create`, `finance_loan:update`, `finance_loan:change_status`, `finance_loan:approve_disburse`, `finance_loan:repay`, `finance_loan:print`
- Inventory: `finance_inventory:create`, `finance_inventory:update`, `finance_inventory:change_status`
- Inventory movements: `finance_inventory_movements:read`, `finance_inventory_movements:create`
- Asset handovers: `finance_inventory_handovers:print`
- Financial reports: `finance_reports:export_csv`, `finance_reports:export_pdf`, `finance_reports:print`

## Options (26)

- HRM staff positions: `options_hrm_positions:read`, `options_hrm_positions:manage`
- HRM leave types: `options_hrm_leave_types:read`, `options_hrm_leave_types:manage`
- HRM payroll options: `options_hrm_payroll:read`, `options_hrm_payroll:manage`
- CRM lead options: `options_crm_leads:read`, `options_crm_leads:manage`
- CRM visitor options: `options_crm_visitors:read`, `options_crm_visitors:manage`
- Contract types: `options_contract_types:read`, `options_contract_types:manage`
- Contract templates: `options_contract_templates:read`, `options_contract_templates:manage`
- Contract policies and clauses: `options_contract_policies:read`, `options_contract_policies:manage`
- Contract countries: `options_contract_countries:read`, `options_contract_countries:manage`
- Invoice options: `options_invoices:read`, `options_invoices:manage`
- Inventory categories: `options_inventory_categories:read`, `options_inventory_categories:manage`
- Income categories: `options_income_categories:read`, `options_income_categories:manage`
- Expense categories: `options_expense_categories:read`, `options_expense_categories:manage`

## Setup (6)

- Company setup: `setup_company:read`, `setup_company:update`, `setup_branding:update`
- Email and SMTP: `setup_email:read`, `setup_email:update`, `setup_email:test`

## Settings (11)

- Roles and permissions: `settings_roles:read`, `settings_roles:create`, `settings_roles:update_permissions`, `settings_roles:change_status`, `settings_roles:delete`
- Users and invitations: `settings_users:read`, `settings_users:invite`, `settings_users:assign_role`, `settings_users:change_status`, `settings_users:revoke_invitation`, `settings_users:remove_access`

## Audit (1)

- Audit logs: `audit:delete`

## Enforcement and compatibility

- The canonical source is `src/data/permissionRegistry.js`; seed data, labels, authorization helpers, and the role matrix consume the same keys.
- Existing broad keys remain assignable as compatibility permissions and imply the new granular keys. Seeded roles are expanded during seeding so existing access is preserved.
- Route handlers and server actions enforce action-specific keys. Detail APIs omit relational data when the matching nested-tab permission is absent.
- Export, PDF, print, payment, approval, status, bulk-edit, attachment, audit, and delete controls have separate checks in both the UI and server path.
- System Owner and Super Admin receive `*` and `all_permissions: true`; ordinary role create/update actions reject the wildcard permission ID.
- Run `npm run permissions:verify` to fail on duplicate registry keys, malformed entries, missing implication sources, an exposed/missing wildcard, or unregistered permission literals.
