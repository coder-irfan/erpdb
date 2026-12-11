const permission = (key, module, section, description, options = {}) => ({
  key,
  module,
  section,
  description,
  impliedBy: options.impliedBy || [],
  legacy: options.legacy === true,
  visible: options.visible !== false
})

// Legacy grants remain enforceable for existing roles, but must never be
// offered when an administrator creates or edits a role. Broad grants make
// it too easy to bypass the granular access model.
const legacy = (key, module, description) =>
  permission(key, module, 'Module-wide access', description, { legacy: true, visible: false })

const groupedPermissions = (module, section, entries) =>
  entries.map(([key, description]) => permission(key, module, section, description))

export const permissionRegistry = [
  permission('*', 'System', 'Platform access', 'Unrestricted access to every current and future permission', {
    visible: false
  }),

  permission('dashboard:read', 'Dashboard', 'Dashboard', 'View ERP dashboard analytics'),
  permission(
    'dashboard_personal:read',
    'Dashboard',
    'Dashboard data',
    'View own assigned work, attendance, and leave dashboard metrics',
    { impliedBy: ['dashboard:read'] }
  ),
  ...groupedPermissions('Dashboard', 'Dashboard data', [
    ['dashboard_operations:read', 'View operational dashboard metrics'],
    ['dashboard_finance_summary:read', 'View high-level finance dashboard metrics'],
    ['dashboard_finance_detail:read', 'View detailed finance dashboard charts and receivables'],
    ['dashboard_payroll:read', 'View payroll dashboard metrics'],
    ['dashboard_hr:read', 'View workforce dashboard metrics'],
    ['dashboard_sales:read', 'View sales and pipeline dashboard metrics'],
    ['dashboard_inventory:read', 'View inventory and stock-control dashboard metrics'],
    ['dashboard_project_profitability:read', 'View project profitability dashboard metrics']
  ]),

  legacy('hrm:read', 'HRM', 'Legacy module-wide HRM read access'),
  legacy('hrm:write', 'HRM', 'Legacy module-wide HRM create and update access'),
  legacy('hrm:delete', 'HRM', 'Legacy module-wide HRM delete access'),
  permission('hrm_staff:read', 'HRM', 'Employee profiles', 'View employee profiles and staff lists', {
    impliedBy: ['hrm:read']
  }),
  permission('hrm_staff:create', 'HRM', 'Employee profiles', 'Create employee profiles', {
    impliedBy: ['hrm:write']
  }),
  permission('hrm_staff:update', 'HRM', 'Employee profiles', 'Update employee profiles', {
    impliedBy: ['hrm:write']
  }),
  permission('hrm_staff:change_status', 'HRM', 'Employee profiles', 'Activate, archive, or offboard employees', {
    impliedBy: ['hrm:write']
  }),
  permission('hrm_staff:delete', 'HRM', 'Employee profiles', 'Delete eligible employee profiles', {
    impliedBy: ['hrm:delete']
  }),
  permission('hrm_team:read', 'HRM', 'Teams', 'View company teams and their members', {
    impliedBy: ['hrm:read']
  }),
  permission('hrm_team:manage', 'HRM', 'Teams', 'Create, edit, archive, and staff company teams', {
    impliedBy: ['hrm:write']
  }),
  permission('hrm_staff_documents:read', 'HRM', 'Employee profile tabs', 'View employee documents', {
    impliedBy: ['hrm:read']
  }),
  permission(
    'hrm_staff_documents:manage',
    'HRM',
    'Employee profile tabs',
    'Upload, replace, and delete employee documents',
    {
      impliedBy: ['hrm_staff:update', 'hrm:write']
    }
  ),
  permission('hrm_staff_salary:read', 'HRM', 'Employee profile tabs', 'View salary details in employee profiles', {
    impliedBy: ['hrm:read']
  }),
  permission(
    'hrm_staff_contracts:read',
    'HRM',
    'Employee profile tabs',
    'View the Contracts tab in employee profiles',
    {
      impliedBy: ['hrm_contract:read', 'hrm:read']
    }
  ),
  permission('hrm_staff_contracts:print', 'HRM', 'Employee profile tabs', 'Print contracts from employee profiles', {
    impliedBy: ['hrm_contract:read', 'hrm:read']
  }),
  permission(
    'hrm_staff_attendance:read',
    'HRM',
    'Employee profile tabs',
    'View the Attendance tab in employee profiles',
    {
      impliedBy: ['hrm_timesheet:read', 'hrm:read']
    }
  ),
  permission('hrm_contract:read', 'HRM', 'Employee contracts', 'View employee contracts', {
    impliedBy: ['hrm:read']
  }),
  legacy('hrm_contract:write', 'HRM', 'Legacy employee contract create and update access'),
  permission('hrm_contract:create', 'HRM', 'Employee contracts', 'Create employee contracts', {
    impliedBy: ['hrm_contract:write', 'hrm:write']
  }),
  permission('hrm_contract:update', 'HRM', 'Employee contracts', 'Update employee contracts', {
    impliedBy: ['hrm_contract:write', 'hrm:write']
  }),
  permission('hrm_contract:change_status', 'HRM', 'Employee contracts', 'Change employee contract status', {
    impliedBy: ['hrm_contract:write', 'hrm:write']
  }),
  permission('hrm_contract:delete', 'HRM', 'Employee contracts', 'Delete eligible employee contracts', {
    impliedBy: ['hrm:delete']
  }),
  permission('hrm_contract:print', 'HRM', 'Employee contracts', 'Print employee contracts', {
    impliedBy: ['hrm_contract:read', 'hrm:read']
  }),
  permission('hrm_timesheet:read', 'HRM', 'Attendance & timesheets', 'View attendance and timesheets', {
    impliedBy: ['hrm:read']
  }),
  legacy('hrm_timesheet:write', 'HRM', 'Legacy attendance and timesheet write access'),
  permission('hrm_timesheet:create', 'HRM', 'Attendance & timesheets', 'Create attendance and timesheet records', {
    impliedBy: ['hrm_timesheet:write', 'hrm:write']
  }),
  permission('hrm_timesheet:update', 'HRM', 'Attendance & timesheets', 'Update attendance and timesheet records', {
    impliedBy: ['hrm_timesheet:write', 'hrm:write']
  }),
  permission(
    'hrm_timesheet:bulk_update',
    'HRM',
    'Attendance & timesheets',
    'Bulk edit attendance and timesheet records',
    {
      impliedBy: ['hrm_timesheet:write', 'hrm:write']
    }
  ),
  permission('hrm_timesheet:delete', 'HRM', 'Attendance & timesheets', 'Delete attendance and timesheet records', {
    impliedBy: ['hrm:delete']
  }),
  permission('hrm_timesheet:export_csv', 'HRM', 'Attendance & timesheets', 'Export attendance and timesheets to CSV', {
    impliedBy: ['hrm_timesheet:read', 'hrm:read']
  }),
  permission('hrm_timesheet:print', 'HRM', 'Attendance & timesheets', 'Print attendance and timesheet reports', {
    impliedBy: ['hrm_timesheet:read', 'hrm:read']
  }),
  permission('hrm_leave:read', 'HRM', 'Leave requests', 'View leave requests and balances', {
    impliedBy: ['hrm:read']
  }),
  legacy('hrm_leave:write', 'HRM', 'Legacy leave request write and approval access'),
  permission('hrm_leave:create', 'HRM', 'Leave requests', 'Create leave requests', {
    impliedBy: ['hrm_leave:write', 'hrm:write']
  }),
  permission('hrm_leave:update', 'HRM', 'Leave requests', 'Update leave requests', {
    impliedBy: ['hrm_leave:write', 'hrm:write']
  }),
  permission('hrm_leave:approve', 'HRM', 'Leave requests', 'Approve or reject leave requests', {
    impliedBy: ['hrm_leave:write', 'hrm:write']
  }),
  permission('hrm_leave:cancel_approved', 'HRM', 'Leave requests', 'Cancel approved future leave requests', {
    impliedBy: []
  }),
  permission('hrm_payroll:read', 'HRM', 'Payroll', 'View payroll and payslips', {
    impliedBy: ['hrm:read']
  }),
  legacy('hrm_payroll:write', 'HRM', 'Legacy payroll write access'),
  permission('hrm_payroll:generate', 'HRM', 'Payroll', 'Generate monthly payroll', {
    impliedBy: ['hrm_payroll:write', 'hrm:write']
  }),
  permission('hrm_payroll:create', 'HRM', 'Payroll', 'Create individual salary records', {
    impliedBy: ['hrm_payroll:write', 'hrm:write']
  }),
  permission('hrm_payroll:update', 'HRM', 'Payroll', 'Update salary records and adjustments', {
    impliedBy: ['hrm_payroll:write', 'hrm:write']
  }),
  permission('hrm_payroll:finalize', 'HRM', 'Payroll', 'Finalize monthly payroll', {
    impliedBy: ['hrm_payroll:write', 'hrm:write']
  }),
  permission('hrm_payroll:pay', 'HRM', 'Payroll', 'Mark salaries as paid', {
    impliedBy: ['hrm_payroll:write', 'hrm:write']
  }),
  permission('hrm_payroll:delete', 'HRM', 'Payroll', 'Delete eligible salary records', {
    impliedBy: ['hrm:delete']
  }),
  permission('hrm_payroll:print', 'HRM', 'Payroll', 'Print salary payslips', {
    impliedBy: ['hrm_payroll:read', 'hrm:read']
  }),
  permission('hrm_reports:read', 'HRM', 'HRM reports', 'View HRM analytical reports', {
    impliedBy: ['hrm:read']
  }),
  permission('hrm_reports:export_csv', 'HRM', 'HRM reports', 'Export HRM reports to CSV', {
    impliedBy: ['hrm_reports:read', 'hrm:read']
  }),
  permission('hrm_reports:print', 'HRM', 'HRM reports', 'Print HRM reports', {
    impliedBy: ['hrm_reports:read', 'hrm:read']
  }),
  ...groupedPermissions('HRM', 'Employee data visibility', [
    ['hrm_staff_personal:read', 'View staff directory and work contact details'],
    ['hrm_staff_private_identity:read', 'View staff identity, address, education, and guarantor details'],
    ['hrm_staff_compensation:read', 'View project pay and commission compensation details'],
    ['hrm_staff_bank_details:read', 'View staff payment and bank details'],
    ['hrm_staff_employment_terms:read', 'View employment terms and private staff contract details']
  ]),
  ...groupedPermissions('HRM', 'Employee data changes', [
    ['hrm_staff_personal:update', 'Update staff profile and work contact details'],
    ['hrm_staff_employment:update', 'Update staff employment details'],
    ['hrm_staff_private_identity:update', 'Update staff identity, address, education, and guarantor details'],
    ['hrm_staff_compensation:update', 'Update staff salary, project pay, and compensation'],
    ['hrm_staff_bank_details:update', 'Update staff payment and bank details']
  ]),
  ...groupedPermissions('HRM', 'Attendance scopes', [
    ['hrm_timesheet:read_own', 'View own attendance and timesheets'],
    ['hrm_timesheet:read_team', 'View team attendance and timesheets'],
    ['hrm_timesheet:create_own', 'Create own attendance and timesheets'],
    ['hrm_timesheet:update_own', 'Update own attendance and timesheets']
  ]),
  ...groupedPermissions('HRM', 'Leave scopes', [
    ['hrm_leave:read_own', 'View own leave requests and balances'],
    ['hrm_leave:read_team', 'View team leave requests and balances'],
    ['hrm_leave:approve_team', 'Approve team leave requests']
  ]),
  ...groupedPermissions('HRM', 'Staff contracts', [
    ['hrm_contract_terms:read', 'View staff contract terms'],
    ['hrm_contract_compensation:read', 'View staff contract salary and commission clauses'],
    ['hrm_contract_document:read', 'View staff contract documents'],
    ['hrm_contract:approve', 'Approve staff contracts'],
    ['hrm_contract:sign', 'Record staff contract signatures'],
    ['hrm_contract:terminate', 'Terminate staff contracts']
  ]),
  ...groupedPermissions('HRM', 'Payroll data', [
    ['payroll_run:read', 'View payroll runs and processing status'],
    ['payroll_employee_amounts:read', 'View employee payroll amounts'],
    ['payroll_payslip:read_own', 'View own payslip'],
    ['payroll_payslip:read_all', 'View all staff payslips'],
    ['payroll_deductions:read', 'View payroll deductions and loan recoveries'],
    ['payroll_bank_export:read', 'View or export payroll bank-payment files'],
    ['payroll:review', 'Review payroll before finalization']
  ]),

  permission('projects:read', 'Projects', 'Projects', 'View projects'),
  legacy('projects:write', 'Projects', 'Legacy project create and update access'),
  permission('projects:create', 'Projects', 'Projects', 'Create projects', { impliedBy: ['projects:write'] }),
  permission('projects:update', 'Projects', 'Projects', 'Update projects', { impliedBy: ['projects:write'] }),
  permission('projects:change_status', 'Projects', 'Projects', 'Change project status', {
    impliedBy: ['projects:write']
  }),
  permission('projects:delete', 'Projects', 'Projects', 'Delete eligible projects'),
  permission('projects_members:read', 'Projects', 'Project detail tabs', 'View project team members', {
    impliedBy: []
  }),
  permission('projects_members:manage', 'Projects', 'Project detail tabs', 'Assign and remove project team members', {
    impliedBy: ['projects_members:write', 'projects:write']
  }),
  legacy('projects_members:write', 'Projects', 'Legacy project member assignment access'),
  permission('projects_tasks:read', 'Projects', 'Project detail tabs', 'View the Tasks tab in project details', {
    impliedBy: ['tasks:read']
  }),
  permission('projects_contracts:read', 'Projects', 'Project detail tabs', 'View linked project contracts', {
    impliedBy: ['contracts:read']
  }),
  permission('projects_contracts:manage', 'Projects', 'Project detail tabs', 'Link and unlink project contracts', {
    impliedBy: ['projects_contracts:write', 'projects:write']
  }),
  legacy('projects_contracts:write', 'Projects', 'Legacy linked project contract write access'),
  permission('projects_timesheets:read', 'Projects', 'Project detail tabs', 'View project timesheets', {
    impliedBy: ['hrm_timesheet:read']
  }),
  permission('projects_timesheets:attach', 'Projects', 'Project detail tabs', 'Attach project timesheets to tasks', {
    impliedBy: ['tasks:write', 'projects:write']
  }),
  permission('projects_finance:read', 'Projects', 'Project detail tabs', 'View project income and expense summaries', {
    impliedBy: ['finance:read']
  }),
  permission('projects_commissions:read', 'Projects', 'Project commissions', 'View project commission records', {
    impliedBy: ['projects:read', 'hrm_contract:read', 'finance_salary:read']
  }),
  permission('projects_commissions:manage', 'Projects', 'Project commissions', 'Create and cancel draft commissions', {
    impliedBy: ['projects:update', 'projects:write']
  }),
  permission('projects_commissions:approve', 'Projects', 'Project commissions', 'Approve commissions for payroll', {
    impliedBy: ['finance_salary:update', 'finance_salary:write', 'hrm_payroll:write']
  }),
  permission('projects_commissions:reverse', 'Projects', 'Project commissions', 'Reverse eligible commission records', {
    impliedBy: ['finance_salary:reverse']
  }),
  ...groupedPermissions('Projects', 'Project scopes', [
    ['projects:read_assigned', 'View projects where the user is assigned as a member'],
    ['projects:read_managed', 'View projects managed by the user']
  ]),
  ...groupedPermissions('Projects', 'Project financial visibility', [
    ['projects_budget:read', 'View project budget, value, currency, and exchange rate'],
    ['projects_financials:read', 'View project financial totals'],
    ['projects_income:read', 'View project income and collected revenue'],
    ['projects_expenses:read', 'View project expenses and costs'],
    ['projects_receivables:read', 'View project pending collections and receivables'],
    ['projects_profitability:read', 'View project margin and profit'],
    ['projects_client_contact:read', 'View client contact information on projects']
  ]),
  ...groupedPermissions('Projects', 'Project contract visibility', [
    ['projects_contract_terms:read', 'View linked project contract scope and terms'],
    ['projects_contract_value:read', 'View linked project contract amounts and payment terms'],
    ['projects_contract_document:read', 'View linked project contract documents']
  ]),
  ...groupedPermissions('Projects', 'Project team and commission controls', [
    ['projects_team:read', 'View project team roles and assignments'],
    ['projects_team_roles:manage', 'Manage project team roles'],
    ['projects_commissions_amounts:read', 'View project commission amounts']
  ]),

  permission('contracts:read', 'Contracts', 'Customer contracts', 'View customer contracts'),
  legacy('contracts:write', 'Contracts', 'Legacy contract and invoice write access'),
  permission('contracts:create', 'Contracts', 'Customer contracts', 'Create customer contracts', {
    impliedBy: ['contracts:write']
  }),
  permission('contracts:update', 'Contracts', 'Customer contracts', 'Update customer contracts', {
    impliedBy: ['contracts:write']
  }),
  permission('contracts:change_status', 'Contracts', 'Customer contracts', 'Change or terminate customer contracts', {
    impliedBy: ['contracts:write']
  }),
  permission('contracts:delete', 'Contracts', 'Customer contracts', 'Delete eligible customer contracts'),
  permission('contracts:print', 'Contracts', 'Customer contracts', 'Print customer contract documents', {
    impliedBy: ['contracts:read']
  }),
  permission('contracts:audit', 'Contracts', 'Customer contracts', 'Run the contract expiration audit', {
    impliedBy: ['contracts:write']
  }),
  permission('contracts_other:read', 'Contracts', 'Other contracts', 'View vendor, lease, and other contracts', {
    impliedBy: ['contracts:read']
  }),
  permission('contracts_other:create', 'Contracts', 'Other contracts', 'Create vendor, lease, and other contracts', {
    impliedBy: ['contracts:write']
  }),
  permission('contracts_other:update', 'Contracts', 'Other contracts', 'Update vendor, lease, and other contracts', {
    impliedBy: ['contracts:write']
  }),
  permission('contracts_other:change_status', 'Contracts', 'Other contracts', 'Change or terminate other contracts', {
    impliedBy: ['contracts:write']
  }),
  permission('contracts_other:delete', 'Contracts', 'Other contracts', 'Delete eligible other contracts', {
    impliedBy: ['contracts:delete']
  }),
  permission('contracts_other:print', 'Contracts', 'Other contracts', 'Print other contract documents', {
    impliedBy: ['contracts:read']
  }),
  permission('contracts_invoice:read', 'Contracts', 'Contract invoices', 'View contract invoices', {
    impliedBy: ['contracts:read', 'finance:read']
  }),
  legacy('contracts_invoice:write', 'Contracts', 'Legacy contract invoice write access'),
  permission('contracts_invoice:create', 'Contracts', 'Contract invoices', 'Create contract invoices', {
    impliedBy: ['contracts_invoice:write', 'contracts:write', 'finance:write']
  }),
  permission('contracts_invoice:update', 'Contracts', 'Contract invoices', 'Update contract invoices', {
    impliedBy: ['contracts_invoice:write', 'contracts:write', 'finance:write']
  }),
  permission('contracts_invoice:change_status', 'Contracts', 'Contract invoices', 'Change contract invoice status', {
    impliedBy: ['contracts_invoice:write', 'contracts:write', 'finance:write']
  }),
  permission('contracts_invoice:record_payment', 'Contracts', 'Contract invoices', 'Record contract invoice payments', {
    impliedBy: ['contracts_invoice:write', 'contracts:write', 'finance:write']
  }),
  permission('contracts_invoice:delete', 'Contracts', 'Contract invoices', 'Delete eligible contract invoices', {
    impliedBy: ['contracts:delete', 'finance:delete']
  }),
  permission('contracts_invoice:print', 'Contracts', 'Contract invoices', 'Print or download contract invoices', {
    impliedBy: ['contracts_invoice:read', 'contracts:read', 'finance:read']
  }),
  permission(
    'contracts_notification:read',
    'Contracts',
    'Contract notifications',
    'View contract expiration notifications',
    {
      impliedBy: ['contracts:read']
    }
  ),
  permission(
    'contracts_notification:manage',
    'Contracts',
    'Contract notifications',
    'Manage contract expiration notifications',
    {
      impliedBy: ['contracts_notification:write', 'contracts:write']
    }
  ),
  legacy('contracts_notification:write', 'Contracts', 'Legacy contract notification write access'),
  ...groupedPermissions('Contracts', 'Commercial data visibility', [
    ['contracts_scope:read', 'View contract operational scope and dates'],
    ['contracts_value:read', 'View contract values and currency amounts'],
    ['contracts_payment_terms:read', 'View contract payment terms and schedules'],
    ['contracts_document:read', 'View contract documents and confidential clauses'],
    ['contracts_invoice_amounts:read', 'View invoice amounts and balances'],
    ['contracts_invoice_payment_details:read', 'View invoice payment method and receipt details']
  ]),
  ...groupedPermissions('Contracts', 'Invoice financial controls', [
    ['contracts_invoice:approve', 'Approve invoices before issue'],
    ['contracts_invoice:void', 'Void eligible invoices'],
    ['contracts_invoice:credit_note', 'Issue invoice credit notes or reversals'],
    ['contracts_invoice:export', 'Export invoice data']
  ]),

  legacy('crm:read', 'CRM', 'Legacy module-wide CRM read access'),
  legacy('crm:write', 'CRM', 'Legacy module-wide CRM create and update access'),
  legacy('crm:delete', 'CRM', 'Legacy module-wide CRM delete access'),
  permission('crm_overview:read', 'CRM', 'CRM workspace', 'View the combined CRM overview', {
    impliedBy: ['crm:read']
  }),
  permission('crm_client:read', 'CRM', 'Clients', 'View clients', { impliedBy: ['crm:read'] }),
  legacy('crm_client:write', 'CRM', 'Legacy client create and update access'),
  permission('crm_client:create', 'CRM', 'Clients', 'Create clients', {
    impliedBy: ['crm_client:write', 'crm:write']
  }),
  permission('crm_client:update', 'CRM', 'Clients', 'Update clients and their status', {
    impliedBy: ['crm_client:write', 'crm:write']
  }),
  permission('crm_client:delete', 'CRM', 'Clients', 'Delete eligible clients', { impliedBy: ['crm:delete'] }),
  permission('crm_client_projects:read', 'CRM', 'Client detail tabs', 'View the Projects tab in client details', {
    impliedBy: ['crm:read']
  }),
  permission('crm_client_contracts:read', 'CRM', 'Client detail tabs', 'View the Contracts tab in client details', {
    impliedBy: ['crm:read']
  }),
  permission(
    'crm_client_invoices:read',
    'CRM',
    'Client detail tabs',
    'View the Invoices and finance tab in client details',
    {
      impliedBy: ['crm:read']
    }
  ),
  permission('crm_client_activities:read', 'CRM', 'Client detail tabs', 'View client activity history', {
    impliedBy: ['crm:read']
  }),
  permission('crm_client_activities:create', 'CRM', 'Client detail tabs', 'Log client activities', {
    impliedBy: ['crm_client:write', 'crm:write']
  }),
  permission('crm_lead:read', 'CRM', 'Leads', 'View leads and pipeline activity', { impliedBy: ['crm:read'] }),
  legacy('crm_lead:write', 'CRM', 'Legacy lead create and update access'),
  permission('crm_lead:create', 'CRM', 'Leads', 'Create leads', { impliedBy: ['crm_lead:write', 'crm:write'] }),
  permission('crm_lead:update', 'CRM', 'Leads', 'Update leads', { impliedBy: ['crm_lead:write', 'crm:write'] }),
  permission('crm_lead:change_status', 'CRM', 'Leads', 'Change lead pipeline status', {
    impliedBy: ['crm_lead:write', 'crm:write']
  }),
  permission('crm_lead:convert', 'CRM', 'Leads', 'Convert qualified leads to clients', {
    impliedBy: ['crm_lead:write', 'crm:write']
  }),
  permission('crm_lead:delete', 'CRM', 'Leads', 'Delete unconverted leads', { impliedBy: ['crm:delete'] }),
  permission('crm_lead_activities:read', 'CRM', 'Lead detail tabs', 'View lead activity history', {
    impliedBy: ['crm_lead:read', 'crm:read']
  }),
  permission('crm_lead_activities:create', 'CRM', 'Lead detail tabs', 'Log lead activities', {
    impliedBy: ['crm_lead:write', 'crm:write']
  }),
  permission('crm_visitor:read', 'CRM', 'Visitors', 'View front-desk visitors', { impliedBy: ['crm:read'] }),
  legacy('crm_visitor:write', 'CRM', 'Legacy visitor create and update access'),
  permission('crm_visitor:create', 'CRM', 'Visitors', 'Check in visitors', {
    impliedBy: ['crm_visitor:write', 'crm:write']
  }),
  permission('crm_visitor:update', 'CRM', 'Visitors', 'Update visitor records', {
    impliedBy: ['crm_visitor:write', 'crm:write']
  }),
  permission('crm_visitor:checkout', 'CRM', 'Visitors', 'Check out visitors', {
    impliedBy: ['crm_visitor:write', 'crm:write']
  }),
  permission('crm_visitor:convert', 'CRM', 'Visitors', 'Convert visitors to leads', {
    impliedBy: ['crm_visitor:write', 'crm:write']
  }),
  permission('crm_visitor:send_email', 'CRM', 'Visitors', 'Compose follow-up email for visitors', {
    impliedBy: ['crm_visitor:write', 'crm:write']
  }),
  permission('crm_visitor:delete', 'CRM', 'Visitors', 'Delete visitor records', { impliedBy: ['crm:delete'] }),
  ...groupedPermissions('CRM', 'Client data visibility', [
    ['crm_client_contacts:read', 'View client contact details'],
    ['crm_client_financials:read', 'View client revenue and financial totals'],
    ['crm_client_payment_history:read', 'View client payment history']
  ]),
  ...groupedPermissions('CRM', 'Lead data visibility', [
    ['crm_lead_contact:read', 'View lead contact details'],
    ['crm_lead_value:read', 'View lead expected value'],
    ['crm_lead_margin:read', 'View lead estimated margin'],
    ['crm_lead_assignment:manage', 'Assign and reassign leads'],
    ['crm_lead:export', 'Export lead data']
  ]),

  permission('tasks:read', 'Tasks', 'Tasks', 'View all tasks'),
  permission('tasks:read_assigned', 'Tasks', 'Tasks', 'View assigned tasks'),
  legacy('tasks:write', 'Tasks', 'Legacy task create, update, and collaboration access'),
  permission('tasks:create', 'Tasks', 'Tasks', 'Create tasks', { impliedBy: ['tasks:write'] }),
  permission('tasks:update', 'Tasks', 'Tasks', 'Update task details and assignees', { impliedBy: ['tasks:write'] }),
  permission('tasks:change_status', 'Tasks', 'Tasks', 'Change task status', {
    impliedBy: ['tasks:write', 'tasks:read_assigned']
  }),
  permission('tasks:log_hours', 'Tasks', 'Time tracking', 'Log hours against tasks', {
    impliedBy: ['tasks:write', 'tasks:read_assigned']
  }),
  permission('tasks_time_logs:correct', 'Tasks', 'Time tracking', 'Correct or reverse task time logs', {
    impliedBy: ['tasks:write']
  }),
  permission('tasks:reassign_history', 'Tasks', 'Tasks', 'Move a task with recorded time to another project', {
    impliedBy: ['tasks:write']
  }),
  permission('tasks_timesheets:attach', 'Tasks', 'Time tracking', 'Attach approved timesheets to tasks', {
    impliedBy: ['tasks:write', 'tasks:read_assigned']
  }),
  permission('tasks_subtasks:read', 'Tasks', 'Task detail tabs', 'View task subtasks', {
    impliedBy: ['tasks:read', 'tasks:read_assigned']
  }),
  permission('tasks_subtasks:manage', 'Tasks', 'Task detail tabs', 'Create, update, complete, and delete subtasks', {
    impliedBy: ['tasks:write', 'tasks:read_assigned']
  }),
  permission('tasks_attachments:read', 'Tasks', 'Task detail tabs', 'View and download task attachments', {
    impliedBy: ['tasks:read', 'tasks:read_assigned']
  }),
  permission('tasks_attachments:manage', 'Tasks', 'Task detail tabs', 'Add, replace, and delete task attachments', {
    impliedBy: ['tasks:write', 'tasks:read_assigned']
  }),
  permission('tasks_comments:read', 'Tasks', 'Task detail tabs', 'View task comments and activity', {
    impliedBy: ['tasks:read', 'tasks:read_assigned']
  }),
  permission('tasks_comments:manage', 'Tasks', 'Task detail tabs', 'Add, update, and delete task comments', {
    impliedBy: ['tasks:write', 'tasks:read_assigned']
  }),
  permission('tasks:delete', 'Tasks', 'Tasks', 'Delete eligible tasks'),
  permission('tasks:assign_team', 'Tasks', 'Tasks', 'Assign work to members of an attached team'),
  ...groupedPermissions('Tasks', 'Task scopes', [
    ['tasks:read_own', 'View tasks created by the user'],
    ['tasks:read_project', 'View tasks in assigned projects'],
    ['tasks_time_logs:read_own', 'View own task time logs'],
    ['tasks_time_logs:read_team', 'View team task time logs'],
    ['tasks_time_logs:read_all', 'View all task time logs']
  ]),
  ...groupedPermissions('Tasks', 'Task sensitive data', [
    ['tasks_estimates:read', 'View task estimates and planned hours'],
    ['tasks_estimates:update', 'Update task estimates and planned hours'],
    ['tasks_assignees:manage', 'Manage task assignees'],
    ['tasks:export', 'Export task data']
  ]),

  legacy('finance:read', 'Finance', 'Legacy module-wide finance read access'),
  legacy('finance:write', 'Finance', 'Legacy module-wide finance create and update access'),
  legacy('finance:delete', 'Finance', 'Legacy module-wide finance delete access'),
  permission('finance_income:read', 'Finance', 'Income', 'View income records', { impliedBy: ['finance:read'] }),
  legacy('finance_income:write', 'Finance', 'Legacy income create and update access'),
  permission('finance_income:create', 'Finance', 'Income', 'Create income records', {
    impliedBy: ['finance_income:write', 'finance:write']
  }),
  permission('finance_income:update', 'Finance', 'Income', 'Update income records', {
    impliedBy: ['finance_income:write', 'finance:write']
  }),
  permission('finance_income:mark_paid', 'Finance', 'Income', 'Mark income records as received', {
    impliedBy: ['finance_income:write', 'finance:write']
  }),
  permission('finance_income:reverse', 'Finance', 'Income', 'Reverse or refund a posted income receipt', {
    impliedBy: ['finance_income:write', 'finance:write']
  }),
  permission('finance_income:delete', 'Finance', 'Income', 'Delete eligible income records', {
    impliedBy: ['finance:delete']
  }),
  permission('finance_income:print', 'Finance', 'Income', 'Print income receipts', {
    impliedBy: ['finance_income:read', 'finance:read']
  }),
  permission('finance_expense:read', 'Finance', 'Expenses', 'View expense records', { impliedBy: ['finance:read'] }),
  legacy('finance_expense:write', 'Finance', 'Legacy expense create and update access'),
  permission('finance_expense:create', 'Finance', 'Expenses', 'Create expense requests', {
    impliedBy: ['finance_expense:write', 'finance:write']
  }),
  permission('finance_expense:update', 'Finance', 'Expenses', 'Update expense requests', {
    impliedBy: ['finance_expense:write', 'finance:write']
  }),
  permission('finance_expense:approve', 'Finance', 'Expenses', 'Approve expense requests'),
  permission('finance_expense:reject', 'Finance', 'Expenses', 'Reject expense requests', {
    impliedBy: ['finance_expense:approve']
  }),
  permission('finance_expense:pay', 'Finance', 'Expenses', 'Execute approved expense disbursements'),
  permission('finance_expense:reverse', 'Finance', 'Expenses', 'Refund or reverse paid expenses', {
    impliedBy: ['finance:write']
  }),
  permission('finance_expense:delete', 'Finance', 'Expenses', 'Delete eligible expense records', {
    impliedBy: ['finance:delete']
  }),
  permission('finance_expense:print', 'Finance', 'Expenses', 'Print expense vouchers', {
    impliedBy: ['finance_expense:read', 'finance:read']
  }),
  permission(
    'finance_expense:download_attachment',
    'Finance',
    'Expenses',
    'Download expense receipts and attachments',
    {
      impliedBy: ['finance_expense:read', 'finance:read']
    }
  ),
  permission('finance_salary:read', 'Finance', 'Salary & payroll', 'View salary and payroll records', {
    impliedBy: ['finance:read', 'hrm_payroll:read']
  }),
  legacy('finance_salary:write', 'Finance', 'Legacy salary and payroll write access'),
  permission('finance_salary:generate', 'Finance', 'Salary & payroll', 'Generate monthly salary records', {
    impliedBy: ['finance_salary:write', 'finance:write', 'hrm_payroll:write']
  }),
  permission('finance_salary:create', 'Finance', 'Salary & payroll', 'Create salary records', {
    impliedBy: ['finance_salary:write', 'finance:write', 'hrm_payroll:write']
  }),
  permission('finance_salary:update', 'Finance', 'Salary & payroll', 'Update salary records and adjustments', {
    impliedBy: ['finance_salary:write', 'finance:write', 'hrm_payroll:write']
  }),
  permission('finance_salary:finalize', 'Finance', 'Salary & payroll', 'Finalize monthly payroll', {
    impliedBy: ['finance_salary:write', 'finance:write', 'hrm_payroll:write']
  }),
  permission('finance_salary:pay', 'Finance', 'Salary & payroll', 'Mark salaries as paid', {
    impliedBy: ['finance_salary:write', 'finance:write', 'hrm_payroll:write']
  }),
  permission('finance_salary:reverse', 'Finance', 'Salary & payroll', 'Reverse paid salaries', {
    impliedBy: ['finance_salary:write', 'finance:write', 'hrm_payroll:write']
  }),
  permission('finance_salary:delete', 'Finance', 'Salary & payroll', 'Delete draft salary records', {
    impliedBy: ['finance:delete', 'hrm_payroll:delete']
  }),
  permission('finance_salary:print', 'Finance', 'Salary & payroll', 'Print salary payslips', {
    impliedBy: ['finance_salary:read', 'finance:read', 'hrm_payroll:read']
  }),
  permission('finance_loan:read', 'Finance', 'Loans', 'View staff and external loan records', {
    impliedBy: ['finance:read']
  }),
  legacy('finance_loan:write', 'Finance', 'Legacy loan lifecycle write access'),
  permission('finance_loan:create', 'Finance', 'Loans', 'Create staff and external loans', {
    impliedBy: ['finance_loan:write', 'finance:write']
  }),
  permission('finance_loan:update', 'Finance', 'Loans', 'Update loan records', {
    impliedBy: ['finance_loan:write', 'finance:write']
  }),
  permission('finance_loan:change_status', 'Finance', 'Loans', 'Reject or cancel loans', {
    impliedBy: ['finance_loan:write', 'finance:write']
  }),

  // Keep the existing permission identifier so current role grants remain valid.
  permission('finance_loan:approve_disburse', 'Finance', 'Loans', 'Approve loans', {
    impliedBy: ['finance_loan:write', 'finance:write']
  }),
  permission('finance_loan:repay', 'Finance', 'Loans', 'Record loan repayments', {
    impliedBy: ['finance_loan:write', 'finance:write']
  }),
  permission('finance_loan:delete', 'Finance', 'Loans', 'Delete eligible loan records', {
    impliedBy: ['finance:delete']
  }),
  permission('finance_loan:print', 'Finance', 'Loans', 'Print loan vouchers and repayment schedules', {
    impliedBy: ['finance_loan:read', 'finance:read']
  }),
  permission('finance_inventory:read', 'Finance', 'Inventory', 'View inventory and stock movement records', {
    impliedBy: ['finance:read']
  }),
  legacy('finance_inventory:write', 'Finance', 'Legacy inventory and stock movement write access'),
  permission('finance_inventory:create', 'Finance', 'Inventory', 'Create inventory items', {
    impliedBy: ['finance_inventory:write', 'finance:write']
  }),
  permission('finance_inventory:update', 'Finance', 'Inventory', 'Update inventory items', {
    impliedBy: ['finance_inventory:write', 'finance:write']
  }),
  permission('finance_inventory:change_status', 'Finance', 'Inventory', 'Activate or deactivate inventory items', {
    impliedBy: ['finance_inventory:write', 'finance:write']
  }),
  permission('finance_inventory:delete', 'Finance', 'Inventory', 'Delete inventory without ledger history', {
    impliedBy: ['finance:delete']
  }),
  permission('finance_inventory_movements:read', 'Finance', 'Inventory movements', 'View inventory movement history', {
    impliedBy: ['finance_inventory:read', 'finance:read']
  }),
  permission(
    'finance_inventory_movements:create',
    'Finance',
    'Inventory movements',
    'Record stock adjustments and movements',
    {
      impliedBy: ['finance_inventory:write', 'finance:write']
    }
  ),
  permission('finance_inventory_handovers:print', 'Finance', 'Asset handovers', 'Print asset handover forms', {
    impliedBy: ['finance_inventory:read', 'finance:read']
  }),
  permission('finance_reports:read', 'Finance', 'Financial reports', 'View financial analytical reports', {
    impliedBy: ['finance:read']
  }),
  permission('finance_reports:export_csv', 'Finance', 'Financial reports', 'Export financial reports to CSV', {
    impliedBy: ['finance_reports:read', 'finance:read']
  }),
  permission('finance_reports:export_pdf', 'Finance', 'Financial reports', 'Export financial reports to PDF', {
    impliedBy: ['finance_reports:read', 'finance:read']
  }),
  permission('finance_reports:print', 'Finance', 'Financial reports', 'Print financial reports', {
    impliedBy: ['finance_reports:read', 'finance:read']
  }),
  ...groupedPermissions('Finance', 'Income data visibility', [
    ['finance_income_amounts:read', 'View income amounts, balances, and currency values'],
    ['finance_income_receipts:read', 'View income receipts and supporting records'],
    ['finance_income_payment_details:read', 'View income bank and payment-method details'],
    ['finance_income:submit', 'Submit income for approval'],
    ['finance_income:approve', 'Approve income before posting'],
    ['finance_income:void', 'Void eligible income records'],
    ['finance_income:export', 'Export income data']
  ]),
  ...groupedPermissions('Finance', 'Expense scopes and controls', [
    ['finance_expense:read_own', 'View own expense requests'],
    ['finance_expense:read_team', 'View team expense requests'],
    ['finance_expense_amounts:read', 'View expense amounts, rates, and totals'],
    ['finance_expense_receipts:read', 'View expense receipts and attachments'],
    ['finance_expense:submit', 'Submit expense requests for approval'],
    ['finance_expense:delete_draft', 'Delete draft expense requests'],
    ['finance_expense:export', 'Export expense data'],
    ['finance_expense:approve_under_limit', 'Approve expenses within the assigned approval limit']
  ]),
  ...groupedPermissions('Finance', 'Salary and payroll controls', [
    ['finance_salary_amounts:read', 'View salary and payroll amounts'],
    ['finance_salary_deductions:read', 'View salary deductions and loan recoveries'],
    ['finance_salary_bank_details:read', 'View salary payment-method details'],
    ['finance_salary:export', 'Export payroll and salary data']
  ]),
  ...groupedPermissions('Finance', 'Loan data visibility', [
    ['finance_loan_staff:read', 'View staff loan records'],
    ['finance_loan_corporate:read', 'View corporate and external loan records'],
    ['finance_loan_amounts:read', 'View loan amounts, interest, and balances'],
    ['finance_loan_repayment_schedule:read', 'View loan repayment schedules'],
    ['finance_loan:export', 'Export loan data']
  ]),
  ...groupedPermissions('Finance', 'Inventory data visibility', [
    ['finance_inventory_quantities:read', 'View inventory quantities and locations'],
    ['finance_inventory_costs:read', 'View inventory unit costs'],
    ['finance_inventory_valuation:read', 'View inventory valuation'],
    ['finance_inventory:transfer', 'Transfer inventory between locations or custodians'],
    ['finance_inventory:stocktake_approve', 'Approve inventory stock counts'],
    ['finance_inventory:export', 'Export inventory data']
  ]),
  ...groupedPermissions('Finance', 'Financial report access', [
    ['finance_reports_cashflow:read', 'View cash-flow reports'],
    ['finance_reports_income_statement:read', 'View income-statement reports'],
    ['finance_reports_expenses:read', 'View expense reports'],
    ['finance_reports_receivables:read', 'View receivables reports'],
    ['finance_reports_payroll_cost:read', 'View payroll-cost reports'],
    ['finance_reports_loan_exposure:read', 'View loan-exposure reports'],
    ['finance_reports_inventory_valuation:read', 'View inventory-valuation reports'],
    ['finance_reports_project_profitability:read', 'View project-profitability reports']
  ]),

  permission('options:read', 'Options', 'All lookup options', 'View all lookup option pages'),
  legacy('options:write', 'Options', 'Legacy lookup option write access'),
  legacy('options:create', 'Options', 'Legacy lookup option create access'),
  legacy('options:update', 'Options', 'Legacy lookup option update access'),
  legacy('options:delete', 'Options', 'Legacy lookup option delete access'),
  ...[
    ['options_hrm_positions', 'HRM · Staff positions', 'staff position'],
    ['options_hrm_leave_types', 'HRM · Leave types', 'leave type'],
    ['options_hrm_payroll', 'HRM · Payroll options', 'payroll option'],
    ['options_hrm_off_days', 'HRM · Work calendar & off-days', 'company closure'],
    ['options_crm_leads', 'CRM · Lead options', 'lead option'],
    ['options_crm_visitors', 'CRM · Visitor options', 'visitor option'],
    ['options_contract_types', 'Contracts · Contract types', 'contract type'],
    ['options_contract_templates', 'Contracts · Templates', 'contract template'],
    ['options_contract_policies', 'Contracts · Policies & clauses', 'contract policy or clause'],
    ['options_contract_countries', 'Contracts · Countries', 'contract country'],
    ['options_hosting_domain', 'Contracts · Hosting & domain', 'hosting plan or domain TLD'],
    ['options_graphic_design', 'Contracts · Graphic design', 'graphic design deliverable'],
    ['options_invoices', 'Contracts · Invoice options', 'invoice option'],
    ['options_inventory_categories', 'Finance · Inventory categories', 'inventory category'],
    ['options_income_categories', 'Finance · Income categories', 'income category'],
    ['options_expense_categories', 'Finance · Expense categories', 'expense category']
  ].flatMap(([key, section, entity]) => [
    permission(`${key}:read`, 'Options', section, `View ${entity} options`, { impliedBy: ['options:read'] }),
    permission(`${key}:manage`, 'Options', section, `Create, update, change status, and delete ${entity} options`, {
      impliedBy: ['options:write', 'options:create', 'options:update', 'options:delete']
    })
  ]),

  legacy('setup:manage', 'Setup', 'Legacy company setup management access'),
  legacy('setup.company.manage', 'Setup', 'Legacy company email and SMTP management access'),
  permission('setup_company:read', 'Setup', 'Company setup', 'View company setup, branding, and document settings', {
    impliedBy: ['setup:manage', 'setup.company.manage', 'settings:manage']
  }),
  permission('setup_company:update', 'Setup', 'Company setup', 'Update company setup and document settings', {
    impliedBy: ['setup:manage', 'setup.company.manage', 'settings:manage']
  }),
  permission('setup_branding:update', 'Setup', 'Company setup', 'Update logos, favicon, colors, and branding assets', {
    impliedBy: ['setup:manage', 'setup.company.manage', 'settings:manage']
  }),
  permission('setup_email:read', 'Setup', 'Email & SMTP', 'View email and SMTP configuration', {
    impliedBy: ['setup.company.manage', 'setup:manage', 'settings:manage']
  }),
  permission('setup_email:update', 'Setup', 'Email & SMTP', 'Update email and SMTP configuration', {
    impliedBy: ['setup.company.manage', 'setup:manage', 'settings:manage']
  }),
  permission('setup_email:test', 'Setup', 'Email & SMTP', 'Test SMTP credentials and send test email', {
    impliedBy: ['setup.company.manage', 'setup:manage', 'settings:manage']
  }),
  ...groupedPermissions('Setup', 'Financial setup', [
    ['setup_currency:read', 'View base currency and exchange-rate settings'],
    ['setup_currency:update', 'Update base currency and exchange-rate settings'],
    ['setup_document_numbers:read', 'View document numbering settings'],
    ['setup_document_numbers:update', 'Update document numbering settings']
  ]),

  permission('support.tickets.view', 'Support & Help', 'Support tickets', 'View the Support & Feedback page'),
  permission('support.tickets.create', 'Support & Help', 'Support tickets', 'Submit support and feedback tickets'),

  legacy('settings:manage', 'Settings', 'Legacy system settings management access'),
  legacy('settings_roles:manage', 'Settings', 'Legacy role and user access management permission'),
  permission('settings_roles:read', 'Settings', 'Roles & permissions', 'View roles and the permission matrix', {
    impliedBy: ['settings_roles:manage', 'settings:manage']
  }),
  permission('settings_roles:create', 'Settings', 'Roles & permissions', 'Create custom roles', {
    impliedBy: ['settings_roles:manage', 'settings:manage']
  }),
  permission(
    'settings_roles:update_permissions',
    'Settings',
    'Roles & permissions',
    'Update role permission assignments',
    {
      impliedBy: ['settings_roles:manage', 'settings:manage']
    }
  ),
  permission('settings_roles:change_status', 'Settings', 'Roles & permissions', 'Activate or deactivate roles', {
    impliedBy: ['settings_roles:manage', 'settings:manage']
  }),
  permission('settings_roles:delete', 'Settings', 'Roles & permissions', 'Delete unused custom roles', {
    impliedBy: ['settings_roles:manage', 'settings:manage']
  }),
  permission('settings_users:read', 'Settings', 'Users & invitations', 'View users, invitations, and assigned roles', {
    impliedBy: ['settings_roles:manage', 'settings:manage']
  }),
  permission('settings_users:invite', 'Settings', 'Users & invitations', 'Invite users and create pending accounts', {
    impliedBy: ['settings_roles:manage', 'settings:manage']
  }),
  permission('settings_users:assign_role', 'Settings', 'Users & invitations', 'Assign roles to users', {
    impliedBy: ['settings_roles:manage', 'settings:manage']
  }),
  permission(
    'settings_users:change_status',
    'Settings',
    'Users & invitations',
    'Activate, suspend, or deactivate users',
    {
      impliedBy: ['settings_roles:manage', 'settings:manage']
    }
  ),
  permission('settings_users:revoke_invitation', 'Settings', 'Users & invitations', 'Revoke pending user invitations', {
    impliedBy: ['settings_roles:manage', 'settings:manage']
  }),
  permission('settings_users:remove_access', 'Settings', 'Users & invitations', 'Remove ERP access from users', {
    impliedBy: ['settings_roles:manage', 'settings:manage']
  }),
  permission('settings_users:view_contact', 'Settings', 'Users & invitations', 'View user contact and account details'),
  permission(
    'settings_permissions:delegate',
    'Settings',
    'Roles & permissions',
    'Delegate only permissions held by the current user'
  ),

  permission('audit:read', 'Audit', 'Audit logs', 'View system audit logs'),
  permission('audit:read_sensitive', 'Audit', 'Audit logs', 'View sensitive financial and HR audit details'),
  permission('audit:export', 'Audit', 'Audit logs', 'Export audit logs'),
  permission('audit:purge', 'Audit', 'Audit logs', 'Purge audit logs according to retention policy')
]

export const permissionMetadataByKey = new Map(permissionRegistry.map(item => [item.key, item]))

export const permissions = permissionRegistry.map(({ key, module, description }) => ({ key, module, description }))

export const getPermissionImplications = permissionKey =>
  (permissionMetadataByKey.get(permissionKey)?.impliedBy || []).filter(
    impliedPermission => permissionMetadataByKey.get(impliedPermission)?.legacy === true
  )

export const expandRolePermissionKeys = permissionKeys => {
  const expanded = new Set(permissionKeys)
  let changed = true

  while (changed) {
    changed = false

    permissionRegistry.forEach(item => {
      if (!expanded.has(item.key) && item.impliedBy.some(impliedPermission => expanded.has(impliedPermission))) {
        expanded.add(item.key)
        changed = true
      }
    })
  }

  return [...expanded]
}
