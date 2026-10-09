import { redirect } from 'next/navigation'

const ContractInvoicesPage = async props => {
  const { lang } = await props.params

  redirect(`/${lang}/contracts?tab=invoices`)
}

export default ContractInvoicesPage
