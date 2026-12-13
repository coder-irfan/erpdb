import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

import { PrismaClient } from '@prisma/client'

const outputFile = resolve(process.env.HOSTINGER_SQL_OUTPUT || 'artifacts/hostinger-initial.sql')
const allowedSeedTables = new Set(['_userroles', 'option', 'permission', 'role', 'rolepermission', 'user'])
const isWindows = process.platform === 'win32'

const fail = message => {
  throw new Error(`Hostinger database preparation failed: ${message}`)
}

const run = (command, args, options = {}) => {
  const result = spawnSync(command, args, { stdio: 'inherit', shell: isWindows, ...options })

  if (result.error) fail(`${command} could not be started: ${result.error.message}`)
  if (result.status !== 0) fail(`${command} exited with status ${result.status}.`)
}

const runPrisma = args => {
  run(isWindows ? 'pnpm.cmd' : 'pnpm', ['exec', 'prisma', ...args])
}

const parseMySqlUrl = value => {
  const match = value.match(/^mysql:\/\/(.+)$/i)

  if (!match) fail('DATABASE_URL must use the mysql:// URL format.')

  const withoutQuery = match[1].split('?')[0]
  const slashIndex = withoutQuery.lastIndexOf('/')
  const atIndex = withoutQuery.lastIndexOf('@', slashIndex)

  if (slashIndex <= 0 || atIndex <= 0) fail('DATABASE_URL must include credentials, host, and database name.')

  const credentials = withoutQuery.slice(0, atIndex)
  const hostAndPort = withoutQuery.slice(atIndex + 1, slashIndex)
  const database = withoutQuery.slice(slashIndex + 1)
  const credentialSeparator = credentials.indexOf(':')

  if (!credentials || !database) fail('DATABASE_URL must include a username and database name.')

  const username = decodeURIComponent(credentialSeparator >= 0 ? credentials.slice(0, credentialSeparator) : credentials)
  const password = credentialSeparator >= 0 ? decodeURIComponent(credentials.slice(credentialSeparator + 1)) : ''
  const hostPortMatch = hostAndPort.match(/^\[?([^\]:]+)\]?(?::(\d+))?$/)

  if (!hostPortMatch) fail('DATABASE_URL has an unsupported host or port format.')

  return {
    username,
    password,
    host: hostPortMatch[1],
    port: hostPortMatch[2] || '3306',
    database: decodeURIComponent(database)
  }
}

const requireEnvironment = name => {
  if (!process.env[name]) fail(`${name} is required.`)
}

const requireSystemOwnerEnvironment = name => {
  if (!process.env[`SEED_SYSTEM_OWNER_${name}`] && !process.env[`SEED_SUPER_ADMIN_${name}`]) {
    fail(`SEED_SYSTEM_OWNER_${name} is required.`)
  }
}

const countRows = async (prisma, tableName) => {
  const rows = await prisma.$queryRawUnsafe(`SELECT COUNT(*) AS count FROM \`${tableName}\``)

  return Number(rows[0].count)
}

const main = async () => {
  requireEnvironment('DATABASE_URL')
  requireSystemOwnerEnvironment('EMAIL')
  requireSystemOwnerEnvironment('PASSWORD')

  const mysql = parseMySqlUrl(process.env.DATABASE_URL)
  const prisma = new PrismaClient()

  try {
    const existingTables = await prisma.$queryRawUnsafe(
      "SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = 'BASE TABLE'"
    )

    if (existingTables.length) {
      fail(`the target database is not clean (${existingTables.length} table(s) already exist). Use a newly created empty database.`)
    }
  } finally {
    await prisma.$disconnect()
  }

  runPrisma(['db', 'push', '--schema', 'src/prisma/schema.prisma', '--skip-generate'])
  runPrisma(['db', 'seed', '--schema', 'src/prisma/schema.prisma'])

  const seededPrisma = new PrismaClient()

  try {
    const tables = await seededPrisma.$queryRawUnsafe(
      "SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = 'BASE TABLE' ORDER BY TABLE_NAME"
    )

    const nonSeedRows = []

    for (const { TABLE_NAME: tableName } of tables) {
      if (allowedSeedTables.has(tableName)) continue

      const count = await countRows(seededPrisma, tableName)

      if (count) nonSeedRows.push(`${tableName} (${count})`)
    }

    if (nonSeedRows.length) {
      fail(`unexpected non-system data was created: ${nonSeedRows.join(', ')}.`)
    }

    const systemOwner = await seededPrisma.$queryRawUnsafe(
      'SELECT id FROM `user` WHERE email = ? LIMIT 1',
      process.env.SEED_SYSTEM_OWNER_EMAIL || process.env.SEED_SUPER_ADMIN_EMAIL
    )

    if (!systemOwner.length) fail('the intended System Owner account was not created.')
  } finally {
    await seededPrisma.$disconnect()
  }

  if (!existsSync(dirname(outputFile))) mkdirSync(dirname(outputFile), { recursive: true })

  run(
    'mysqldump',
    [
      `--host=${mysql.host}`,
      `--port=${mysql.port}`,
      `--user=${mysql.username}`,
      '--single-transaction',
      '--skip-comments',
      '--skip-triggers',
      '--no-tablespaces',
      '--set-gtid-purged=OFF',
      '--column-statistics=0',
      '--result-file',
      outputFile,
      mysql.database
    ],
    { env: { ...process.env, MYSQL_PWD: mysql.password } }
  )

  process.stdout.write(`Created Hostinger-ready SQL at ${outputFile}\n`)
}

main().catch(error => {
  process.stderr.write(`${error.stack || error.message}\n`)
  process.exitCode = 1
})
