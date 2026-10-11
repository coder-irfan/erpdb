import { Children } from 'react'

// A stable marker component lets callers explicitly split one form into cards.
export function FormSectionTitle({ children }) {
  return children
}

const splitIntoSections = (children, labels) => {
  const initialItems = Children.toArray(children)

  const items = initialItems.flatMap(item => {
    const classNames = String(item?.props?.className || '').split(/\s+/)
    const shouldUnwrap = item?.type === 'div' && (initialItems.length === 1 || classNames.includes('contents'))

    return shouldUnwrap ? Children.toArray(item.props.children) : [item]
  })

  const titledSections = []
  let currentSection = null

  items.forEach(item => {
    if (item?.type === FormSectionTitle || item?.type?.name === 'SectionTitle') {
      if (currentSection) titledSections.push(currentSection)
      currentSection = { label: item.props.children, items: [] }

      return
    }

    if (currentSection) currentSection.items.push(item)
  })

  if (currentSection) titledSections.push(currentSection)
  if (titledSections.length) return titledSections

  const sectionCount = Math.min(Math.max(labels.length, 1), 4)
  const size = Math.ceil(items.length / sectionCount)

  return Array.from({ length: sectionCount }, (_, index) => ({
    label: labels[index],
    items: items.slice(index * size, (index + 1) * size)
  })).filter(section => section.items.length)
}

/** Renders every form section in one continuous scroll view. */
const FormSectionCards = ({ children, labels = ['General information'] }) => {
  const sections = splitIntoSections(children, labels)

  return (
    <div className='col-span-12 w-full min-w-0 self-stretch'>
      {sections.map((section, index) => (
        <section key={`${section.label}-${index}`} className='form-section-card col-span-12 mb-5 flex w-full min-w-0 flex-col self-stretch last:mb-0'>
          <h4 className='form-section-heading'>
            {section.label}
          </h4>
          <div className='form-section-grid col-span-12 w-full'>
            {section.items}
          </div>
        </section>
      ))}
    </div>
  )
}

export default FormSectionCards
