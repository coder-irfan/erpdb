import { getDictionary } from '@/utils/getDictionary'
import ConfirmEmailChangeView from '@/views/pages/auth/ConfirmEmailChangeView'

const ConfirmEmailChangePage = async props => {
  const { lang } = await props.params
  const searchParams = await props.searchParams
  const dictionary = await getDictionary(lang)
  const token = typeof searchParams?.token === 'string' ? searchParams.token : ''

  return <ConfirmEmailChangeView dictionary={dictionary.profile} locale={lang} token={token} />
}

export default ConfirmEmailChangePage
