import { redirect } from 'next/navigation'

const LoansPage = async props => {
  const { lang } = await props.params
  redirect(`/${lang}/finance?tab=loans`)
}

export default LoansPage
