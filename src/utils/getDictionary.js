// Third-party Imports
import 'server-only'

import { permissionRegistry } from '@/data/permissionRegistry'

const dictionaries = {
  en: () => import('@/data/dictionaries/en.json').then(module => module.default),
  ps: () => import('@/data/dictionaries/ps.json').then(module => module.default),
  fa: () => import('@/data/dictionaries/fa.json').then(module => module.default)
}

const permissionDescriptions = Object.fromEntries(
  permissionRegistry
    .filter(permission => permission.visible)
    .map(permission => [permission.key, permission.description])
)

const localizedPermissionVocabulary = {
  fa: {
    supportTickets: 'درخواست‌های پشتیبانی و بازخورد',
    actions: {
      read: 'مشاهده',
      create: 'ایجاد',
      update: 'ویرایش',
      change_status: 'تغییر وضعیت',
      delete: 'حذف',
      print: 'چاپ',
      export_csv: 'خروجی CSV',
      export_pdf: 'خروجی PDF',
      bulk_update: 'به‌روزرسانی گروهی',
      approve: 'تأیید',
      cancel_approved: 'لغو تأییدشده',
      generate: 'ایجاد',
      finalize: 'نهایی‌سازی',
      pay: 'پرداخت',
      manage: 'مدیریت',
      attach: 'پیوست‌کردن',
      audit: 'بازرسی',
      record_payment: 'ثبت پرداخت',
      convert: 'تبدیل',
      checkout: 'ثبت خروج',
      send_email: 'ارسال ایمیل',
      read_assigned: 'مشاهده تعیین‌شده',
      log_hours: 'ثبت ساعت',
      correct: 'اصلاح',
      reassign_history: 'تغییر تخصیص با حفظ سابقه',
      download_attachment: 'دریافت پیوست',
      mark_paid: 'ثبت به‌عنوان پرداخت‌شده',
      reverse: 'برگشت یا استرداد',
      reject: 'رد',
      approve_disburse: 'تأیید قرضه',
      repay: 'ثبت بازپرداخت',
      test: 'آزمایش',
      invite: 'دعوت',
      assign_role: 'تخصیص نقش',
      update_permissions: 'ویرایش مجوزها',
      revoke_invitation: 'لغو دعوت‌نامه',
      remove_access: 'حذف دسترسی'
    },
    resources: {
      dashboard: 'داشبورد',
      hrm_staff: 'کارمندان',
      hrm_staff_salary: 'اطلاعات معاش کارمندان',
      hrm_staff_contracts: 'قراردادهای کارمندان',
      hrm_staff_attendance: 'حضور و غیاب کارمندان',
      hrm_contract: 'قراردادهای کارمندان',
      hrm_timesheet: 'حضور و غیاب',
      hrm_leave: 'درخواست‌های رخصتی',
      hrm_payroll: 'معاشات',
      hrm_reports: 'گزارش‌های منابع بشری',
      projects: 'پروژه‌ها',
      projects_members: 'اعضای پروژه',
      projects_tasks: 'وظایف پروژه',
      projects_contracts: 'قراردادهای پروژه',
      projects_timesheets: 'حضور و غیاب پروژه',
      projects_finance: 'امور مالی پروژه',
      contracts: 'قراردادها',
      contracts_other: 'سایر قراردادها',
      contracts_invoice: 'فاکتورها',
      contracts_notification: 'اعلان‌های قرارداد',
      crm_overview: 'نمای کلی CRM',
      crm_client: 'مشتریان',
      crm_client_projects: 'پروژه‌های مشتری',
      crm_client_contracts: 'قراردادهای مشتری',
      crm_client_invoices: 'فاکتورهای مشتری',
      crm_client_activities: 'فعالیت‌های مشتری',
      crm_lead: 'سرنخ‌ها',
      crm_lead_activities: 'فعالیت‌های سرنخ',
      crm_visitor: 'بازدیدکنندگان',
      tasks: 'وظایف',
      tasks_time_logs: 'ثبت ساعات وظایف',
      tasks_timesheets: 'حضور و غیاب وظایف',
      tasks_subtasks: 'زیر وظایف',
      tasks_attachments: 'پیوست‌های وظایف',
      tasks_comments: 'گفتگوهای وظایف',
      finance_income: 'درآمدها',
      finance_expense: 'مصارف',
      finance_salary: 'معاشات',
      finance_loan: 'وام‌ها',
      finance_inventory: 'موجودی',
      finance_inventory_movements: 'حرکت‌های موجودی',
      finance_reports: 'گزارش‌های مالی',
      options: 'گزینه‌ها',
      options_hrm_positions: 'سمت‌های کارمندان',
      options_hrm_leave_types: 'انواع رخصتی',
      options_hrm_payroll: 'گزینه‌های معاشات',
      options_crm_leads: 'گزینه‌های سرنخ',
      options_crm_visitors: 'گزینه‌های بازدیدکننده',
      options_contract_types: 'انواع قرارداد',
      options_contract_templates: 'قالب‌های قرارداد',
      options_contract_policies: 'پالیسی‌ها و بندهای قرارداد',
      options_contract_countries: 'کشورهای قرارداد',
      options_hosting_domain: 'هاست و دامنه',
      options_graphic_design: 'طراحی گرافیک',
      options_invoices: 'گزینه‌های فاکتور',
      options_inventory_categories: 'دسته‌بندی موجودی',
      options_income_categories: 'دسته‌بندی درآمد',
      options_expense_categories: 'دسته‌بندی مصارف',
      setup_company: 'تنظیمات شرکت',
      setup_branding: 'هویت بصری شرکت',
      setup_email: 'ایمیل و SMTP',
      settings_roles: 'نقش‌ها و مجوزها',
      settings_users: 'کاربران و دعوت‌نامه‌ها',
      audit: 'گزارش حسابرسی'
    }
  },
  ps: {
    supportTickets: 'د ملاتړ او نظرپاڼې',
    actions: {
      read: 'کتل',
      create: 'جوړول',
      update: 'سمول',
      change_status: 'د حالت بدلول',
      delete: 'ړنګول',
      print: 'چاپ',
      export_csv: 'CSV وتل',
      export_pdf: 'PDF وتل',
      bulk_update: 'ډله‌ییز نوی کول',
      approve: 'تایید',
      cancel_approved: 'تایید شوی لغوه کول',
      generate: 'جوړول',
      finalize: 'وروستی کول',
      pay: 'تادیه',
      manage: 'مدیریت',
      attach: 'نښلول',
      audit: 'پلټنه',
      record_payment: 'تادیه ثبتول',
      convert: 'بدلول',
      checkout: 'د وتلو ثبتول',
      send_email: 'برېښنالیک لېږل',
      read_assigned: 'ټاکل شوي کتل',
      log_hours: 'ساعتونه ثبتول',
      correct: 'سمول',
      reassign_history: 'له سابقې سره بیا ټاکل',
      download_attachment: 'ضمیمه ښکته کول',
      mark_paid: 'د تادیه شوي په توګه ثبتول',
      reverse: 'بېرته ګرځول یا استرداد',
      reject: 'ردول',
      approve_disburse: 'پور تاییدول',
      repay: 'بېرته تادیه ثبتول',
      test: 'ازمویل',
      invite: 'بلنه',
      assign_role: 'رول ټاکل',
      update_permissions: 'اجازې سمول',
      revoke_invitation: 'بلنه لغوه کول',
      remove_access: 'لاسرسی لرې کول'
    },
    resources: {
      dashboard: 'ډشبورډ',
      hrm_staff: 'کارکوونکي',
      hrm_staff_salary: 'د کارکوونکو معاش معلومات',
      hrm_staff_contracts: 'د کارکوونکو قراردادونه',
      hrm_staff_attendance: 'د کارکوونکو حاضري',
      hrm_contract: 'د کارکوونکو قراردادونه',
      hrm_timesheet: 'حاضري',
      hrm_leave: 'د رخصتۍ غوښتنې',
      hrm_payroll: 'معاشونه',
      hrm_reports: 'د بشري سرچینو راپورونه',
      projects: 'پروژې',
      projects_members: 'د پروژې غړي',
      projects_tasks: 'د پروژې دندې',
      projects_contracts: 'د پروژې قراردادونه',
      projects_timesheets: 'د پروژې حاضري',
      projects_finance: 'د پروژې مالي چارې',
      contracts: 'قراردادونه',
      contracts_other: 'نور قراردادونه',
      contracts_invoice: 'بلونه',
      contracts_notification: 'د قرارداد خبرتیاوې',
      crm_overview: 'د CRM عمومي لید',
      crm_client: 'پیرودونکي',
      crm_client_projects: 'د پیرودونکي پروژې',
      crm_client_contracts: 'د پیرودونکي قراردادونه',
      crm_client_invoices: 'د پیرودونکي بلونه',
      crm_client_activities: 'د پیرودونکي فعالیتونه',
      crm_lead: 'سرنخونه',
      crm_lead_activities: 'د سرنخ فعالیتونه',
      crm_visitor: 'لیدونکي',
      tasks: 'دندې',
      tasks_time_logs: 'د دندو د ساعتونو ثبت',
      tasks_timesheets: 'د دندو حاضري',
      tasks_subtasks: 'فرعي دندې',
      tasks_attachments: 'د دندو ضمیمې',
      tasks_comments: 'د دندو بحثونه',
      finance_income: 'عایدات',
      finance_expense: 'لګښتونه',
      finance_salary: 'معاشونه',
      finance_loan: 'پورونه',
      finance_inventory: 'موجودي',
      finance_inventory_movements: 'د موجودۍ حرکتونه',
      finance_reports: 'مالي راپورونه',
      options: 'غوراوي',
      options_hrm_positions: 'د کارکوونکو بستونه',
      options_hrm_leave_types: 'د رخصتۍ ډولونه',
      options_hrm_payroll: 'د معاش غوراوي',
      options_crm_leads: 'د سرنخ غوراوي',
      options_crm_visitors: 'د لیدونکي غوراوي',
      options_contract_types: 'د قرارداد ډولونه',
      options_contract_templates: 'د قرارداد قالبونه',
      options_contract_policies: 'د قرارداد تګلارې او مادې',
      options_contract_countries: 'د قرارداد هېوادونه',
      options_hosting_domain: 'هوسټ او ډومېن',
      options_graphic_design: 'ګرافیک ډیزاین',
      options_invoices: 'د بل غوراوي',
      options_inventory_categories: 'د موجودۍ کټګورۍ',
      options_income_categories: 'د عاید کټګورۍ',
      options_expense_categories: 'د لګښت کټګورۍ',
      setup_company: 'د شرکت تنظیمات',
      setup_branding: 'د شرکت نښه او هویت',
      setup_email: 'برېښنالیک او SMTP',
      settings_roles: 'رولونه او اجازې',
      settings_users: 'کاروونکي او بلنې',
      audit: 'د پلټنې راپور'
    }
  }
}

// These additions keep granular permissions readable in every supported
// language. Permission keys are implementation details and are never shown
// as the primary label in the role editor.
const granularPermissionVocabulary = {
  fa: {
    actions: {
      read_assigned: 'مشاهده پروژه‌های واگذار شده',
      read_managed: 'مشاهده پروژه‌های مدیریت‌شده',
      read_own: 'مشاهده موارد خود',
      read_team: 'مشاهده موارد تیم',
      create_own: 'ایجاد موارد خود',
      update_own: 'ویرایش موارد خود',
      approve_team: 'تأیید موارد تیم',
      approve_under_limit: 'تأیید در محدوده مجاز',
      delete_draft: 'حذف پیش‌نویس',
      credit_note: 'صدور یادداشت اعتباری یا برگشت',
      stocktake_approve: 'تأیید شمارش موجودی',
      export: 'خروجی گرفتن',
      submit: 'ارسال برای تأیید',
      void: 'باطل‌کردن',
      sign: 'ثبت امضا',
      terminate: 'خاتمه‌دادن',
      transfer: 'انتقال',
      delegate: 'واگذاری'
    },
    resources: {
      dashboard_operations: 'شاخص‌های عملیاتی داشبورد',
      dashboard_finance_summary: 'خلاصه مالی داشبورد',
      dashboard_finance_detail: 'جزئیات مالی داشبورد',
      dashboard_payroll: 'شاخص‌های معاشات داشبورد',
      dashboard_hr: 'شاخص‌های منابع بشری داشبورد',
      dashboard_sales: 'شاخص‌های فروش داشبورد',
      dashboard_project_profitability: 'سودآوری پروژه در داشبورد',
      hrm_staff_personal: 'اطلاعات عمومی کارمندان',
      hrm_staff_private_identity: 'اطلاعات هویتی خصوصی کارمندان',
      hrm_staff_compensation: 'جبران خدمت و کمیشن کارمندان',
      hrm_staff_bank_details: 'اطلاعات پرداخت و بانک کارمندان',
      hrm_staff_employment_terms: 'شرایط استخدام کارمندان',
      hrm_staff_employment: 'اطلاعات استخدام کارمندان',
      hrm_timesheet: 'حضور و تایم‌شیت',
      hrm_leave: 'درخواست‌های رخصتی',
      hrm_contract_terms: 'شرایط قرارداد کارمندان',
      hrm_contract_compensation: 'بندهای معاش و کمیشن قرارداد کارمندان',
      hrm_contract_document: 'اسناد قرارداد کارمندان',
      payroll_run: 'دوره‌های معاشات',
      payroll_employee_amounts: 'مبالغ معاش کارمندان',
      payroll_payslip: 'فیش معاش',
      payroll_deductions: 'کسورات معاش',
      payroll_bank_export: 'فایل بانکی معاشات',
      payroll: 'معاشات',
      projects_budget: 'بودجه و ارزش پروژه',
      projects_financials: 'جمع مالی پروژه',
      projects_income: 'درآمد پروژه',
      projects_expenses: 'مصارف پروژه',
      projects_receivables: 'مطالبات پروژه',
      projects_profitability: 'سودآوری پروژه',
      projects_client_contact: 'اطلاعات تماس مشتری پروژه',
      projects_contract_terms: 'شرایط قرارداد پروژه',
      projects_contract_value: 'ارزش و شرایط پرداخت قرارداد پروژه',
      projects_contract_document: 'اسناد قرارداد پروژه',
      projects_team: 'تیم پروژه',
      projects_team_roles: 'نقش‌های تیم پروژه',
      projects_commissions_amounts: 'مبالغ کمیشن پروژه',
      contracts_scope: 'محدوده عملیاتی قرارداد',
      contracts_value: 'ارزش قرارداد',
      contracts_payment_terms: 'شرایط پرداخت قرارداد',
      contracts_document: 'اسناد قرارداد',
      contracts_invoice_amounts: 'مبالغ و مانده فاکتورها',
      contracts_invoice_payment_details: 'جزئیات پرداخت فاکتورها',
      contracts_invoice: 'فاکتورها',
      crm_client_contacts: 'اطلاعات تماس مشتریان',
      crm_client_financials: 'اطلاعات مالی مشتریان',
      crm_client_payment_history: 'سابقه پرداخت مشتریان',
      crm_lead_contact: 'اطلاعات تماس سرنخ‌ها',
      crm_lead_value: 'ارزش مورد انتظار سرنخ‌ها',
      crm_lead_margin: 'حاشیه سود سرنخ‌ها',
      crm_lead_assignment: 'تخصیص سرنخ‌ها',
      tasks_estimates: 'برآورد وظایف',
      tasks_assignees: 'مسئولان وظایف',
      tasks_time_logs: 'ثبت ساعت وظایف',
      finance_income_amounts: 'مبالغ و مانده درآمد',
      finance_income_receipts: 'رسیدهای درآمد',
      finance_income_payment_details: 'جزئیات پرداخت درآمد',
      finance_expense_amounts: 'مبالغ و نرخ‌های مصارف',
      finance_expense_receipts: 'رسیدهای مصارف',
      finance_salary_amounts: 'مبالغ معاشات',
      finance_salary_deductions: 'کسورات معاشات',
      finance_salary_bank_details: 'جزئیات پرداخت معاشات',
      finance_loan_staff: 'وام‌های کارمندان',
      finance_loan_corporate: 'وام‌های شرکتی',
      finance_loan_amounts: 'مبالغ و بهره وام‌ها',
      finance_loan_repayment_schedule: 'برنامه بازپرداخت وام‌ها',
      finance_inventory_quantities: 'تعداد و محل موجودی',
      finance_inventory_costs: 'هزینه واحد موجودی',
      finance_inventory_valuation: 'ارزش‌گذاری موجودی',
      finance_reports_cashflow: 'گزارش جریان نقدی',
      finance_reports_income_statement: 'گزارش سود و زیان',
      finance_reports_expenses: 'گزارش مصارف',
      finance_reports_receivables: 'گزارش مطالبات',
      finance_reports_payroll_cost: 'گزارش هزینه معاشات',
      finance_reports_loan_exposure: 'گزارش تعهدات وام',
      finance_reports_inventory_valuation: 'گزارش ارزش‌گذاری موجودی',
      finance_reports_project_profitability: 'گزارش سودآوری پروژه',
      setup_currency: 'تنظیمات ارز و نرخ تبدیل',
      setup_document_numbers: 'تنظیمات شماره‌گذاری اسناد',
      settings_permissions: 'واگذاری مجوزها'
    }
  },
  ps: {
    actions: {
      read_assigned: 'ټاکل شوې پروژې کتل', read_managed: 'مدیریت شوې پروژې کتل', read_own: 'خپل موارد کتل', read_team: 'د ټیم موارد کتل', create_own: 'خپل موارد جوړول', update_own: 'خپل موارد سمول', approve_team: 'د ټیم موارد تاییدول', approve_under_limit: 'د واک په حد کې تاییدول', delete_draft: 'مسوده ړنګول', credit_note: 'اعتباري یادښت یا بېرته ګرځول', stocktake_approve: 'د موجودۍ شمېرنه تاییدول', export: 'صادرول', submit: 'د تایید لپاره لېږل', void: 'باطلول', sign: 'لاسلیک ثبتول', terminate: 'ختمول', transfer: 'لېږدول', delegate: 'سپارل'
    },
    resources: {
      dashboard_operations: 'د ډشبورډ عملیاتي شاخصونه', dashboard_finance_summary: 'د ډشبورډ مالي لنډیز', dashboard_finance_detail: 'د ډشبورډ مالي جزئیات', dashboard_payroll: 'د ډشبورډ معاشاتو شاخصونه', dashboard_hr: 'د ډشبورډ بشري سرچینو شاخصونه', dashboard_sales: 'د ډشبورډ پلور شاخصونه', dashboard_project_profitability: 'په ډشبورډ کې د پروژې ګټورتیا',
      hrm_staff_personal: 'د کارکوونکو عمومي معلومات', hrm_staff_private_identity: 'د کارکوونکو شخصي هویتي معلومات', hrm_staff_compensation: 'د کارکوونکو معاش او کمېشن', hrm_staff_bank_details: 'د کارکوونکو بانکي او تادیاتو معلومات', hrm_staff_employment_terms: 'د کارکوونکو د کار شرایط', hrm_staff_employment: 'د کارکوونکو د دندې معلومات', hrm_timesheet: 'حاضري او وخت‌پاڼه', hrm_leave: 'د رخصتۍ غوښتنې', hrm_contract_terms: 'د کارکوونکو د قرارداد شرایط', hrm_contract_compensation: 'د قرارداد معاش او کمېشن بندونه', hrm_contract_document: 'د کارکوونکو د قرارداد اسناد', payroll_run: 'د معاشاتو دورې', payroll_employee_amounts: 'د کارکوونکو معاش مبلغونه', payroll_payslip: 'د معاش پاڼه', payroll_deductions: 'د معاش کسرونه', payroll_bank_export: 'د معاشاتو بانکي فایل', payroll: 'معاشات',
      projects_budget: 'د پروژې بودیجه او ارزښت', projects_financials: 'د پروژې مالي ټولیز', projects_income: 'د پروژې عواید', projects_expenses: 'د پروژې لګښتونه', projects_receivables: 'د پروژې اخیستنې', projects_profitability: 'د پروژې ګټورتیا', projects_client_contact: 'د پروژې د پیرودونکي اړیکه', projects_contract_terms: 'د پروژې د قرارداد شرایط', projects_contract_value: 'د پروژې د قرارداد ارزښت او د تادیې شرایط', projects_contract_document: 'د پروژې د قرارداد اسناد', projects_team: 'د پروژې ټیم', projects_team_roles: 'د پروژې ټیم رولونه', projects_commissions_amounts: 'د پروژې کمېشن مبلغونه',
      contracts_scope: 'د قرارداد عملیاتي ساحه', contracts_value: 'د قرارداد ارزښت', contracts_payment_terms: 'د قرارداد د تادیې شرایط', contracts_document: 'د قرارداد اسناد', contracts_invoice_amounts: 'د بلونو مبلغونه او پاتې شوني', contracts_invoice_payment_details: 'د بلونو د تادیې جزئیات', contracts_invoice: 'بلونه',
      crm_client_contacts: 'د پیرودونکو د اړیکو معلومات', crm_client_financials: 'د پیرودونکو مالي معلومات', crm_client_payment_history: 'د پیرودونکو د تادیې سابقه', crm_lead_contact: 'د سرنخ د اړیکې معلومات', crm_lead_value: 'د سرنخ اټکلي ارزښت', crm_lead_margin: 'د سرنخ ګټې حاشیه', crm_lead_assignment: 'د سرنخ ټاکنه', tasks_estimates: 'د دندو اټکلونه', tasks_assignees: 'د دندو مسئولین', tasks_time_logs: 'د دندو د ساعتونو ثبت',
      finance_income_amounts: 'د عوایدو مبلغونه او پاتې شوني', finance_income_receipts: 'د عوایدو رسیدونه', finance_income_payment_details: 'د عوایدو د تادیې جزئیات', finance_expense_amounts: 'د لګښتونو مبلغونه او نرخونه', finance_expense_receipts: 'د لګښتونو رسیدونه', finance_salary_amounts: 'د معاشاتو مبلغونه', finance_salary_deductions: 'د معاشاتو کسرونه', finance_salary_bank_details: 'د معاشاتو د تادیې جزئیات', finance_loan_staff: 'د کارکوونکو پورونه', finance_loan_corporate: 'د شرکت پورونه', finance_loan_amounts: 'د پور مبلغونه او ګټه', finance_loan_repayment_schedule: 'د پور د بېرته تادیې مهالویش', finance_inventory_quantities: 'د موجودۍ شمېر او ځای', finance_inventory_costs: 'د موجودۍ واحد لګښت', finance_inventory_valuation: 'د موجودۍ ارزونه', finance_reports_cashflow: 'د نغدي جریان راپور', finance_reports_income_statement: 'د عایداتو راپور', finance_reports_expenses: 'د لګښتونو راپور', finance_reports_receivables: 'د اخیستنو راپور', finance_reports_payroll_cost: 'د معاشاتو لګښت راپور', finance_reports_loan_exposure: 'د پورونو تعهد راپور', finance_reports_inventory_valuation: 'د موجودۍ ارزونې راپور', finance_reports_project_profitability: 'د پروژې ګټورتیا راپور', setup_currency: 'د اسعارو او تبادلې کچې تنظیمات', setup_document_numbers: 'د اسنادو د شمېرو تنظیمات', settings_permissions: 'د اجازو سپارل'
    }
  }
}

const granularPermissionSections = {
  fa: {
    'Dashboard data': 'اطلاعات داشبورد', 'Employee data visibility': 'مشاهده اطلاعات کارمندان', 'Employee data changes': 'ویرایش اطلاعات کارمندان', 'Attendance scopes': 'دامنه دسترسی حضور و غیاب', 'Leave scopes': 'دامنه دسترسی رخصتی', 'Staff contracts': 'قراردادهای کارمندان', 'Payroll data': 'اطلاعات معاشات', 'Project scopes': 'دامنه دسترسی پروژه', 'Project financial visibility': 'مشاهده مالی پروژه', 'Project contract visibility': 'مشاهده قرارداد پروژه', 'Project team and commission controls': 'تیم و کمیشن پروژه', 'Commercial data visibility': 'مشاهده اطلاعات تجارتی', 'Invoice financial controls': 'کنترول مالی فاکتورها', 'Client data visibility': 'مشاهده اطلاعات مشتری', 'Lead data visibility': 'مشاهده اطلاعات سرنخ', 'Task scopes': 'دامنه دسترسی وظایف', 'Task sensitive data': 'اطلاعات حساس وظایف', 'Income data visibility': 'مشاهده اطلاعات درآمد', 'Expense scopes and controls': 'دامنه و کنترول مصارف', 'Salary and payroll controls': 'کنترول معاشات', 'Loan data visibility': 'مشاهده اطلاعات وام', 'Inventory data visibility': 'مشاهده اطلاعات موجودی', 'Financial report access': 'دسترسی گزارش‌های مالی', 'Financial setup': 'تنظیمات مالی'
  },
  ps: {
    'Dashboard data': 'د ډشبورډ معلومات', 'Employee data visibility': 'د کارکوونکو معلوماتو کتل', 'Employee data changes': 'د کارکوونکو معلوماتو سمون', 'Attendance scopes': 'د حاضرۍ د لاسرسي ساحې', 'Leave scopes': 'د رخصتۍ د لاسرسي ساحې', 'Staff contracts': 'د کارکوونکو قراردادونه', 'Payroll data': 'د معاشاتو معلومات', 'Project scopes': 'د پروژې د لاسرسي ساحې', 'Project financial visibility': 'د پروژې مالي معلومات کتل', 'Project contract visibility': 'د پروژې قرارداد کتل', 'Project team and commission controls': 'د پروژې ټیم او کمېشن', 'Commercial data visibility': 'د سوداګریزو معلوماتو کتل', 'Invoice financial controls': 'د بلونو مالي کنټرول', 'Client data visibility': 'د پیرودونکو معلومات کتل', 'Lead data visibility': 'د سرنخ معلومات کتل', 'Task scopes': 'د دندو د لاسرسي ساحې', 'Task sensitive data': 'د دندو حساس معلومات', 'Income data visibility': 'د عوایدو معلومات کتل', 'Expense scopes and controls': 'د لګښتونو ساحې او کنټرول', 'Salary and payroll controls': 'د معاشاتو کنټرول', 'Loan data visibility': 'د پور معلومات کتل', 'Inventory data visibility': 'د موجودۍ معلومات کتل', 'Financial report access': 'د مالي راپورونو لاسرسی', 'Financial setup': 'مالي تنظیمات'
  }
}

const dashboardPermissionResources = {
  fa: {
    dashboard_personal: 'نمای شخصی داشبورد',
    dashboard_inventory: 'کنترول موجودی داشبورد'
  },
  ps: {
    dashboard_personal: 'د ډشبورډ شخصي لنډیز',
    dashboard_inventory: 'د ډشبورډ د موجودۍ کنټرول'
  }
}

const getLocalizedPermissionLabels = locale => {
  const baseVocabulary = localizedPermissionVocabulary[locale]

  const vocabulary = baseVocabulary && {
    supportTickets: baseVocabulary.supportTickets,
    actions: { ...baseVocabulary.actions, ...granularPermissionVocabulary[locale]?.actions },
    resources: {
      ...baseVocabulary.resources,
      ...granularPermissionVocabulary[locale]?.resources,
      ...dashboardPermissionResources[locale]
    }
  }

  if (!vocabulary) return {}

  return Object.fromEntries(
    permissionRegistry
      .filter(permission => permission.visible)
      .map(permission => {
        if (permission.key === 'support.tickets.view')
          return [permission.key, `${vocabulary.actions.read} ${vocabulary.supportTickets}`]
        if (permission.key === 'support.tickets.create')
          return [permission.key, `${vocabulary.actions.create} ${vocabulary.supportTickets}`]

        const [resource, action] = permission.key.split(':')
        const resourceLabel = vocabulary.resources[resource]
        const actionLabel = vocabulary.actions[action]

        return [permission.key, resourceLabel && actionLabel ? `${actionLabel} ${resourceLabel}` : permission.key]
      })
  )
}

export const getDictionary = async locale => {
  const dictionary = await dictionaries[locale]()

  return {
    ...dictionary,
    rolesPermissions: {
      ...dictionary.rolesPermissions,
      permissionLabels: {
        ...permissionDescriptions,
        ...getLocalizedPermissionLabels(locale),
        ...dictionary.rolesPermissions?.permissionLabels
      },
      permissionSections: {
        ...granularPermissionSections[locale],
        ...dictionary.rolesPermissions?.permissionSections
      }
    }
  }
}
