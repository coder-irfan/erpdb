import 'server-only'

import { DEFAULT_BRANDING, SYSTEM_SETTING_ID } from '@/configs/branding'
import { prisma } from '@/libs/prisma'

export const getConfiguredBrandingSettings = async () => {
  try {
    return await prisma.systemsetting.findUnique({
      where: { id: SYSTEM_SETTING_ID },
      select: {
        lightLogoUrl: true,
        darkLogoUrl: true,
        faviconUrl: true,
        primaryColorLight: true,
        secondaryColorLight: true,
        primaryColorDark: true,
        secondaryColorDark: true
      }
    })
  } catch {
    return null
  }
}

export const getBrandingSettings = async () => {
  const settings = await getConfiguredBrandingSettings()

  return settings ? { ...DEFAULT_BRANDING, ...settings } : DEFAULT_BRANDING
}
