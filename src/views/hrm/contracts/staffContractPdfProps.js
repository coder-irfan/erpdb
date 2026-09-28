const DATE_LOCALES = { en: 'en-US', fa: 'fa-AF', ps: 'ps-AF' }
const EMPTY_VALUE = '—'
const DEFAULT_LETTERHEAD_PATH = '/images/letterhead.png'

const formatDate = (value, locale) => {
  if (!value) return EMPTY_VALUE

  const date = new Date(value)

  return Number.isNaN(date.getTime())
    ? EMPTY_VALUE
    : new Intl.DateTimeFormat(DATE_LOCALES[locale] || DATE_LOCALES.en, { dateStyle: 'long' }).format(date)
}

const textValue = value => (value === null || value === undefined || value === '' ? EMPTY_VALUE : String(value))

const decodeHtml = value =>
  value
    .replaceAll('&nbsp;', ' ')
    .replaceAll('&amp;', '&')
    .replaceAll('&quot;', '"')
    .replaceAll('&#039;', "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')

const resolveLogoUrl = logoUrl => {
  if (!logoUrl || typeof logoUrl !== 'string') return null
  if (/^(?:https?:|data:|blob:)/i.test(logoUrl)) return logoUrl
  if (!logoUrl.startsWith('/')) return logoUrl

  const browserOrigin = typeof window !== 'undefined' ? window.location.origin : ''
  const publicBaseUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.NEXTAUTH_URL || ''
  const baseUrl = browserOrigin || publicBaseUrl

  return baseUrl ? `${baseUrl.replace(/\/$/, '')}${logoUrl}` : logoUrl
}

const normalizePageSize = pageSize => {
  const normalized = String(pageSize || 'A4').toUpperCase()

  return ['A4', 'A5', 'LETTER'].includes(normalized) ? normalized : 'A4'
}

const resolveLetterheadUrl = setup => {
  const configuredLetterhead = [
    setup.letterheadUrl,
    setup.letterhead_url,
    setup.company_letterhead_url,
    setup.document_letterhead_url
  ].find(value => typeof value === 'string' && value.trim())

  return resolveLogoUrl(configuredLetterhead || DEFAULT_LETTERHEAD_PATH)
}

const htmlToTextLines = html => {
  if (!html) return []

  const text = decodeHtml(
    String(html)
      .replace(/<\s*br\s*\/?>/gi, '\n')
      .replace(/<\s*li[^>]*>/gi, '• ')
      .replace(/<\/(?:p|div|li|h[1-6]|blockquote|tr|table|ul|ol)\s*>/gi, '\n')
      .replace(/<[^>]*>/g, ' ')
  )

  return text
    .split('\n')
    .map(line => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
}

const uniqueTerms = terms => [...new Set(terms.filter(Boolean))]

const splitContractContent = contentHtml => {
  const [termsHtml, clausesHtml] = String(contentHtml || '').split(
    /<hr\s*\/?>\s*<h2[^>]*>\s*Selected\s+Legal\s+Clauses\s*<\/h2>/i
  )

  return {
    terms: htmlToTextLines(termsHtml),
    clauses: htmlToTextLines(clausesHtml)
  }
}

const formatGuarantor = staff => {
  const name = staff?.guarantor_name?.trim()
  const phone = staff?.guarantor_phone?.trim()

  if (name && phone) return `${name} (${phone})`
  if (name) return name
  if (phone) return `(${phone})`

  return EMPTY_VALUE
}

const formatSalary = (staff, locale) => {
  const currency = (staff?.salary_currency || 'AFN').toUpperCase()
  const amount = Number(staff?.salary)
  const value = Number.isFinite(amount) ? amount : 0

  const formatted = new Intl.NumberFormat(DATE_LOCALES[locale] || DATE_LOCALES.en, {
    minimumFractionDigits: currency === 'USD' ? 2 : 0,
    maximumFractionDigits: currency === 'USD' ? 2 : 0
  }).format(value)

  return currency === 'USD' ? `$${formatted} USD` : `${formatted} ${currency}`
}

const buildLegalClauses = contract => {
  const operationalClauses = [
    `Probation: The first ${contract.probation_days || 90} days constitute the probation period, subject to applicable employment law and documented performance review.`,
    `Termination and resignation notice: Either party must provide at least ${contract.notice_period_days || 30} days written notice, except where immediate termination is permitted by law.`,
    'Final settlement: On termination, earned salary, approved benefits, recoverable advances, and any lawful severance must be reconciled before final clearance.'
  ]

  return uniqueTerms([...splitContractContent(contract.content_html).clauses, ...operationalClauses])
}

export const buildStaffContractPdfProps = ({ contract, setup = {}, locale = 'en' }) => {
  const staff = contract.staff || {}
  const representativeName = setup.signatory_name || setup.company_name
  const representativeTitle = setup.signatory_title || EMPTY_VALUE
  const contractContent = splitContractContent(contract.content_html)

  return {
    documentTitle: 'STAFF EMPLOYMENT CONTRACT',
    contractCode: contract.contract_number,
    issueDate: formatDate(contract.created_at, locale),
    description: htmlToTextLines(contract.template?.description).join('\n'),
    locale,
    letterheadUrl: resolveLetterheadUrl(setup),
    pageSize: normalizePageSize(setup.document_page_size || setup.page_size || setup.pageSize),
    companyInfo: {
      // getCompanySetupRecord supplies company_logo; branding remains a resilient fallback for legacy setup records.
      logoUrl: resolveLogoUrl(setup.company_logo || setup.lightLogoUrl || setup.logoUrl || null),
      name: setup.company_name,
      address: setup.company_address,
      phone: setup.company_phone,
      email: setup.company_email,
      website: setup.company_website,
      primaryColor: setup.primaryColorLight,
      secondaryColor: setup.secondaryColorLight
    },
    partyA: {
      title: 'Employer',
      name: textValue(setup.company_name),
      details: [
        { label: 'Representative Name', value: textValue(representativeName) },
        { label: 'Representative Title', value: textValue(representativeTitle) }
      ]
    },
    partyB: {
      title: 'Employee Details',
      name: textValue(staff.full_name),
      details: [
        { label: "Father's Name", value: textValue(staff.father_name) },
        { label: 'Tazkira Number', value: textValue(staff.tazkira_no) },
        { label: 'Position / Role', value: textValue(staff.position) },
        { label: 'Phone', value: textValue(staff.phone) },
        { label: 'Email', value: textValue(staff.email) },
        { label: 'Address', value: textValue(staff.address) },
        { label: 'Guarantor', value: formatGuarantor(staff) }
      ]
    },
    metadataGrid: [
      { label: 'Contract Type', value: textValue(contract.contract_type?.label) },
      { label: 'Job Position', value: textValue(staff.position) },
      { label: 'Start Date', value: formatDate(contract.start_date, locale) },
      { label: 'End Date', value: formatDate(contract.end_date, locale) },
      { label: 'Agreed Salary', value: formatSalary(staff, locale) }
    ],
    terms: contractContent.terms,
    clauses: buildLegalClauses(contract),
    signatures: {
      partyALabel: `${textValue(representativeName)} — ${textValue(representativeTitle)}`,
      partyBLabel: textValue(staff.full_name),
      showSealBox: true
    }
  }
}
