import { getServerSession } from 'next-auth'

import { authOptions } from '@/libs/auth'
import SmtpSettingsTab from '@/views/setup/SmtpSettingsTab'

import { getDictionary } from '@/utils/getDictionary'
import { hasAnyPermission } from '@/utils/rbac'

const EmailSettingsPage = async props => {
  const params = await props.params
  const [dictionary, session] = await Promise.all([getDictionary(params.lang), getServerSession(authOptions)])

  return (
    <SmtpSettingsTab
      dictionary={dictionary.emailSettings}
      locale={params.lang}
      canUpdate={hasAnyPermission(session, ['setup_email:update'])}
      canTest={hasAnyPermission(session, ['setup_email:test'])}
    />
  )
}

export default EmailSettingsPage
