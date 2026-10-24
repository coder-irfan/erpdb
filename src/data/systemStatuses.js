export const SYSTEM_STATUS_VALUES = Object.freeze({
  CONTRACT_STATUS: Object.freeze(['DRAFT', 'ACTIVE', 'EXPIRED', 'TERMINATED', 'CANCELLED']),
  INVOICE_STATUS: Object.freeze(['UNPAID', 'PARTIALLY_PAID', 'PAID', 'CANCELLED']),
  LEAVE_STATUS: Object.freeze(['PENDING', 'APPROVED', 'REJECTED', 'EXPIRED', 'CANCELLED']),
  PAYROLL_STATUS: Object.freeze(['DRAFT', 'PENDING', 'PAID']),
  LOAN_STATUS: Object.freeze(['REQUESTED', 'APPROVED', 'ACTIVE', 'PAID_OFF', 'REPAID', 'REJECTED', 'CANCELLED']),
  INVENTORY_STATUS: Object.freeze(['IN_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK']),
  PROJECT_STATUS: Object.freeze(['PLANNING', 'IN_PROGRESS', 'ON_HOLD', 'COMPLETED', 'CANCELLED']),
  LEAD_STATUS: Object.freeze(['NEW', 'CONTACTED', 'PROPOSAL_SENT', 'WON', 'LOST']),
  TASK_STATUS: Object.freeze(['TO_DO', 'IN_PROGRESS', 'REVIEW', 'COMPLETED', 'CANCELLED', 'ARCHIVED']),
  STAFF_STATUS: Object.freeze(['ACTIVE', 'INACTIVE', 'TERMINATED'])
})

export const STATUS_GROUPS = Object.freeze({
  ACTIVE_OPERATIONAL: Object.freeze(['ACTIVE', 'IN_PROGRESS']),

  // Approval alone does not create a receivable or payable. A loan becomes
  // financially active only once it has been disbursed/funded.
  ACTIVE_LOAN: Object.freeze(['ACTIVE']),
  CLOSED_LOAN: Object.freeze(['PAID_OFF', 'REPAID', 'REJECTED', 'CLOSED', 'CANCELLED']),
  ACTIVE_PROJECT: Object.freeze(['PLANNING', 'IN_PROGRESS', 'ON_HOLD']),
  CLOSED_PROJECT: Object.freeze(['COMPLETED', 'CANCELLED']),
  OUTSTANDING_INVOICE: Object.freeze(['UNPAID', 'PARTIALLY_PAID']),
  SETTLED_INVOICE: Object.freeze(['PAID', 'PARTIALLY_PAID']),
  ACTIVE_TASK_LEGACY: Object.freeze(['ACTIVE', 'IN_PROGRESS']),
  COMPLETED_TASK_LEGACY: Object.freeze(['COMPLETED', 'DONE']),
  TODO_TASK_LEGACY: Object.freeze(['TO_DO', 'TODO']),
  CLOSED_ASSIGNMENT: Object.freeze(['COMPLETED', 'CANCELLED', 'ARCHIVED']),
  CLOSED_DASHBOARD_TASK: Object.freeze(['COMPLETED', 'DONE', 'CANCELLED']),
  CLOSED_CONTRACT: Object.freeze(['EXPIRED', 'TERMINATED', 'CANCELLED', 'COMPLETED']),
  CLOSED_LEAD: Object.freeze(['WON', 'LOST', 'CONVERTED', 'CLOSED']),
  DRAFT_CONTRACT: Object.freeze(['DRAFT', 'PENDING_APPROVAL', 'PENDING_SIGNATURE']),
  OFFBOARDING_STAFF: Object.freeze(['INACTIVE', 'TERMINATED']),
  LEAVE_ATTENDANCE: Object.freeze(['LEAVE', 'LEAVE_PAID', 'LEAVE_UNPAID']),
  EXPENSE_APPROVAL: Object.freeze(['DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'PAID', 'REJECTED', 'REVERSED']),
  FINANCE_INCOME: Object.freeze(['PAID', 'PARTIAL', 'PENDING', 'REVERSED']),
  PAYROLL_LOCKED: Object.freeze(['FINALIZED', 'PAID', 'REVERSED'])
})

export const ATTENDANCE_STATUS_VALUES = Object.freeze([
  'PRESENT',
  'ABSENT',
  'LEAVE',
  'LEAVE_PAID',
  'LEAVE_UNPAID',
  'APPROVED'
])

export const MANUAL_ATTENDANCE_STATUS_VALUES = Object.freeze(['PRESENT', 'ABSENT'])
export const WORK_ATTENDANCE_STATUS_VALUES = Object.freeze(['PRESENT', 'APPROVED'])

export const SYSTEM_STATUS_CATEGORIES = Object.freeze(Object.keys(SYSTEM_STATUS_VALUES))

const systemStatusCategorySet = new Set(SYSTEM_STATUS_CATEGORIES)

export const isSystemStatusCategory = category => systemStatusCategorySet.has(category)

export const getSystemStatusValues = category => SYSTEM_STATUS_VALUES[category] || Object.freeze([])
