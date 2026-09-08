// Third-party Imports
import 'server-only'

import { permissionRegistry } from '@/data/permissionRegistry'

const dictionaries = {
  en: () => import('@/data/dictionaries/en.json').then(module => module.default),
  ps: () => import('@/data/dictionaries/ps.json').then(module => module.default),
  fa: () => import('@/data/dictionaries/fa.json').then(module => module.default)
}

const permissionDescriptions = Object.fromEntries(
  permissionRegistry.filter(permission => permission.visible).map(permission => [permission.key, permission.description])
)

export const getDictionary = async locale => {
  const dictionary = await dictionaries[locale]()

  return {
    ...dictionary,
    rolesPermissions: {
      ...dictionary.rolesPermissions,
      permissionLabels: {
        ...permissionDescriptions,
        ...dictionary.rolesPermissions?.permissionLabels
      }
    }
  }
}
