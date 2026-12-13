import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'

import { permissionRegistry } from '../src/data/permissionRegistry.js'

const projectRoot = process.cwd()
const sourceRoot = path.join(projectRoot, 'src')
const registryPath = path.join(sourceRoot, 'data', 'permissionRegistry.js')
const sourceExtensions = new Set(['.js', '.jsx', '.ts', '.tsx'])
const permissionKeyPattern = /^[a-z][a-z0-9_]*(?::[a-z][a-z0-9_]*|(?:\.[a-z][a-z0-9_]*)+)$/
const permissionLiteralPattern = /['"`]([a-z][a-z0-9_]*(?::[a-z][a-z0-9_]*|(?:\.[a-z][a-z0-9_]*)+))['"`]/g

const sourceFiles = []

const collectSourceFiles = directory => {
  fs.readdirSync(directory, { withFileTypes: true }).forEach(entry => {
    const absolutePath = path.join(directory, entry.name)

    if (entry.isDirectory()) {
      collectSourceFiles(absolutePath)
    } else if (sourceExtensions.has(path.extname(entry.name)) && absolutePath !== registryPath) {
      sourceFiles.push(absolutePath)
    }
  })
}

collectSourceFiles(sourceRoot)

const registryKeys = permissionRegistry.map(permission => permission.key)
const registered = new Set(registryKeys)
const registeredPrefixes = new Set(registryKeys.filter(key => key !== '*').map(key => key.split(/[:.]/)[0]))
const duplicateKeys = registryKeys.filter((key, index) => registryKeys.indexOf(key) !== index)

const invalidEntries = permissionRegistry.filter(
  permission =>
    !permission.key ||
    !permission.module ||
    !permission.section ||
    !permission.description ||
    (permission.key !== '*' && !permissionKeyPattern.test(permission.key))
)

const invalidImplications = permissionRegistry.flatMap(permission =>
  permission.impliedBy
    .filter(impliedPermission => !registered.has(impliedPermission))
    .map(impliedPermission => `${permission.key} -> ${impliedPermission}`)
)

const literalLocations = new Map()

sourceFiles.forEach(filePath => {
  const source = fs.readFileSync(filePath, 'utf8')

  for (const match of source.matchAll(permissionLiteralPattern)) {
    const key = match[1]

    if (!registeredPrefixes.has(key.split(/[:.]/)[0])) continue

    const locations = literalLocations.get(key) || []

    locations.push(path.relative(projectRoot, filePath))
    literalLocations.set(key, locations)
  }
})

const unknownLiterals = [...literalLocations.keys()].filter(key => !registered.has(key)).sort()
const wildcard = permissionRegistry.find(permission => permission.key === '*')
const errors = []

if (duplicateKeys.length) errors.push(`Duplicate registry keys: ${[...new Set(duplicateKeys)].join(', ')}`)
if (invalidEntries.length)
  errors.push(`Invalid registry entries: ${invalidEntries.map(entry => entry.key || '(missing key)').join(', ')}`)
if (invalidImplications.length) errors.push(`Unknown implication sources: ${invalidImplications.join(', ')}`)
if (!wildcard || wildcard.visible !== false)
  errors.push('The hidden System Owner/Super Admin wildcard permission is missing or visible')

unknownLiterals.forEach(key => {
  errors.push(`Unregistered permission literal ${key}: ${[...new Set(literalLocations.get(key))].join(', ')}`)
})

if (errors.length) {
  console.error('Permission verification failed:')
  errors.forEach(error => console.error(`- ${error}`))
  process.exitCode = 1
} else {
  const visibleCount = permissionRegistry.filter(permission => permission.visible).length
  const moduleCount = new Set(permissionRegistry.map(permission => permission.module)).size

  console.log(
    `Permission verification passed: ${registryKeys.length} registered keys (${visibleCount} visible), ${moduleCount} modules, ${literalLocations.size} permission literals checked.`
  )
}
