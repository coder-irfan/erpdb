import { redirect } from 'next/navigation'

const CrmVisitorsPage = async props => {
  const { lang } = await props.params

  redirect(`/${lang}/crm?tab=visitors`)
}

export default CrmVisitorsPage
