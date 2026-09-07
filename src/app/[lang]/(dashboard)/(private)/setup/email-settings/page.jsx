import SmtpSettingsTab from '@/views/setup/SmtpSettingsTab'

import { getDictionary } from '@/utils/getDictionary'

const EmailSettingsPage = async props => {
  const params = await props.params
  const dictionary = await getDictionary(params.lang)

  return <SmtpSettingsTab dictionary={dictionary.emailSettings} locale={params.lang} />
}

export default EmailSettingsPage
