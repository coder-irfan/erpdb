import QuickContact from './QuickContact'

const PhoneNumber = ({ value, className = '', withActions = true }) => {
  if (!value) return null

  const phone = (
    <bdi dir='ltr' className='phone-number inline-block'>
      {value}
    </bdi>
  )

  if (!withActions) return phone

  return (
    <QuickContact phone={value} className={className}>
      {phone}
    </QuickContact>
  )
}

export default PhoneNumber
