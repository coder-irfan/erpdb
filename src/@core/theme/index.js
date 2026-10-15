// Theme Options Imports
import overrides from './overrides'
import colorSchemes from './colorSchemes'
import spacing from './spacing'
import shadows from './shadows'
import customShadows from './customShadows'
import typography from './typography'

const theme = (settings, mode, direction) => {
  return {
    direction,
    components: overrides(settings.skin),
    colorSchemes: colorSchemes(
      settings.skin,
      settings.primaryColorLight,
      settings.secondaryColorLight,
      settings.primaryColorDark,
      settings.secondaryColorDark
    ),
    ...spacing,
    shape: {
      borderRadius: 6,
      customBorderRadius: {
        xs: 2,
        sm: 4,
        md: 6,
        lg: 8,
        xl: 10
      }
    },
    shadows: shadows(mode),

    // Use the locale-aware stack from globals.css. This keeps the interface's
    // primary locale font while letting stored Dari/Pashto text fall back to
    // an Arabic-script font in English views.
    typography: typography('var(--font-primary)'),
    customShadows: customShadows(mode),
    mainColorChannels: {
      light: '47 43 61',
      dark: '225 222 245',
      lightShadow: '47 43 61',
      darkShadow: '19 17 32'
    }
  }
}

export default theme
