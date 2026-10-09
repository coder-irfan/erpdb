import { redirect } from 'next/navigation'

const OtherContractsPage = async props => {
  const { lang } = await props.params

  redirect(`/${lang}/contracts?tab=others`)
}

export default OtherContractsPage
