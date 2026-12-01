import 'server-only'

import { sumBaseAtLockedRatesToUsd, toFiniteNumber } from '@/utils/formatCurrency'
import { serializeData } from '@/libs/serialize'

export const CRM_CLIENT_READ_PERMISSIONS = ['crm_client:read']
export const CRM_CLIENT_CREATE_PERMISSIONS = ['crm_client:create']
export const CRM_CLIENT_UPDATE_PERMISSIONS = ['crm_client:update']
export const CRM_CLIENT_DELETE_PERMISSIONS = ['crm_client:delete']
export const CRM_CLIENT_ACTIVITY_CREATE_PERMISSIONS = ['crm_client_activities:create']

const PROTECTED_CLIENT_RELATIONS = ['projects', 'contracts', 'invoices', 'incomes', 'activities']

export const canHardDeleteClient = client => {
  if (client?.lead_id) return false

  return PROTECTED_CLIENT_RELATIONS.every(relation => {
    const value = client?.[relation] ?? client?._count?.[relation] ?? 0

    return Array.isArray(value) ? value.length === 0 : Number(value) === 0
  })
}

const normalizeStaff = staff =>
  staff ? { ...staff, full_name: `${staff.first_name} ${staff.last_name}`.trim() } : null

const normalizeActivity = activity => ({
  ...activity,
  activity_date: activity.activity_date.toISOString(),
  due_date: activity.due_date?.toISOString() || null,
  created_at: activity.created_at?.toISOString() || null,
  staff: normalizeStaff(activity.staff)
})

export const normalizeClientListItem = client => serializeData({
  ...client,
  created_at: client.created_at.toISOString(),
  updated_at: client.updated_at.toISOString(),
  account_manager: normalizeStaff(client.account_manager),
  total_revenue: client.invoices
    .filter(invoice => invoice.status.value === 'PAID')
    .reduce((total, invoice) => total + toFiniteNumber(invoice.amount_base), 0)
    .toFixed(2),
  total_revenue_usd: sumBaseAtLockedRatesToUsd(client.invoices.filter(invoice => invoice.status.value === 'PAID')),
  invoices: undefined
})

export const normalizeClientDetail = client => {
  const leadActivities = client.lead?.activities || []

  const activities = [
    ...client.activities.map(activity => ({ ...activity, activity_origin: 'CLIENT' })),
    ...leadActivities.map(activity => ({ ...activity, activity_origin: 'LEAD' }))
  ]
    .filter((activity, index, all) => all.findIndex(item => item.id === activity.id) === index)
    .sort((left, right) => right.activity_date.getTime() - left.activity_date.getTime())
    .map(normalizeActivity)

  return serializeData({
    ...client,
    created_at: client.created_at.toISOString(),
    updated_at: client.updated_at.toISOString(),
    account_manager: normalizeStaff(client.account_manager),
    projects: client.projects.map(project => ({
      ...project,
      budget: project.budget.toFixed(2),
      exchange_rate: project.exchange_rate.toFixed(4),
      amount_base: project.amount_base.toFixed(2),
      start_date: project.start_date.toISOString(),
      end_date: project.end_date.toISOString()
    })),
    contracts: client.contracts.map(contract => ({
      ...contract,
      total_amount: contract.total_amount.toFixed(2),
      exchange_rate: contract.exchange_rate.toFixed(4),
      amount_base: contract.amount_base.toFixed(2),
      start_date: contract.start_date.toISOString(),
      end_date: contract.end_date.toISOString()
    })),
    invoices: client.invoices.map(invoice => ({
      ...invoice,
      amount: invoice.amount.toFixed(2),
      exchange_rate: invoice.exchange_rate.toFixed(4),
      amount_base: invoice.amount_base.toFixed(2),
      issued_date: invoice.issued_date.toISOString(),
      due_date: invoice.due_date.toISOString()
    })),
    activities,
    lead: client.lead ? { ...client.lead, activities: undefined } : null
  })
}
