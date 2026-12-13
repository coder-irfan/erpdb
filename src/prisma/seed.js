import bcrypt from 'bcrypt'
import { PrismaClient } from '@prisma/client'

import { expandRolePermissionKeys, permissions } from '../data/permissionRegistry.js'
import {
  SYSTEM_CONTRACT_PAYMENT_INCOME_OPTION,
  SYSTEM_INVOICE_STATUS_OPTIONS,
  SYSTEM_PAYMENT_METHOD_OPTIONS
} from '../data/systemOptions.js'

const prisma = new PrismaClient()
const SUPPORT_PERMISSIONS = ['support.tickets.view', 'support.tickets.create']

const systemOwner = {
  name: process.env.SEED_SYSTEM_OWNER_NAME || process.env.SEED_SUPER_ADMIN_NAME || 'Admin',
  email: process.env.SEED_SYSTEM_OWNER_EMAIL || process.env.SEED_SUPER_ADMIN_EMAIL,
  password: process.env.SEED_SYSTEM_OWNER_PASSWORD || process.env.SEED_SUPER_ADMIN_PASSWORD
}

const roles = [
  {
    name: 'system_owner',
    display_name: 'System Owner',
    description: 'The protected owner of this ERP workspace; can manage Super Admin accounts',
    is_system: true,
    permissions: permissions.map(permission => permission.key)
  },
  {
    name: 'super_admin',
    display_name: 'Super Admin',
    description: 'Full access to every ERP module and system setting',
    is_system: true,
    permissions: permissions.map(permission => permission.key)
  },
  {
    name: 'hr_manager',
    display_name: 'HR Manager',
    description: 'Manage staff, contracts, leave, and timesheet records',
    is_system: false,
    permissions: [
      'dashboard:read',
      'dashboard_personal:read',
      'dashboard_hr:read',
      'dashboard_payroll:read',
      'hrm:read',
      'hrm:write',
      'hrm:delete',
      'hrm_staff:read',
      'hrm_staff:create',
      'hrm_staff:update',
      'hrm_staff:delete',
      'hrm_contract:read',
      'hrm_contract:write',
      'hrm_timesheet:read',
      'hrm_timesheet:write',
      'hrm_timesheet:delete',
      'hrm_leave:read',
      'hrm_leave:write',
      'hrm_payroll:read',
      'hrm_payroll:write',
      'hrm_payroll:delete',
      'hrm_reports:read',
      'options_hrm_off_days:read',
      'options_hrm_off_days:manage',
      'finance_salary:read',
      'finance_salary:write',
      'finance_salary:delete',
      ...SUPPORT_PERMISSIONS
    ]
  },
  {
    name: 'finance_manager',
    display_name: 'Finance Manager',
    description: 'Manage income, expenses, salary, loans, and inventory records',
    is_system: false,
    permissions: [
      'dashboard:read',
      'dashboard_personal:read',
      'dashboard_finance_summary:read',
      'dashboard_finance_detail:read',
      'dashboard_payroll:read',
      'dashboard_inventory:read',
      'finance:read',
      'finance:write',
      'finance:delete',
      'finance_income:read',
      'finance_income:write',
      'finance_income:delete',
      'finance_expense:read',
      'finance_expense:write',
      'finance_expense:approve',
      'finance_expense:pay',
      'finance_expense:delete',
      'finance_salary:read',
      'finance_salary:write',
      'finance_salary:delete',
      'finance_loan:read',
      'finance_loan:write',
      'finance_loan:delete',
      'finance_inventory:read',
      'finance_inventory:write',
      'finance_inventory:delete',
      'finance_reports:read',
      'contracts:read',
      'hrm_contract:read',
      'hrm_payroll:read',
      'hrm_payroll:write',
      'hrm_reports:read',
      ...SUPPORT_PERMISSIONS
    ]
  },
  {
    name: 'inventory_manager',
    display_name: 'Inventory Manager',
    description: 'Manage inventory items, stock movements, and inventory reporting',
    is_system: false,
    permissions: [
      'dashboard:read',
      'dashboard_personal:read',
      'dashboard_inventory:read',
      'finance:read',
      'finance_inventory:read',
      'finance_inventory:write',
      'finance_inventory:delete',
      'finance_reports:read',
      ...SUPPORT_PERMISSIONS
    ]
  },
  {
    name: 'employee',
    display_name: 'Employee',
    description: 'View assigned work and personal HR records',
    is_system: false,
    permissions: [
      'dashboard:read',
      'dashboard_personal:read',
      'hrm:read',
      'hrm_timesheet:read',
      'hrm_leave:read',
      'hrm_leave:create',
      'hrm_leave:update',
      'tasks:read_assigned',
      ...SUPPORT_PERMISSIONS
    ]
  },
  {
    name: 'project_manager',
    display_name: 'Project Manager',
    description: 'Manage projects and their tasks',
    is_system: false,
    permissions: [
      'dashboard:read',
      'dashboard_personal:read',
      'dashboard_operations:read',
      'dashboard_project_profitability:read',
      'projects:read',
      'projects:write',
      'projects:delete',
      'tasks:read',
      'tasks:write',
      'tasks:delete',
      'finance:read',
      'finance_expense:read',
      'finance_expense:approve',
      ...SUPPORT_PERMISSIONS
    ]
  },
  {
    name: 'sales_manager',
    display_name: 'Sales Manager',
    description: 'Manage CRM leads, clients, visitors, activities, and conversions',
    is_system: false,
    permissions: [
      'dashboard:read',
      'dashboard_personal:read',
      'dashboard_sales:read',
      'crm:read',
      'crm:write',
      'crm:delete',
      'crm_lead:read',
      'crm_lead:write',
      'crm_lead:delete',
      'crm_client:read',
      'crm_client:write',
      'crm_client:delete',
      'crm_visitor:read',
      'crm_visitor:write',
      'crm_visitor:delete',
      'contracts:read',
      'contracts:write',
      'options:read',
      ...SUPPORT_PERMISSIONS
    ]
  }
]

const syncRolePermissions = async (transaction, roleId, permissionIds) => {
  await transaction.rolepermission.deleteMany({
    where: {
      role_id: roleId,
      permission_id: { notIn: permissionIds }
    }
  })

  await transaction.rolepermission.createMany({
    data: permissionIds.map(permissionId => ({
      role_id: roleId,
      permission_id: permissionId
    })),
    skipDuplicates: true
  })
}

const contractStatuses = [
  { label: 'Draft', value: 'DRAFT', color_code: 'secondary', sort_order: 1 },
  { label: 'Active', value: 'ACTIVE', color_code: 'success', sort_order: 2 },
  { label: 'Expired', value: 'EXPIRED', color_code: 'warning', sort_order: 3 },
  { label: 'Terminated', value: 'TERMINATED', color_code: 'error', sort_order: 4 },
  { label: 'Cancelled', value: 'CANCELLED', color_code: 'secondary', sort_order: 5 }
]

const contractTypes = [
  { category: 'CONTRACT_TYPE_HRM', label: 'Employment', value: 'EMPLOYMENT', sort_order: 1 },
  { category: 'CONTRACT_TYPE_HRM', label: 'Contractor', value: 'CONTRACTOR', sort_order: 2 },
  { category: 'CONTRACT_TYPE_HRM', label: 'Internship', value: 'INTERNSHIP', sort_order: 3 },
  { category: 'CONTRACT_TYPE_HRM', label: 'Hybrid', value: 'HYBRID', sort_order: 4 },
  { category: 'CONTRACT_TYPE_CUSTOMER', label: 'SLA', value: 'SLA', sort_order: 1 },
  { category: 'CONTRACT_TYPE_CUSTOMER', label: 'Fixed-Price', value: 'FIXED_PRICE', sort_order: 2 },
  { category: 'CONTRACT_TYPE_CUSTOMER', label: 'Retainer', value: 'RETAINER', sort_order: 3 },
  { category: 'CONTRACT_TYPE_CUSTOMER', label: 'NDA', value: 'NDA', sort_order: 4 },
  { category: 'CONTRACT_TYPE_CUSTOMER', label: 'Payment Schedule', value: 'PAYMENT_SCHEDULE', sort_order: 5 },
  { category: 'CONTRACT_TYPE_CUSTOMER', label: 'Installment Agreement', value: 'INSTALLMENT_AGREEMENT', sort_order: 6 },
  { category: 'CONTRACT_TYPE_CUSTOMER', label: 'Settlement', value: 'SETTLEMENT', sort_order: 7 },
  { category: 'CONTRACT_TYPE_OTHER', label: 'Vendor Supply', value: 'VENDOR_SUPPLY', sort_order: 1 },
  { category: 'CONTRACT_TYPE_OTHER', label: 'Office Lease', value: 'OFFICE_LEASE', sort_order: 2 },
  { category: 'CONTRACT_TYPE_OTHER', label: 'External NDA', value: 'EXTERNAL_NDA', sort_order: 3 }
]

const contractServiceTypes = [
  { label: 'Website Development', value: 'WEBSITE_DEVELOPMENT', sort_order: 1 },
  { label: 'Database', value: 'DATABASE', sort_order: 2 },
  { label: 'Graphic Design', value: 'GRAPHIC_DESIGN', sort_order: 3 },
  { label: 'Hosting & Domain', value: 'HOSTING_DOMAIN', sort_order: 4 },
  { label: 'Other', value: 'OTHER', sort_order: 5 }
]

const hostingDomainOptions = [
  { category: 'HOSTING_PLAN', label: 'Shared Hosting', value: 'SHARED_HOSTING', sort_order: 1 },
  { category: 'HOSTING_PLAN', label: 'Standard VPS', value: 'STANDARD_VPS', sort_order: 2 },
  { category: 'HOSTING_PLAN', label: 'Dedicated Server', value: 'DEDICATED_SERVER', sort_order: 3 },
  { category: 'HOSTING_PLAN', label: 'Reseller', value: 'RESELLER', sort_order: 4 },
  { category: 'DOMAIN_TLD', label: '.af', value: '.af', sort_order: 1 },
  { category: 'DOMAIN_TLD', label: '.com', value: '.com', sort_order: 2 },
  { category: 'DOMAIN_TLD', label: '.net', value: '.net', sort_order: 3 },
  { category: 'DOMAIN_TLD', label: '.org', value: '.org', sort_order: 4 },
  { category: 'DOMAIN_TLD', label: '.edu.af', value: '.edu.af', sort_order: 5 }
]

const graphicDesignDeliverables = [
  { label: 'Logo & Brand Identity', value: 'LOGO_BRAND_IDENTITY', sort_order: 1 },
  { label: 'Social Media Post', value: 'SOCIAL_MEDIA_POST', sort_order: 2 },
  { label: 'UI/UX Screen Design', value: 'UI_UX_SCREEN', sort_order: 3 },
  { label: 'Banner / Poster', value: 'BANNER_POSTER', sort_order: 4 },
  { label: 'Packaging Design', value: 'PACKAGING_DESIGN', sort_order: 5 },
  { label: 'Brochure / Catalog', value: 'BROCHURE_CATALOG', sort_order: 6 },
  { label: 'Vector Graphic', value: 'VECTOR_GRAPHIC', sort_order: 7 },
  { label: 'Business Card', value: 'BUSINESS_CARD', sort_order: 8 }
]

const contractDurations = [
  { label: '3 Months', value: '3_MONTHS', duration_amount: 3, duration_unit: 'MONTH', sort_order: 1 },
  { label: '6 Months', value: '6_MONTHS', duration_amount: 6, duration_unit: 'MONTH', sort_order: 2 },
  { label: '1 Year', value: '1_YEAR', duration_amount: 1, duration_unit: 'YEAR', sort_order: 3 },
  { label: '2 Years', value: '2_YEARS', duration_amount: 2, duration_unit: 'YEAR', sort_order: 4 },
  { label: '3 Years', value: '3_YEARS', duration_amount: 3, duration_unit: 'YEAR', sort_order: 5 },
  { label: '5 Years', value: '5_YEARS', duration_amount: 5, duration_unit: 'YEAR', sort_order: 6 }
]

const contractCountries = [
  { label: 'Afghanistan', value: 'AFGHANISTAN', sort_order: 1, is_default: true },
  { label: 'United States', value: 'UNITED_STATES', sort_order: 2 }
]

const contractLanguages = [
  { label: 'English', value: 'ENGLISH', sort_order: 1, is_default: true },
  { label: 'Dari', value: 'DARI', sort_order: 2 },
  { label: 'Pashto', value: 'PASHTO', sort_order: 3 },
  { label: 'Arabic', value: 'ARABIC', sort_order: 4 },
  { label: 'Urdu', value: 'URDU', sort_order: 5 }
]

const contractLevels = [
  { label: 'Standard', value: 'STANDARD', sort_order: 1, is_default: true },
  { label: 'Premium', value: 'PREMIUM', sort_order: 2 },
  { label: 'Enterprise', value: 'ENTERPRISE', sort_order: 3 }
]

const invoiceStatuses = SYSTEM_INVOICE_STATUS_OPTIONS

const paymentMethods = SYSTEM_PAYMENT_METHOD_OPTIONS

const incomeTypes = [
  SYSTEM_CONTRACT_PAYMENT_INCOME_OPTION,
  { label: 'Project Revenue', value: 'PROJECT_REVENUE', color_code: 'primary', sort_order: 2 },
  { label: 'Service Income', value: 'SERVICE_INCOME', color_code: 'info', sort_order: 3 },
  { label: 'Other Income', value: 'OTHER_INCOME', color_code: 'secondary', sort_order: 4 }
]

const leaveTypes = [
  { label: 'Annual Leave', value: 'ANNUAL', leave_behavior: 'PAID_BALANCE', sort_order: 1 },
  { label: 'Sick Leave', value: 'SICK', leave_behavior: 'PAID_BALANCE', sort_order: 2 },
  { label: 'Casual Leave', value: 'CASUAL', leave_behavior: 'PAID_BALANCE', sort_order: 3 },
  { label: 'Unpaid Leave', value: 'UNPAID', leave_behavior: 'UNPAID', sort_order: 4 }
]

const leaveStatuses = [
  { label: 'Pending', value: 'PENDING', sort_order: 1 },
  { label: 'Approved', value: 'APPROVED', sort_order: 2 },
  { label: 'Rejected', value: 'REJECTED', sort_order: 3 },
  { label: 'Expired', value: 'EXPIRED', sort_order: 4 },
  { label: 'Cancelled', value: 'CANCELLED', sort_order: 5 }
]

const payrollStatuses = [
  { label: 'Draft', value: 'DRAFT', color_code: 'secondary', sort_order: 1 },
  { label: 'Pending', value: 'PENDING', color_code: 'warning', sort_order: 2 },
  { label: 'Paid', value: 'PAID', color_code: 'success', sort_order: 3 }
]

const payrollPaymentMethods = [
  { label: 'Cash', value: 'CASH', sort_order: 1 },
  { label: 'Bank Transfer', value: 'BANK_TRANSFER', sort_order: 2 },
  { label: 'Check', value: 'CHECK', sort_order: 3 }
]

const loanStatuses = [
  { label: 'Requested', value: 'REQUESTED', color_code: 'secondary', sort_order: 1, is_default: true },
  { label: 'Approved', value: 'APPROVED', color_code: 'info', sort_order: 2 },
  { label: 'Active', value: 'ACTIVE', color_code: 'warning', sort_order: 3 },
  { label: 'Fully Paid', value: 'PAID_OFF', color_code: 'success', sort_order: 4 },
  { label: 'Rejected', value: 'REJECTED', color_code: 'error', sort_order: 5 },
  { label: 'Cancelled', value: 'CANCELLED', color_code: 'secondary', sort_order: 6 }
]

const inventoryStatuses = [
  { label: 'In Stock', value: 'IN_STOCK', color_code: 'success', sort_order: 1, is_default: true },
  { label: 'Low Stock', value: 'LOW_STOCK', color_code: 'warning', sort_order: 2 },
  { label: 'Out of Stock', value: 'OUT_OF_STOCK', color_code: 'error', sort_order: 3 }
]

const inventoryCategories = [
  { label: 'General', value: 'GENERAL', color_code: 'secondary', sort_order: 1, is_default: true },
  { label: 'Computers', value: 'COMPUTERS', color_code: 'primary', sort_order: 2 },
  { label: 'Networking', value: 'NETWORKING', color_code: 'info', sort_order: 3 },
  { label: 'Office Equipment', value: 'OFFICE_EQUIPMENT', color_code: 'success', sort_order: 4 },
  { label: 'Consumables', value: 'CONSUMABLES', color_code: 'warning', sort_order: 5 },
  { label: 'Furniture', value: 'FURNITURE', color_code: 'secondary', sort_order: 6 }
]

const expenseTypes = [
  { label: 'Office Supplies', value: 'OFFICE_SUPPLIES', color_code: 'info', sort_order: 1, is_default: true },
  { label: 'Project Cost', value: 'PROJECT_COST', color_code: 'primary', sort_order: 2 },
  { label: 'Travel & Transport', value: 'TRAVEL', color_code: 'warning', sort_order: 3 },
  { label: 'Utilities', value: 'UTILITIES', color_code: 'secondary', sort_order: 4 },
  { label: 'Rent', value: 'RENT', color_code: 'error', sort_order: 5 },
  { label: 'Marketing', value: 'MARKETING', color_code: 'success', sort_order: 6 },
  { label: 'Software Subscriptions', value: 'SOFTWARE_SUBSCRIPTIONS', color_code: 'info', sort_order: 7 },
  { label: 'Other Expense', value: 'OTHER_EXPENSE', color_code: 'secondary', sort_order: 8 },
  { label: 'Payroll Expenses', value: 'PAYROLL_EXPENSES', color_code: 'info', sort_order: 9 }
]

const projectStatuses = [
  { label: 'Planning', value: 'PLANNING', color_code: 'info', sort_order: 1, is_default: true },
  { label: 'In Progress', value: 'IN_PROGRESS', color_code: 'primary', sort_order: 2 },
  { label: 'On Hold', value: 'ON_HOLD', color_code: 'warning', sort_order: 3 },
  { label: 'Completed', value: 'COMPLETED', color_code: 'success', sort_order: 4 },
  { label: 'Cancelled', value: 'CANCELLED', color_code: 'secondary', sort_order: 5 }
]

const projectPriorities = [
  { label: 'Low', value: 'LOW', color_code: 'success', sort_order: 1 },
  { label: 'Medium', value: 'MEDIUM', color_code: 'info', sort_order: 2, is_default: true },
  { label: 'High', value: 'HIGH', color_code: 'warning', sort_order: 3 },
  { label: 'Urgent', value: 'URGENT', color_code: 'error', sort_order: 4 }
]

const leadStatuses = [
  { label: 'New', value: 'NEW', color_code: 'primary', sort_order: 1 },
  { label: 'Contacted', value: 'CONTACTED', color_code: 'info', sort_order: 2 },
  { label: 'Proposal Sent', value: 'PROPOSAL_SENT', color_code: 'warning', sort_order: 3 },
  { label: 'Won', value: 'WON', color_code: 'success', sort_order: 4 },
  { label: 'Lost', value: 'LOST', color_code: 'error', sort_order: 5 }
]

const leadSources = [
  { label: 'Website', value: 'WEBSITE', color_code: 'primary', sort_order: 1 },
  { label: 'Referral', value: 'REFERRAL', color_code: 'success', sort_order: 2 },
  { label: 'Walk-in', value: 'WALK_IN', color_code: 'info', sort_order: 3 },
  { label: 'Email Campaign', value: 'EMAIL_CAMPAIGN', color_code: 'warning', sort_order: 4 },
  { label: 'Other', value: 'OTHER', color_code: 'secondary', sort_order: 5 },
  { label: 'Direct Client', value: 'DIRECT_CLIENT', color_code: 'success', sort_order: 6 }
]

const taskStatuses = [
  { label: 'To-Do', value: 'TO_DO', color_code: 'secondary', sort_order: 1, is_default: true },
  { label: 'In Progress', value: 'IN_PROGRESS', color_code: 'primary', sort_order: 2 },
  { label: 'Review', value: 'REVIEW', color_code: 'warning', sort_order: 3 },
  { label: 'Done', value: 'COMPLETED', color_code: 'success', sort_order: 4 },
  { label: 'Cancelled', value: 'CANCELLED', color_code: 'secondary', sort_order: 5 },
  { label: 'Archived', value: 'ARCHIVED', color_code: 'secondary', sort_order: 6 }
]

const taskPriorities = [
  { label: 'Low', value: 'LOW', color_code: 'success', sort_order: 1 },
  { label: 'Medium', value: 'MEDIUM', color_code: 'info', sort_order: 2, is_default: true },
  { label: 'High', value: 'HIGH', color_code: 'warning', sort_order: 3 },
  { label: 'Urgent', value: 'URGENT', color_code: 'error', sort_order: 4 }
]

const main = async () => {
  if (!systemOwner.email || !systemOwner.password) {
    throw new Error('SEED_SYSTEM_OWNER_EMAIL and SEED_SYSTEM_OWNER_PASSWORD must be set before seeding.')
  }

  const passwordHash = await bcrypt.hash(systemOwner.password, 10)

  await prisma.$transaction(
    async transaction => {
      const permissionIdsByKey = new Map()

      for (const permission of permissions) {
        const savedPermission = await transaction.permission.upsert({
          where: { key: permission.key },
          update: {
            module: permission.module,
            description: permission.description
          },
          create: permission
        })

        permissionIdsByKey.set(savedPermission.key, savedPermission.id)
      }

      for (const status of contractStatuses) {
        await transaction.option.upsert({
          where: { category_value: { category: 'CONTRACT_STATUS', value: status.value } },
          update: { ...status, is_active: true },
          create: { category: 'CONTRACT_STATUS', ...status, is_active: true }
        })
      }

      await transaction.option.updateMany({
        where: { category: 'CONTRACT_STATUS', value: 'PENDING' },
        data: { is_active: false, is_default: false }
      })

      for (const contractType of contractTypes) {
        await transaction.option.upsert({
          where: { category_value: { category: contractType.category, value: contractType.value } },
          update: { ...contractType, is_active: true },
          create: { ...contractType, is_active: true }
        })
      }

      for (const serviceType of contractServiceTypes) {
        await transaction.option.upsert({
          where: { category_value: { category: 'CONTRACT_SERVICE_TYPE', value: serviceType.value } },
          update: { ...serviceType, is_active: true },
          create: { category: 'CONTRACT_SERVICE_TYPE', ...serviceType, is_active: true }
        })
      }

      for (const option of hostingDomainOptions) {
        await transaction.option.upsert({
          where: { category_value: { category: option.category, value: option.value } },
          update: { ...option, is_active: true },
          create: { ...option, is_active: true }
        })
      }

      for (const deliverable of graphicDesignDeliverables) {
        await transaction.option.upsert({
          where: {
            category_value: { category: 'GRAPHIC_DESIGN_DELIVERABLE', value: deliverable.value }
          },
          update: { ...deliverable, is_active: true },
          create: { category: 'GRAPHIC_DESIGN_DELIVERABLE', ...deliverable, is_active: true }
        })
      }

      for (const duration of contractDurations) {
        await transaction.option.upsert({
          where: { category_value: { category: 'CONTRACT_DURATION', value: duration.value } },
          update: { ...duration, is_active: true },
          create: { category: 'CONTRACT_DURATION', ...duration, is_active: true }
        })
      }

      for (const country of contractCountries) {
        await transaction.option.upsert({
          where: { category_value: { category: 'CONTRACT_COUNTRY', value: country.value } },
          update: { ...country, is_active: true },
          create: { category: 'CONTRACT_COUNTRY', ...country, is_active: true }
        })
        await transaction.option.upsert({
          where: { category_value: { category: 'COUNTRY', value: country.value } },
          update: { ...country, is_active: true },
          create: { category: 'COUNTRY', ...country, is_active: true }
        })
      }

      for (const language of contractLanguages) {
        await transaction.option.upsert({
          where: { category_value: { category: 'CONTRACT_LANGUAGE', value: language.value } },
          update: { ...language, is_active: true },
          create: { category: 'CONTRACT_LANGUAGE', ...language, is_active: true }
        })
      }

      for (const level of contractLevels) {
        await transaction.option.upsert({
          where: { category_value: { category: 'CONTRACT_LEVEL', value: level.value } },
          update: { ...level, is_active: true },
          create: { category: 'CONTRACT_LEVEL', ...level, is_active: true }
        })
      }

      for (const status of invoiceStatuses) {
        await transaction.option.upsert({
          where: { category_value: { category: 'INVOICE_STATUS', value: status.value } },
          update: { ...status, is_active: true },
          create: { category: 'INVOICE_STATUS', ...status, is_active: true }
        })
      }

      for (const method of paymentMethods) {
        await transaction.option.upsert({
          where: { category_value: { category: 'PAYMENT_METHOD', value: method.value } },
          update: { ...method, is_active: true },
          create: { category: 'PAYMENT_METHOD', ...method, is_active: true }
        })
      }

      for (const incomeType of incomeTypes) {
        await transaction.option.upsert({
          where: { category_value: { category: 'INCOME_TYPE', value: incomeType.value } },
          update: { ...incomeType, is_active: true },
          create: { category: 'INCOME_TYPE', ...incomeType, is_active: true }
        })
      }

      for (const leaveType of leaveTypes) {
        await transaction.option.upsert({
          where: { category_value: { category: 'LEAVE_TYPE', value: leaveType.value } },
          update: { ...leaveType, is_active: true },
          create: { category: 'LEAVE_TYPE', ...leaveType, is_active: true }
        })
      }

      for (const leaveStatus of leaveStatuses) {
        await transaction.option.upsert({
          where: { category_value: { category: 'LEAVE_STATUS', value: leaveStatus.value } },
          update: { ...leaveStatus, is_active: true },
          create: { category: 'LEAVE_STATUS', ...leaveStatus, is_active: true }
        })
      }

      for (const payrollStatus of payrollStatuses) {
        await transaction.option.upsert({
          where: { category_value: { category: 'PAYROLL_STATUS', value: payrollStatus.value } },
          update: { ...payrollStatus, is_active: true },
          create: { category: 'PAYROLL_STATUS', ...payrollStatus, is_active: true }
        })
      }

      for (const paymentMethod of payrollPaymentMethods) {
        await transaction.option.upsert({
          where: { category_value: { category: 'PAYROLL_PAYMENT_METHOD', value: paymentMethod.value } },
          update: { ...paymentMethod, is_active: true },
          create: { category: 'PAYROLL_PAYMENT_METHOD', ...paymentMethod, is_active: true }
        })
      }

      for (const loanStatus of loanStatuses) {
        await transaction.option.upsert({
          where: { category_value: { category: 'LOAN_STATUS', value: loanStatus.value } },
          update: { ...loanStatus, is_active: true },
          create: { category: 'LOAN_STATUS', ...loanStatus, is_active: true }
        })
      }

      for (const inventoryStatus of inventoryStatuses) {
        await transaction.option.upsert({
          where: { category_value: { category: 'INVENTORY_STATUS', value: inventoryStatus.value } },
          update: { ...inventoryStatus, is_active: true },
          create: { category: 'INVENTORY_STATUS', ...inventoryStatus, is_active: true }
        })
      }

      for (const inventoryCategory of inventoryCategories) {
        await transaction.option.upsert({
          where: { category_value: { category: 'INVENTORY_CATEGORY', value: inventoryCategory.value } },
          update: { ...inventoryCategory, is_active: true },
          create: { category: 'INVENTORY_CATEGORY', ...inventoryCategory, is_active: true }
        })
      }

      for (const expenseType of expenseTypes) {
        await transaction.option.upsert({
          where: { category_value: { category: 'EXPENSE_TYPE', value: expenseType.value } },
          update: { ...expenseType, is_active: true },
          create: { category: 'EXPENSE_TYPE', ...expenseType, is_active: true }
        })
      }

      for (const projectStatus of projectStatuses) {
        await transaction.option.upsert({
          where: { category_value: { category: 'PROJECT_STATUS', value: projectStatus.value } },
          update: { ...projectStatus, is_active: true },
          create: { category: 'PROJECT_STATUS', ...projectStatus, is_active: true }
        })
      }

      await transaction.option.updateMany({
        where: { category: 'PROJECT_STATUS', value: 'ACTIVE' },
        data: { is_active: false, is_default: false }
      })

      for (const projectPriority of projectPriorities) {
        await transaction.option.upsert({
          where: { category_value: { category: 'PROJECT_PRIORITY', value: projectPriority.value } },
          update: { ...projectPriority, is_active: true },
          create: { category: 'PROJECT_PRIORITY', ...projectPriority, is_active: true }
        })
      }

      for (const leadStatus of leadStatuses) {
        await transaction.option.upsert({
          where: { category_value: { category: 'LEAD_STATUS', value: leadStatus.value } },
          update: { ...leadStatus, is_active: true },
          create: { category: 'LEAD_STATUS', ...leadStatus, is_active: true }
        })
      }

      for (const leadSource of leadSources) {
        await transaction.option.upsert({
          where: { category_value: { category: 'LEAD_SOURCE', value: leadSource.value } },
          update: { ...leadSource, is_active: true },
          create: { category: 'LEAD_SOURCE', ...leadSource, is_active: true }
        })
      }

      for (const taskStatus of taskStatuses) {
        await transaction.option.upsert({
          where: { category_value: { category: 'TASK_STATUS', value: taskStatus.value } },
          update: { ...taskStatus, is_active: true },
          create: { category: 'TASK_STATUS', ...taskStatus, is_active: true }
        })
      }

      for (const taskPriority of taskPriorities) {
        await transaction.option.upsert({
          where: { category_value: { category: 'TASK_PRIORITY', value: taskPriority.value } },
          update: { ...taskPriority, is_active: true },
          create: { category: 'TASK_PRIORITY', ...taskPriority, is_active: true }
        })
      }

      let systemOwnerRole

      for (const roleDefinition of roles) {
        const { permissions: configuredPermissionKeys, ...roleData } = roleDefinition

        const rolePermissionKeys =
          ['system_owner', 'super_admin'].includes(roleDefinition.name)
            ? permissions.map(permission => permission.key)
            : expandRolePermissionKeys(configuredPermissionKeys)

        const role = await transaction.role.upsert({
          where: { name: roleData.name },
          update: {
            display_name: roleData.display_name,
            description: roleData.description,
            is_system: roleData.is_system
          },
          create: roleData
        })

        const permissionIds = rolePermissionKeys.map(permissionKey => permissionIdsByKey.get(permissionKey))

        await syncRolePermissions(transaction, role.id, permissionIds)

        if (role.name === 'system_owner') {
          systemOwnerRole = role
        }
      }

      if (!systemOwnerRole) {
        throw new Error('System Owner role was not created.')
      }

      await transaction.user.upsert({
        where: { email: systemOwner.email },
        update: {
          name: systemOwner.name,
          account_status: 'ACTIVE',
          roles: {
            set: [{ id: systemOwnerRole.id }]
          }
        },
        create: {
          name: systemOwner.name,
          email: systemOwner.email,
          password_hash: passwordHash,
          account_status: 'ACTIVE',
          roles: {
            connect: { id: systemOwnerRole.id }
          }
        }
      })
    },
    {
      maxWait: 600000, // Maximum time Prisma will wait to acquire a transaction (10 mins)
      timeout: 900000 // Maximum time the transaction is allowed to run (15 mins)
    }
  )
  process.stdout.write('Permissions, roles, System Owner, and system options seeded successfully.\n')
}

main()
  .catch(error => {
    process.stderr.write(`${error.stack || error.message}\n`)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
