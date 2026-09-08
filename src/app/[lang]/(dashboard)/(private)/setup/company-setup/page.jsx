import { getServerSession } from 'next-auth'

import SetupView from '@/views/setup/SetupView'

import { getSystemSettings } from '@/app/actions/settingActions'
import { DEFAULT_BRANDING } from '@/configs/branding'
import { authOptions } from '@/libs/auth'
import { getDictionary } from '@/utils/getDictionary'
import { hasAllPermissions } from '@/utils/rbac'

const CompanySetupPage = async props => {
  const params = await props.params

  const [dictionary, settingsResult, session] = await Promise.all([
    getDictionary(params.lang),
    getSystemSettings(),
    getServerSession(authOptions)
  ])

  const initialSettings = settingsResult.success ? settingsResult.data : DEFAULT_BRANDING

  return <SetupView dictionary={dictionary.setupBranding} initialSettings={initialSettings} locale={params.lang} canUpdate={hasAllPermissions(session, ['setup_company:update', 'setup_branding:update'])} />
}

export default CompanySetupPage
