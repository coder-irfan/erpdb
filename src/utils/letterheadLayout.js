export const LETTERHEAD_SAFE_AREA_DEFAULTS = Object.freeze({
  top: 40,
  right: 10,
  bottom: 20,
  left: 10
})

const MM_TO_POINTS = 72 / 25.4

const marginValue = (value, fallback) => {
  const number = Number(value)

  return Number.isFinite(number) ? Math.min(100, Math.max(0, number)) : fallback
}

export const getLetterheadSafeAreaMm = (setup = {}) => ({
  top: marginValue(setup.letterhead_margin_top_mm, LETTERHEAD_SAFE_AREA_DEFAULTS.top),
  right: marginValue(setup.letterhead_margin_right_mm, LETTERHEAD_SAFE_AREA_DEFAULTS.right),
  bottom: marginValue(setup.letterhead_margin_bottom_mm, LETTERHEAD_SAFE_AREA_DEFAULTS.bottom),
  left: marginValue(setup.letterhead_margin_left_mm, LETTERHEAD_SAFE_AREA_DEFAULTS.left)
})

export const getLetterheadPagePadding = setup => {
  const margins = getLetterheadSafeAreaMm(setup)

  return {
    paddingTop: margins.top * MM_TO_POINTS,
    paddingRight: margins.right * MM_TO_POINTS,
    paddingBottom: margins.bottom * MM_TO_POINTS,
    paddingLeft: margins.left * MM_TO_POINTS
  }
}
