import {
  array,
  integer,
  maxLength,
  minValue,
  nullable,
  number,
  object,
  optional,
  picklist,
  pipe,
  safeParse,
  string,
  trim
} from 'valibot'

export const WEBSITE_TECHNOLOGIES = [
  'Next.js',
  'React',
  'Node.js',
  'Express',
  'PHP',
  'Laravel',
  'TailwindCSS',
  'Bootstrap',
  'WordPress',
  'Elementor',
  'MySQL',
  'PostgreSQL',
  'MongoDB',
  'TypeScript',
  'JavaScript',
  'Vue.js',
  'Nuxt',
  'Angular',
  'Svelte',
  'Python',
  'Django',
  'Firebase',
  'AWS',
  'Docker'
]

export const WEBSITE_LANGUAGES = ['English', 'Dari', 'Pashto', 'Arabic', 'Urdu']

export const TECHNOLOGY_ICONS = {
  'Next.js': 'logos:nextjs-icon',
  React: 'logos:react',
  'Node.js': 'logos:nodejs-icon',
  Express: 'simple-icons:express',
  PHP: 'logos:php',
  Laravel: 'logos:laravel',
  TailwindCSS: 'logos:tailwindcss-icon',
  Bootstrap: 'logos:bootstrap',
  WordPress: 'logos:wordpress-icon',
  Elementor: 'logos:elementor',
  MySQL: 'logos:mysql-icon',
  PostgreSQL: 'logos:postgresql',
  MongoDB: 'logos:mongodb-icon',
  TypeScript: 'logos:typescript-icon',
  JavaScript: 'logos:javascript',
  'Vue.js': 'logos:vue',
  Nuxt: 'logos:nuxt-icon',
  Angular: 'logos:angular-icon',
  Svelte: 'logos:svelte-icon',
  Python: 'logos:python',
  Django: 'logos:django-icon',
  Firebase: 'logos:firebase',
  AWS: 'logos:aws',
  Docker: 'logos:docker-icon'
}

const DEFAULT_METADATA = Object.freeze({
  technologies: [],
  pageCount: null,
  languages: [],
  host: '',
  domain: '',
  extendFee: '',
  note: '',
  endDateMode: 'AUTO'
})

const metadataSchema = object({
  technologies: optional(pipe(array(pipe(string(), trim(), maxLength(80))), maxLength(24)), []),
  pageCount: optional(nullable(pipe(number(), integer(), minValue(1))), null),
  languages: optional(pipe(array(pipe(string(), trim(), maxLength(80))), maxLength(12)), []),
  host: optional(pipe(string(), trim(), maxLength(191)), ''),
  domain: optional(pipe(string(), trim(), maxLength(253)), ''),
  extendFee: optional(pipe(string(), trim(), maxLength(32)), ''),
  note: optional(pipe(string(), trim(), maxLength(4000)), ''),
  endDateMode: optional(picklist(['AUTO', 'MANUAL']), 'AUTO')
})

const uniqueStrings = values => [...new Set((values || []).map(value => String(value).trim()).filter(Boolean))]

const coerceMetadata = metadata => {
  if (!metadata) return {}

  if (typeof metadata === 'string') {
    try {
      return JSON.parse(metadata)
    } catch {
      return {}
    }
  }

  return typeof metadata === 'object' && !Array.isArray(metadata) ? metadata : {}
}

export const parseWebsiteContractMetadata = metadata => {
  const source = coerceMetadata(metadata)

  const candidate = {
    technologies: uniqueStrings(source.technologies),
    pageCount:
      source.pageCount === null || source.pageCount === undefined || source.pageCount === ''
        ? null
        : Number(source.pageCount),
    languages: uniqueStrings(source.languages),
    host: String(source.host || '').trim(),
    domain: String(source.domain || '').trim(),
    extendFee: String(source.extendFee ?? '').trim(),
    note: String(source.note || '').trim(),
    endDateMode: source.endDateMode === 'MANUAL' ? 'MANUAL' : 'AUTO'
  }

  const result = safeParse(metadataSchema, candidate)

  return result.success ? result.output : { ...DEFAULT_METADATA }
}

export const serializeWebsiteContractMetadata = data => {
  const source = coerceMetadata(data)

  const candidate = {
    technologies: uniqueStrings(source.technologies),
    pageCount:
      source.pageCount === null || source.pageCount === undefined || source.pageCount === ''
        ? null
        : Number(source.pageCount),
    languages: uniqueStrings(source.languages),
    host: String(source.host || '').trim(),
    domain: String(source.domain || '').trim(),
    extendFee: String(source.extendFee ?? '').trim(),
    note: String(source.note || '').trim(),
    endDateMode: source.endDateMode === 'MANUAL' ? 'MANUAL' : 'AUTO'
  }

  const result = safeParse(metadataSchema, candidate)

  if (!result.success) {
    const error = new Error(result.issues[0]?.message || 'Invalid website contract metadata.')

    error.code = 'INVALID_WEBSITE_CONTRACT_METADATA'
    throw error
  }

  if (result.output.extendFee && !/^\d+(?:\.\d{1,2})?$/.test(result.output.extendFee)) {
    const error = new Error('Extension fee must be a non-negative amount with up to two decimal places.')

    error.code = 'INVALID_WEBSITE_CONTRACT_METADATA'
    throw error
  }

  return result.output
}

export const getTechnologyIcon = technology => TECHNOLOGY_ICONS[technology] || 'tabler:code'

export const getLanguageCode = language =>
  ({ English: 'EN', Dari: 'FA', Pashto: 'PS', Arabic: 'AR', Urdu: 'UR' })[language] ||
  String(language || '')
    .trim()
    .slice(0, 2)
    .toUpperCase()
