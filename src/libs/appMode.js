const APP_MODES = Object.freeze({
  AGENCY: 'AGENCY',
  GENERIC: 'GENERIC'
})

const APP_PROFILES = Object.freeze({
  [APP_MODES.AGENCY]: Object.freeze({
    agencyServices: true,
    specializedContracts: true
  }),
  [APP_MODES.GENERIC]: Object.freeze({
    agencyServices: false,
    specializedContracts: false
  })
})

export const getAppMode = () => {
  const configuredMode = process.env.NEXT_PUBLIC_APP_MODE?.trim().toUpperCase()

  return configuredMode === APP_MODES.GENERIC ? APP_MODES.GENERIC : APP_MODES.AGENCY
}

export const isAgencyMode = () => getAppMode() === APP_MODES.AGENCY
export const isGenericMode = () => getAppMode() === APP_MODES.GENERIC
export const getAppProfile = () => APP_PROFILES[getAppMode()]
export const hasAgencyServices = () => getAppProfile().agencyServices

export { APP_MODES, APP_PROFILES }
