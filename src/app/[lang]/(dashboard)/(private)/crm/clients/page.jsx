import { redirect } from 'next/navigation'

const CrmClientsPage = async props => {
  const { lang } = await props.params

  redirect(`/${lang}/crm?tab=clients`)
}

export default CrmClientsPage
