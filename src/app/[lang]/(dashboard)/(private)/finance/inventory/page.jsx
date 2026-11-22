import { redirect } from 'next/navigation'

const InventoryPage = async props => {
  const { lang } = await props.params
  redirect(`/${lang}/finance?tab=inventory`)
}

export default InventoryPage
