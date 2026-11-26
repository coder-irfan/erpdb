import {
  array,
  boolean,
  integer,
  maxLength,
  minLength,
  minValue,
  number,
  object,
  optional,
  picklist,
  pipe,
  safeParse,
  string,
  trim
} from 'valibot'

const DEFAULT_METADATA = Object.freeze({
  includeHosting: false,
  includeDomain: false,
  hostingItems: [],
  domainItems: [],
  endDateMode: 'AUTO',
  extendFee: '',
  note: ''
})

const money = pipe(number(), minValue(0, 'Unit price cannot be negative.'))
const quantity = pipe(number(), integer(), minValue(1, 'Quantity must be at least one.'))

const metadataSchema = object({
  includeHosting: optional(boolean(), false),
  includeDomain: optional(boolean(), false),
  hostingItems: optional(
    pipe(
      array(
        object({
          planId: pipe(string(), trim(), minLength(1, 'Select a hosting plan.'), maxLength(191)),
          storageGb: pipe(number(), minValue(0, 'Storage cannot be negative.')),
          emailAccounts: pipe(number(), integer(), minValue(0, 'Email accounts cannot be negative.')),
          quantity,
          unitPrice: money
        })
      ),
      maxLength(100)
    ),
    []
  ),
  domainItems: optional(
    pipe(
      array(
        object({
          domainName: pipe(string(), trim(), minLength(1, 'Enter a domain name.'), maxLength(253)),
          tld: pipe(string(), trim(), minLength(1, 'Select a TLD.'), maxLength(32)),
          quantity,
          unitPrice: money
        })
      ),
      maxLength(100)
    ),
    []
  ),
  endDateMode: optional(picklist(['AUTO', 'MANUAL']), 'AUTO'),
  extendFee: optional(pipe(string(), trim(), maxLength(32)), ''),
  note: optional(pipe(string(), trim(), maxLength(4000)), '')
})

const objectValue = value => {
  if (!value) return {}

  if (typeof value === 'string') {
    try {
      return JSON.parse(value)
    } catch {
      return {}
    }
  }

  return typeof value === 'object' && !Array.isArray(value) ? value : {}
}

const finiteNumber = (value, fallback = 0) => {
  const parsed = Number(value)

  return Number.isFinite(parsed) ? parsed : fallback
}

const candidateFrom = value => {
  const source = objectValue(value)
  const includeHosting = Boolean(source.includeHosting)
  const includeDomain = Boolean(source.includeDomain)

  return {
    includeHosting,
    includeDomain,
    hostingItems: includeHosting
      ? (Array.isArray(source.hostingItems) ? source.hostingItems : []).map(item => ({
          planId: String(item?.planId || '').trim(),
          storageGb: finiteNumber(item?.storageGb),
          emailAccounts: finiteNumber(item?.emailAccounts),
          quantity: finiteNumber(item?.quantity, 1),
          unitPrice: finiteNumber(item?.unitPrice)
        }))
      : [],
    domainItems: includeDomain
      ? (Array.isArray(source.domainItems) ? source.domainItems : []).map(item => ({
          domainName: String(item?.domainName || '').trim().replace(/\.+$/, ''),
          tld: String(item?.tld || '').trim(),
          quantity: finiteNumber(item?.quantity, 1),
          unitPrice: finiteNumber(item?.unitPrice)
        }))
      : [],
    endDateMode: source.endDateMode === 'MANUAL' ? 'MANUAL' : 'AUTO',
    extendFee: String(source.extendFee ?? '').trim(),
    note: String(source.note || '').trim()
  }
}

export const parseHostingContractMetadata = metadata => {
  const result = safeParse(metadataSchema, candidateFrom(metadata))

  return result.success ? result.output : { ...DEFAULT_METADATA }
}

export const serializeHostingContractMetadata = data => {
  const result = safeParse(metadataSchema, candidateFrom(data))

  if (!result.success) {
    const error = new Error(result.issues[0]?.message || 'Invalid hosting and domain contract metadata.')

    error.code = 'INVALID_HOSTING_CONTRACT_METADATA'
    throw error
  }

  if (!result.output.includeHosting && !result.output.includeDomain) {
    throw new Error('Include at least one hosting plan or domain registration.')
  }

  if (result.output.includeHosting && result.output.hostingItems.length === 0) {
    throw new Error('Add at least one hosting plan.')
  }

  if (result.output.includeDomain && result.output.domainItems.length === 0) {
    throw new Error('Add at least one domain registration.')
  }

  if (result.output.extendFee && !/^\d+(?:\.\d{1,2})?$/.test(result.output.extendFee)) {
    throw new Error('Extend fee must be a non-negative amount with up to two decimal places.')
  }

  return result.output
}

export const getHostingMetadataTotal = metadata => {
  const parsed = parseHostingContractMetadata(metadata)

  return [...parsed.hostingItems, ...parsed.domainItems].reduce(
    (total, item) => total + item.quantity * item.unitPrice,
    0
  )
}

// Extend Fee is an expected price for the next term, never an additional
// charge on the current term. When a renewal draft is created, retain its
// service scope and distribute that saved price across its existing items.
export const applyExtendFeeToRenewalPricing = metadata => {
  const parsed = parseHostingContractMetadata(metadata)
  const renewalFee = finiteNumber(parsed.extendFee)

  if (renewalFee <= 0) return parsed

  const items = [
    ...parsed.hostingItems.map((item, index) => ({ type: 'hosting', index, item })),
    ...parsed.domainItems.map((item, index) => ({ type: 'domain', index, item }))
  ]

  const currentTotal = items.reduce((total, { item }) => total + item.quantity * item.unitPrice, 0)
  let allocated = 0

  const pricedItems = items.map((entry, index) => {
    const isLastItem = index === items.length - 1
    const currentLineTotal = entry.item.quantity * entry.item.unitPrice

    const lineTotal = isLastItem
      ? renewalFee - allocated
      : currentTotal > 0
        ? renewalFee * (currentLineTotal / currentTotal)
        : index === 0
          ? renewalFee
          : 0


    allocated += lineTotal

    return { ...entry, unitPrice: lineTotal / entry.item.quantity }
  })

  return {
    ...parsed,
    hostingItems: pricedItems
      .filter(item => item.type === 'hosting')
      .map(({ item, unitPrice }) => ({ ...item, unitPrice })),
    domainItems: pricedItems
      .filter(item => item.type === 'domain')
      .map(({ item, unitPrice }) => ({ ...item, unitPrice }))
  }
}
