const APP_MODES = Object.freeze({
  AGENCY: 'AGENCY',
  GENERIC: 'GENERIC'
})

export const getAppMode = () => {
  const configuredMode = process.env.NEXT_PUBLIC_APP_MODE?.trim().toUpperCase()

  return configuredMode === APP_MODES.GENERIC ? APP_MODES.GENERIC : APP_MODES.AGENCY
}

export const isAgencyMode = () => getAppMode() === APP_MODES.AGENCY
export const isGenericMode = () => getAppMode() === APP_MODES.GENERIC

export { APP_MODES }
