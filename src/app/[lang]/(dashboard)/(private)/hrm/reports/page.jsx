import { redirect } from 'next/navigation'

const HrmReportsPage = async props => {
  const { lang } = await props.params

  redirect(`/${lang}/hrm?tab=reports`)
}

export default HrmReportsPage
