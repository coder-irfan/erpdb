import { redirect } from 'next/navigation'

const FinanceReportsPage = async props => {
  const { lang } = await props.params

  redirect(`/${lang}/finance?tab=reports`)
}

export default FinanceReportsPage
