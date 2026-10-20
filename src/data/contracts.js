export const CONTRACT_STATUSES = Object.freeze([
  Object.freeze({ label: 'Draft', value: 'DRAFT', color_code: 'secondary', sort_order: 1, is_default: true }),
  Object.freeze({ label: 'Active', value: 'ACTIVE', color_code: 'success', sort_order: 2, is_default: false }),
  Object.freeze({ label: 'Expired', value: 'EXPIRED', color_code: 'warning', sort_order: 3, is_default: false }),
  Object.freeze({ label: 'Terminated', value: 'TERMINATED', color_code: 'error', sort_order: 4, is_default: false }),
  Object.freeze({ label: 'Cancelled', value: 'CANCELLED', color_code: 'secondary', sort_order: 5, is_default: false })
])

export const CONTRACT_STATUS_VALUES = Object.freeze(CONTRACT_STATUSES.map(status => status.value))

// Customer agreements are commercial records. Their lifecycle is deliberately
// one-way so a closed agreement cannot be silently made operational again.
export const CUSTOMER_CONTRACT_STATUS_TRANSITIONS = Object.freeze({
  DRAFT: Object.freeze(['ACTIVE', 'CANCELLED']),
  ACTIVE: Object.freeze(['EXPIRED', 'TERMINATED']),
  EXPIRED: Object.freeze([]),
  TERMINATED: Object.freeze([]),
  CANCELLED: Object.freeze([])
})

export const canTransitionCustomerContractStatus = (currentStatus, nextStatus) =>
  currentStatus === nextStatus || Boolean(CUSTOMER_CONTRACT_STATUS_TRANSITIONS[currentStatus]?.includes(nextStatus))

// A cancellation is for a mistaken draft; it is intentionally terminal and
// cannot replace the termination workflow for an active employment contract.
export const STAFF_CONTRACT_STATUS_TRANSITIONS = Object.freeze({
  DRAFT: Object.freeze(['ACTIVE', 'TERMINATED', 'CANCELLED']),
  PENDING: Object.freeze(['DRAFT', 'ACTIVE', 'TERMINATED', 'CANCELLED']),
  ACTIVE: Object.freeze(['DRAFT', 'EXPIRED', 'TERMINATED']),
  EXPIRED: Object.freeze(['ACTIVE', 'TERMINATED']),
  TERMINATED: Object.freeze([]),
  CANCELLED: Object.freeze([])
})

export const canTransitionStaffContractStatus = (currentStatus, nextStatus) =>
  currentStatus === nextStatus || Boolean(STAFF_CONTRACT_STATUS_TRANSITIONS[currentStatus]?.includes(nextStatus))
