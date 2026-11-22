import { redirect } from 'next/navigation'

const StaffPage = async props => {
  const { lang } = await props.params

  redirect(`/${lang}/hrm?tab=staff`)
}

export default StaffPage
