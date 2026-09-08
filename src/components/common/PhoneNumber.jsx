import QuickContact from './QuickContact'

const PhoneNumber = ({ value, className = '' }) => {
  if (!value) return null

  return (
    <QuickContact phone={value} className={className}>
      <bdi dir='ltr' className='phone-number inline-block'>
        {value}
      </bdi>
    </QuickContact>
  )
}

export default PhoneNumber
