import { redirect } from 'next/navigation'

const TimesheetsPage = async props => {
  const { lang } = await props.params

  redirect(`/${lang}/hrm?tab=timesheets`)
}

export default TimesheetsPage
