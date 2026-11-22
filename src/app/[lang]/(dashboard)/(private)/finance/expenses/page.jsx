import { redirect } from 'next/navigation'

const ExpensesPage = async props => {
  const { lang } = await props.params
  redirect(`/${lang}/finance?tab=expenses`)
}

export default ExpensesPage
