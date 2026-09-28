import { getServerSession } from 'next-auth'

import { authOptions } from '@/libs/auth'
import { getCompanySetupRecord } from '@/libs/companySetup'
import { getDictionary } from '@/utils/getDictionary'
import { hasAnyPermission } from '@/utils/rbac'
import InvoicesView from '@/views/invoices/InvoicesView'

const ContractInvoicesPage = async props => {
  const { lang } = await props.params
  const [dictionary, setup, session] = await Promise.all([getDictionary(lang), getCompanySetupRecord(), getServerSession(authOptions)])

  return (
    <InvoicesView
      locale={lang}
      dictionary={dictionary.contractInvoices}
      setup={setup}
      canCreate={hasAnyPermission(session, ['contracts_invoice:create'])}
      canUpdate={hasAnyPermission(session, ['contracts_invoice:update'])}
      canChangeStatus={hasAnyPermission(session, ['contracts_invoice:change_status'])}
      canRecordPayment={hasAnyPermission(session, ['contracts_invoice:record_payment'])}
      canDelete={hasAnyPermission(session, ['contracts_invoice:delete'])}
      canPrint={hasAnyPermission(session, ['contracts_invoice:print'])}
      canQuickAddClient={hasAnyPermission(session, ['crm_client:create'])}
    />
  )
}

export default ContractInvoicesPage
