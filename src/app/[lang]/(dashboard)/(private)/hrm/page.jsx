import { getServerSession } from 'next-auth'

import { getContractFormOptions, getStaffContracts } from '@/actions/hrm/contracts'
import { getStaffList, getStaffStats } from '@/actions/hrm/staff'
import { authOptions } from '@/libs/auth'
import { getCompanySetupRecord } from '@/libs/companySetup'
import { getTeamsDictionary } from '@/data/dictionaries/teams'
import { getKabulToday } from '@/libs/hrmTimesheets'
import { getBrandingSettings } from '@/libs/systemSettings'
import { getDictionary } from '@/utils/getDictionary'
import { hasAnyPermission, hasAttendancePayrollOverrideRole } from '@/utils/rbac'
import HrmWorkspace from '@/views/hrm/HrmWorkspace'

const EMPTY_STAFF_RESULT = { staff: [], totalCount: 0, page: 1, totalPages: 1, positions: [] }
const EMPTY_STAFF_STATS = { total: 0, active: 0, inactive: 0, terminated: 0 }

const EMPTY_CONTRACT_RESULT = {
  contracts: [],
  totalCount: 0,
  page: 1,
  totalPages: 1,
  summary: { current: 0, upcoming: 0, expired: 0, expiringSoon: 0 }
}

const EMPTY_CONTRACT_OPTIONS = {
  staff: [],
  clients: [],
  leads: [],
  invoices: [],
  templates: [],
  clauses: [],
  contractTypes: [],
  policies: [],
  statuses: [],
  options: { CONTRACT_TYPES: [], CONTRACT_STATUS: [], CONTRACT_DURATION: [], CONTRACT_COUNTRY: [], CONTRACT_LEVEL: [] },
  setup: { currency_code: 'AFN' },
  baseCurrency: 'AFN',
  exchangeRate: '65.0000'
}

const HrmPage = async props => {
  const { lang } = await props.params

  const [dictionary, session, setup, branding] = await Promise.all([
    getDictionary(lang),
    getServerSession(authOptions),
    getCompanySetupRecord(),
    getBrandingSettings()
  ])

  const permissions = {
    staff: {
      read: hasAnyPermission(session, ['hrm_staff:read']),
      canCreate: hasAnyPermission(session, ['hrm:write', 'hrm_staff:create']),
      canUpdate: hasAnyPermission(session, [
        'hrm:write',
        'hrm_staff:update',
        'hrm_staff_personal:update',
        'hrm_staff_employment:update',
        'hrm_staff_private_identity:update'
      ]),
      canChangeStatus: hasAnyPermission(session, ['hrm_staff:change_status']),
      canDelete: hasAnyPermission(session, ['hrm_staff:delete']),
      canManageDocuments: hasAnyPermission(session, ['hrm_staff_documents:manage']),
      canAssignContract: hasAnyPermission(session, ['hrm_contract:create']),
      detailPermissions: {
        salary: hasAnyPermission(session, ['hrm_staff_salary:read']),
        compensation: hasAnyPermission(session, ['hrm_staff_compensation:read']),
        privateIdentity: hasAnyPermission(session, ['hrm_staff_private_identity:read']),
        employmentTerms: hasAnyPermission(session, ['hrm_staff_employment_terms:read']),
        contractCompensation: hasAnyPermission(session, ['hrm_contract_compensation:read']),
        contractDocuments: hasAnyPermission(session, ['hrm_contract_document:read']),
        contracts: hasAnyPermission(session, ['hrm_staff_contracts:read']),
        attendance: hasAnyPermission(session, ['hrm_staff_attendance:read']),
        documents: hasAnyPermission(session, ['hrm_staff_documents:read']),
        printContracts: hasAnyPermission(session, ['hrm_staff_contracts:print', 'hrm_contract:print'])
      }
    },
    teams: {
      read: hasAnyPermission(session, ['hrm_team:read']),
      canManage: hasAnyPermission(session, ['hrm_team:manage'])
    },
    contracts: {
      read: hasAnyPermission(session, ['hrm_contract:read']),
      canWrite: hasAnyPermission(session, ['hrm:write', 'hrm_contract:write']),
      canDelete: hasAnyPermission(session, ['hrm:delete', 'hrm_contract:delete'])
    },
    leaves: { read: hasAnyPermission(session, ['hrm_leave:read']) },
    timesheets: { read: hasAnyPermission(session, ['hrm_timesheet:read']) },
    reports: {
      read: hasAnyPermission(session, ['hrm_reports:read']),
      canManageContracts: hasAnyPermission(session, ['hrm:write', 'hrm_contract:write']),
      canArchiveStaff: hasAnyPermission(session, ['hrm:write', 'hrm_staff:update']),
      canExportCsv: hasAnyPermission(session, ['hrm_reports:export_csv']),
      canPrint: hasAnyPermission(session, ['hrm_reports:print'])
    }
  }

  const shouldLoadContractOptions =
    permissions.staff.canAssignContract || permissions.contracts.read || permissions.reports.read

  const [staffListResult, staffStatsResult, contractsResult, contractOptionsResult] = await Promise.all([
    permissions.staff.read
      ? getStaffList({ locale: lang })
      : Promise.resolve({ success: true, data: EMPTY_STAFF_RESULT }),
    permissions.staff.read
      ? getStaffStats({ locale: lang })
      : Promise.resolve({ success: true, data: EMPTY_STAFF_STATS }),
    permissions.contracts.read
      ? getStaffContracts({ locale: lang })
      : Promise.resolve({ success: true, data: EMPTY_CONTRACT_RESULT }),
    shouldLoadContractOptions
      ? getContractFormOptions({ locale: lang })
      : Promise.resolve({ success: true, data: EMPTY_CONTRACT_OPTIONS })
  ])

  const contractOptions = contractOptionsResult.success ? contractOptionsResult.data : EMPTY_CONTRACT_OPTIONS

  const canOverridePayrollLock = hasAttendancePayrollOverrideRole(session)

  const workspaceSetup = { ...setup, company_logo: setup.company_logo || branding.lightLogoUrl || null }

  return (
    <HrmWorkspace
      locale={lang}
      labels={dictionary.navigation}
      dictionaries={{
        staff: dictionary.hrmStaff,
        teams: getTeamsDictionary(lang),
        contracts: dictionary.hrmContracts,
        contractsMain: dictionary.contractsMain,
        leaves: dictionary.hrmLeaves,
        timesheets: dictionary.hrmTimesheets,
        reports: dictionary.hrmReports
      }}
      setup={workspaceSetup}
      permissions={permissions}
      initialData={{
        staff: {
          initialResult: staffListResult.success ? staffListResult.data : EMPTY_STAFF_RESULT,
          initialStats: staffStatsResult.success ? staffStatsResult.data : EMPTY_STAFF_STATS,
          initialError: [staffListResult, staffStatsResult].find(result => !result.success)?.error || null,
          contractFormOptions: contractOptions
        },
        contracts: {
          initialResult: contractsResult.success ? contractsResult.data : EMPTY_CONTRACT_RESULT,
          initialError: contractsResult.success ? null : contractsResult.error,
          formOptions: contractOptions
        },
        reports: { contractFormOptions: contractOptions, generatedAt: new Date().toISOString() }
      }}
      timesheetOptions={{
        initialDate: getKabulToday(),
        canBulkUpdate: canOverridePayrollLock || hasAnyPermission(session, ['hrm_timesheet:bulk_update']),
        canDelete: hasAnyPermission(session, ['hrm_timesheet:delete']),
        canExportCsv: hasAnyPermission(session, ['hrm_timesheet:export_csv']),
        canPrint: hasAnyPermission(session, ['hrm_timesheet:print']),
        canOverridePayrollLock,
        defaultWorkHours: { start: setup.default_work_start, end: setup.default_work_end },
        printSetup: workspaceSetup
      }}
    />
  )
}

export default HrmPage
