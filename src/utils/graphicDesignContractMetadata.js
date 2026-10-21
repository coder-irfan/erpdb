import {
  array,
  integer,
  maxLength,
  minLength,
  minValue,
  number,
  object,
  optional,
  picklist,
  pipe,
  safeParse,
  string,
  trim
} from 'valibot'

export const DESIGN_TOOLS = [
  'Figma',
  'Adobe Illustrator',
  'Adobe Photoshop',
  'Adobe InDesign',
  'Adobe After Effects',
  'Canva',
  'Blender',
  'Sketch',
  'CorelDRAW',
  'Affinity Designer',
  'Adobe XD',
  'Adobe Lightroom',
  'Adobe Premiere Pro',
  'DaVinci Resolve',
  'Cinema 4D',
  'Procreate',
  'Krita',
  'GIMP',
  'Inkscape',
  'Framer',
  'Penpot'
]

export const DESIGN_TOOL_ICONS = {
  Figma: 'logos:figma',
  'Adobe Illustrator': 'logos:adobe-illustrator',
  'Adobe Photoshop': 'logos:adobe-photoshop',
  'Adobe InDesign': 'simple-icons:adobeindesign',
  'Adobe After Effects': 'logos:adobe-after-effects',
  Canva: 'simple-icons:canva',
  Blender: 'logos:blender',
  Sketch: 'logos:sketch',
  CorelDRAW: 'simple-icons:coreldraw',
  'Affinity Designer': 'simple-icons:affinitydesigner',
  'Adobe XD': 'simple-icons:adobexd',
  'Adobe Lightroom': 'simple-icons:adobelightroom',
  'Adobe Premiere Pro': 'simple-icons:adobepremierepro',
  'DaVinci Resolve': 'simple-icons:davinciresolve',
  'Cinema 4D': 'simple-icons:cinema4d',
  Procreate: 'tabler:brush',
  Krita: 'simple-icons:krita',
  GIMP: 'simple-icons:gimp',
  Inkscape: 'simple-icons:inkscape',
  Framer: 'logos:framer',
  Penpot: 'simple-icons:penpot'
}

// `simple-icons` glyphs intentionally use `currentColor`, so provide the
// corresponding product color when they are rendered alongside full-color logos.
export const DESIGN_TOOL_COLORS = {
  'Adobe InDesign': '#FF3366',
  Canva: '#00C4CC',
  CorelDRAW: '#73C72C',
  'Affinity Designer': '#1B72BE',
  'Adobe XD': '#FF61F6',
  'Adobe Lightroom': '#31A8FF',
  'Adobe Premiere Pro': '#9999FF',
  'DaVinci Resolve': '#F15A24',
  'Cinema 4D': '#011A6A',
  Procreate: '#6A5ACD',
  Krita: '#3BABD2',
  GIMP: '#5C5543',
  Inkscape: '#3E3E3E',
  Penpot: '#7E57C2'
}

const DEFAULT_METADATA = Object.freeze({
  designItems: [],
  designTools: [],
  extendFee: '',
  note: '',
  endDateMode: 'AUTO'
})

const metadataSchema = object({
  designItems: optional(
    pipe(
      array(
        object({
          deliverableId: pipe(string(), trim(), minLength(1, 'Select a design deliverable.'), maxLength(191)),
          quantity: pipe(number(), integer(), minValue(1, 'Quantity must be at least one.')),
          unitPrice: pipe(number(), minValue(0, 'Unit price cannot be negative.'))
        })
      ),
      maxLength(100)
    ),
    []
  ),
  designTools: optional(pipe(array(pipe(string(), trim(), maxLength(80))), maxLength(32)), []),
  extendFee: optional(pipe(string(), trim(), maxLength(32)), ''),
  note: optional(pipe(string(), trim(), maxLength(4000)), ''),
  endDateMode: optional(picklist(['AUTO', 'MANUAL']), 'AUTO')
})

const sourceObject = value => {
  if (!value) return {}

  if (typeof value === 'string') {
    try {
      return JSON.parse(value)
    } catch {
      return {}
    }
  }

  return typeof value === 'object' && !Array.isArray(value) ? value : {}
}

const numeric = (value, fallback = 0) => {
  const result = Number(value)

  return Number.isFinite(result) ? result : fallback
}

const candidateFrom = value => {
  const source = sourceObject(value)

  return {
    designItems: (Array.isArray(source.designItems) ? source.designItems : []).map(item => ({
      deliverableId: String(item?.deliverableId || '').trim(),
      quantity: numeric(item?.quantity, 1),
      unitPrice: numeric(item?.unitPrice)
    })),
    designTools: [...new Set((Array.isArray(source.designTools) ? source.designTools : []).map(String).map(item => item.trim()).filter(Boolean))],
    extendFee: String(source.extendFee ?? '').trim(),
    note: String(source.note || '').trim(),
    endDateMode: source.endDateMode === 'MANUAL' ? 'MANUAL' : 'AUTO'
  }
}

export const parseGraphicDesignContractMetadata = metadata => {
  const result = safeParse(metadataSchema, candidateFrom(metadata))

  return result.success ? result.output : { ...DEFAULT_METADATA }
}

export const serializeGraphicDesignContractMetadata = data => {
  const result = safeParse(metadataSchema, candidateFrom(data))

  if (!result.success) {
    const error = new Error(result.issues[0]?.message || 'Invalid graphic design contract metadata.')

    error.code = 'INVALID_GRAPHIC_DESIGN_CONTRACT_METADATA'
    throw error
  }

  if (result.output.designItems.length === 0) throw new Error('Add at least one design deliverable.')

  if (result.output.extendFee && !/^\d+(?:\.\d{1,2})?$/.test(result.output.extendFee)) {
    throw new Error('Extension fee must be a non-negative amount with up to two decimal places.')
  }

  return result.output
}

export const getGraphicDesignItemsTotal = metadata =>
  parseGraphicDesignContractMetadata(metadata).designItems.reduce(
    (total, item) => total + item.quantity * item.unitPrice,
    0
  )
