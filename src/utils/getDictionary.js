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
      approve_disburse: 'تأیید و پرداخت',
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
      approve_disburse: 'تایید او تادیه',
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

const getLocalizedPermissionLabels = locale => {
  const vocabulary = localizedPermissionVocabulary[locale]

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
      }
    }
  }
}
