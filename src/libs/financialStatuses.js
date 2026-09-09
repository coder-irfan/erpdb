import 'server-only'

import { STATUS_GROUPS } from '@/data/systemStatuses'
import { toFiniteNumber } from '@/utils/formatCurrency'

export const CENT_TOLERANCE = 0.005
export const ACTIVE_OPERATIONAL_STATUSES = STATUS_GROUPS.ACTIVE_OPERATIONAL
export const ACTIVE_LOAN_STATUSES = STATUS_GROUPS.ACTIVE_LOAN
export const CLOSED_LOAN_STATUSES = STATUS_GROUPS.CLOSED_LOAN

export const deriveSettlementStatus = (total, paid, {
  unpaid = 'UNPAID',
  partial = 'PARTIALLY_PAID',
  settled = 'PAID'
} = {}) => {
  const totalAmount = Math.max(0, toFiniteNumber(total))
  const paidAmount = Math.max(0, toFiniteNumber(paid))

  if (paidAmount <= CENT_TOLERANCE) return unpaid
  if (totalAmount - paidAmount <= CENT_TOLERANCE) return settled

  return partial
}

export const deriveReceivableStatus = (total, paid) =>
  deriveSettlementStatus(total, paid, { unpaid: 'PENDING', partial: 'PARTIAL', settled: 'PAID' })

export const isOverdue = ({ dueDate, completed = false, today }) =>
  Boolean(dueDate && today && dueDate < today && !completed)

export const isActiveStatus = (status, activeStatuses = ACTIVE_OPERATIONAL_STATUSES) =>
  activeStatuses.includes(String(status || '').toUpperCase())
