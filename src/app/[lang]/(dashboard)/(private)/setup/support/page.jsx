import { getServerSession } from 'next-auth'

import { i18n } from '@/configs/i18n'
import { authOptions } from '@/libs/auth'
import { getDictionary } from '@/utils/getDictionary'
import { hasAnyPermission } from '@/utils/rbac'
import SupportFeedbackView from '@/views/support/SupportFeedbackView'

const SupportPage = async props => {
  const { lang } = await props.params
  const [dictionary, session] = await Promise.all([getDictionary(lang), getServerSession(authOptions)])

  return (
    <SupportFeedbackView
      dictionary={dictionary.supportFeedback}
      locale={lang}
      direction={i18n.langDirection[lang] || 'ltr'}
      canCreate={hasAnyPermission(session, ['support.tickets.create'])}
    />
  )
}

export default SupportPage
