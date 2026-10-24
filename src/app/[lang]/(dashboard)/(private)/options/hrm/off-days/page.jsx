import { getServerSession } from 'next-auth'

import { getOffDays } from '@/actions/offDaysActions'
import { authOptions } from '@/libs/auth'
import { getDictionary } from '@/utils/getDictionary'
import { hasAnyPermission } from '@/utils/rbac'
import OffDaysView from '@/views/options/hrm/OffDaysView'

const EMPTY_RESULT = { records: [], totalCount: 0, activeCount: 0, page: 1, totalPages: 1 }

const OffDaysPage = async props => {
  const { lang } = await props.params

  const [dictionary, session, result] = await Promise.all([
    getDictionary(lang),
    getServerSession(authOptions),
    getOffDays({ locale: lang, page: 1, limit: 10 })
  ])

  return (
    <OffDaysView
      initialResult={result.success ? result.data : EMPTY_RESULT}
      initialError={result.success ? null : result.error}
      canManage={hasAnyPermission(session, ['options_hrm_off_days:manage', 'hrm:write'])}
      locale={lang}
      dictionary={dictionary.offDays}
    />
  )
}

export default OffDaysPage
