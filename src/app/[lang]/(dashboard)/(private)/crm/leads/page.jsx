import { redirect } from 'next/navigation'

const CrmLeadsPage = async props => {
  const { lang } = await props.params

  redirect(`/${lang}/crm?tab=leads`)
}

export default CrmLeadsPage
