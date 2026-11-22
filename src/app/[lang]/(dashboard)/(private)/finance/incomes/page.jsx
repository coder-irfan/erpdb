import { redirect } from 'next/navigation'

const IncomesPage = async props => {
  const { lang } = await props.params
  redirect(`/${lang}/finance?tab=income`)
}

export default IncomesPage
