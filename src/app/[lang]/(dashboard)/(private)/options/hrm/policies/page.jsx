import { redirect } from 'next/navigation'

const LegacyHrmPoliciesPage = async props => {
  const { lang } = await props.params

  redirect(`/${lang}/options/contract-management/contract-templates`)
}

export default LegacyHrmPoliciesPage
