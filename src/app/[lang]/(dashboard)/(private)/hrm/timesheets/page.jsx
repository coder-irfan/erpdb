import { getServerSession } from 'next-auth'

import { authOptions } from '@/libs/auth'
import { getCompanySetupRecord } from '@/libs/companySetup'
import { getKabulToday } from '@/libs/hrmTimesheets'
import { getBrandingSettings } from '@/libs/systemSettings'
import { getDictionary } from '@/utils/getDictionary'
import { hasAnyPermission, hasAttendancePayrollOverrideRole } from '@/utils/rbac'
import TimesheetsView from '@/views/hrm/timesheets/TimesheetsView'

const TimesheetsPage = async props => {
  const { lang } = await props.params

  const [dictionary, session, setup, branding] = await Promise.all([
    getDictionary(lang),
    getServerSession(authOptions),
    getCompanySetupRecord(),
    getBrandingSettings()
  ])

  const canOverridePayrollLock = hasAttendancePayrollOverrideRole(session)

  return (
    <TimesheetsView
      initialDate={getKabulToday()}
      canBulkUpdate={canOverridePayrollLock || hasAnyPermission(session, ['hrm_timesheet:bulk_update'])}
      canDelete={hasAnyPermission(session, ['hrm_timesheet:delete'])}
      canExportCsv={hasAnyPermission(session, ['hrm_timesheet:export_csv'])}
      canPrint={hasAnyPermission(session, ['hrm_timesheet:print'])}
      canOverridePayrollLock={canOverridePayrollLock}
      defaultWorkHours={{ start: setup.default_work_start, end: setup.default_work_end }}
      printSetup={{ ...setup, company_logo: setup.company_logo || branding.lightLogoUrl || null }}
      locale={lang}
      dictionary={dictionary.hrmTimesheets}
    />
  )
}

export default TimesheetsPage
