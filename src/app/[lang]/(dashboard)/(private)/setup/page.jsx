import { getServerSession } from 'next-auth'

// View Imports
import SetupView from '@/views/setup/SetupView'

// Server Action Imports
import { getSystemSettings } from '@/app/actions/settingActions'

// Config Imports
import { DEFAULT_BRANDING } from '@/configs/branding'
import { authOptions } from '@/libs/auth'

// Util Imports
import { getDictionary } from '@/utils/getDictionary'
import { hasAllPermissions } from '@/utils/rbac'

const SetupPage = async props => {
  const params = await props.params

  const [dictionary, settingsResult, session] = await Promise.all([
    getDictionary(params.lang),
    getSystemSettings(),
    getServerSession(authOptions)
  ])

  const initialSettings = settingsResult.success ? settingsResult.data : DEFAULT_BRANDING

  return <SetupView dictionary={dictionary.setupBranding} initialSettings={initialSettings} locale={params.lang} canUpdate={hasAllPermissions(session, ['setup_company:update', 'setup_branding:update'])} />
}

export default SetupPage
