import { redirect } from 'next/navigation'

const StaffContractsPage = async props => {
  const { lang } = await props.params

  redirect(`/${lang}/hrm?tab=contracts`)
}

export default StaffContractsPage
