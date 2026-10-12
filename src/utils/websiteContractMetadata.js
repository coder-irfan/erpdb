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
  'NestJS',
  'Fastify',
  'Bun',
  'Deno',
  'PHP',
  'Laravel',
  'Symfony',
  'CodeIgniter',
  'TailwindCSS',
  'Bootstrap',
  'Material UI',
  'Chakra UI',
  'Shadcn UI',
  'WordPress',
  'Elementor',
  'WooCommerce',
  'Shopify',
  'Webflow',
  'Figma',
  'MySQL',
  'PostgreSQL',
  'MongoDB',
  'Redis',
  'SQLite',
  'Supabase',
  'Prisma',
  'TypeScript',
  'JavaScript',
  'Vue.js',
  'Nuxt',
  'Angular',
  'Svelte',
  'Astro',
  'Remix',
  'React Native',
  'Python',
  'Django',
  'Flask',
  'FastAPI',
  'Ruby on Rails',
  'Java',
  'Spring Boot',
  'C#',
  '.NET',
  'Go',
  'Rust',
  'GraphQL',
  'REST API',
  'Firebase',
  'AWS',
  'Azure',
  'Google Cloud',
  'Vercel',
  'Netlify',
  'Docker',
  'Kubernetes',
  'GitHub Actions',
  'GitLab CI',
  'SvelteKit',
  'SolidJS',
  'Qwik',
  'Preact',
  'Lit',
  'HTMX',
  'Alpine.js',
  'jQuery',
  'Gatsby',
  'Vite',
  'Webpack',
  'Strapi',
  'Payload CMS',
  'Sanity',
  'Drupal',
  'Magento',
  'Directus',
  'Medusa',
  'tRPC',
  'Cloudflare',
  'Cloudflare Workers',
  'RabbitMQ',
  'Elasticsearch',
  'Meilisearch',
  'PlanetScale',
  'MariaDB',
  'CockroachDB',
  'ClickHouse'
]

export const WEBSITE_LANGUAGES = ['English', 'Dari', 'Pashto', 'Arabic', 'Urdu']

export const TECHNOLOGY_ICONS = {
  'Next.js': 'logos:nextjs-icon',
  React: 'logos:react',
  'Node.js': 'logos:nodejs-icon',
  Express: 'simple-icons:express',
  NestJS: 'logos:nestjs',
  Fastify: 'logos:fastify-icon',
  Bun: 'logos:bun',
  Deno: 'logos:deno',
  PHP: 'logos:php',
  Laravel: 'logos:laravel',
  Symfony: 'logos:symfony',
  CodeIgniter: 'logos:codeigniter-icon',
  TailwindCSS: 'logos:tailwindcss-icon',
  Bootstrap: 'logos:bootstrap',
  'Material UI': 'logos:material-ui',
  'Chakra UI': 'simple-icons:chakraui',
  'Shadcn UI': 'simple-icons:shadcnui',
  WordPress: 'logos:wordpress-icon',
  Elementor: 'logos:elementor',
  WooCommerce: 'logos:woocommerce-icon',
  Shopify: 'logos:shopify',
  Webflow: 'logos:webflow',
  Figma: 'logos:figma',
  MySQL: 'logos:mysql-icon',
  PostgreSQL: 'logos:postgresql',
  MongoDB: 'logos:mongodb-icon',
  Redis: 'logos:redis',
  SQLite: 'logos:sqlite',
  Supabase: 'logos:supabase-icon',
  Prisma: 'logos:prisma',
  TypeScript: 'logos:typescript-icon',
  JavaScript: 'logos:javascript',
  'Vue.js': 'logos:vue',
  Nuxt: 'logos:nuxt-icon',
  Angular: 'logos:angular-icon',
  Svelte: 'logos:svelte-icon',
  Astro: 'logos:astro-icon',
  Remix: 'logos:remix-icon',
  'React Native': 'logos:react',
  Python: 'logos:python',
  Django: 'logos:django-icon',
  Flask: 'logos:flask',
  FastAPI: 'logos:fastapi-icon',
  'Ruby on Rails': 'logos:rails',
  Java: 'logos:java',
  'Spring Boot': 'logos:spring-icon',
  'C#': 'logos:c-sharp',
  '.NET': 'logos:dotnet',
  Go: 'logos:go',
  Rust: 'logos:rust',
  GraphQL: 'logos:graphql',
  'REST API': 'tabler:api',
  Firebase: 'logos:firebase',
  AWS: 'logos:aws',
  Azure: 'logos:microsoft-azure',
  'Google Cloud': 'logos:google-cloud',
  Vercel: 'logos:vercel-icon',
  Netlify: 'logos:netlify',
  Docker: 'logos:docker-icon',
  Kubernetes: 'logos:kubernetes',
  'GitHub Actions': 'logos:github-actions',
  'GitLab CI': 'logos:gitlab',
  SvelteKit: 'logos:svelte-icon',
  SolidJS: 'logos:solidjs-icon',
  Qwik: 'logos:qwik-icon',
  Preact: 'logos:preact',
  Lit: 'simple-icons:lit',
  HTMX: 'simple-icons:htmx',
  'Alpine.js': 'simple-icons:alpinedotjs',
  jQuery: 'logos:jquery',
  Gatsby: 'logos:gatsby',
  Vite: 'logos:vitejs',
  Webpack: 'logos:webpack',
  Strapi: 'logos:strapi-icon',
  'Payload CMS': 'simple-icons:payloadcms',
  Sanity: 'logos:sanity',
  Drupal: 'logos:drupal',
  Magento: 'logos:magento',
  Directus: 'logos:directus',
  Medusa: 'simple-icons:medusa',
  tRPC: 'simple-icons:trpc',
  Cloudflare: 'logos:cloudflare-icon',
  'Cloudflare Workers': 'logos:cloudflare-workers-icon',
  RabbitMQ: 'logos:rabbitmq-icon',
  Elasticsearch: 'logos:elasticsearch',
  Meilisearch: 'logos:meilisearch',
  PlanetScale: 'logos:planetscale-icon',
  MariaDB: 'logos:mariadb-icon',
  CockroachDB: 'logos:cockroachdb-icon',
  ClickHouse: 'simple-icons:clickhouse'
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
  technologies: optional(pipe(array(pipe(string(), trim(), maxLength(80))), maxLength(64)), []),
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
