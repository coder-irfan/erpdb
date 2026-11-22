import { redirect } from 'next/navigation'

const StaffListPage = async props => {
  const { lang } = await props.params

  redirect(`/${lang}/hrm?tab=staff`)
}

export default StaffListPage
