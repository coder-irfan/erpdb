import { redirect } from 'next/navigation'

const SalaryPage = async props => {
  const { lang } = await props.params
  redirect(`/${lang}/finance?tab=salary`)
}

export default SalaryPage
