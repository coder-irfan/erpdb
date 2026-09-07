import SetupView from '@/views/setup/SetupView'

import { getSystemSettings } from '@/app/actions/settingActions'
import { DEFAULT_BRANDING } from '@/configs/branding'
import { getDictionary } from '@/utils/getDictionary'

const CompanySetupPage = async props => {
  const params = await props.params
  const [dictionary, settingsResult] = await Promise.all([getDictionary(params.lang), getSystemSettings()])
  const initialSettings = settingsResult.success ? settingsResult.data : DEFAULT_BRANDING

  return <SetupView dictionary={dictionary.setupBranding} initialSettings={initialSettings} locale={params.lang} />
}

export default CompanySetupPage
