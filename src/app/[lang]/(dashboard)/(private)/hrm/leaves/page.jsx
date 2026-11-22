import { redirect } from 'next/navigation'

const LeavesPage = async props => {
  const { lang } = await props.params
  redirect(`/${lang}/hrm?tab=leaves`)
}

export default LeavesPage
