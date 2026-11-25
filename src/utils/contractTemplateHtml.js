import sanitizeHtml from 'sanitize-html'

// This is deliberately shared by template authoring and contract compilation.
// A template is only useful when every style that the editor can create survives
// the snapshot that is used for the signed/printed contract.
export const CONTRACT_TEMPLATE_TAGS = [
  'p',
  'br',
  'strong',
  'em',
  's',
  'u',
  'ul',
  'ol',
  'li',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'blockquote',
  'hr',
  'pre',
  'code',
  'span',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td'
]

const cssLength = /^[0-9.]+(?:px|rem|em|pt|%)$/
const cssLineHeight = /^[0-9.]+(?:px|rem|em|pt|%)?$/
const cssColor = [/^#[0-9a-f]{3,8}$/i, /^rgb\(/i]

export const CONTRACT_TEMPLATE_SANITIZE_OPTIONS = {
  allowedTags: CONTRACT_TEMPLATE_TAGS,
  allowedAttributes: {
    '*': ['style'],
    blockquote: ['data-contract-note'],
    table: ['class'],
    th: ['colspan', 'rowspan', 'colwidth'],
    td: ['colspan', 'rowspan', 'colwidth']
  },
  allowedStyles: {
    '*': {
      'text-align': [/^(?:left|right|center|justify)$/],
      color: cssColor,
      'background-color': cssColor,
      'font-family': [/^[a-z0-9 ,"'-]+$/i],
      'font-size': [cssLength],
      'font-weight': [/^(?:[1-9]00|normal|bold)$/],
      'line-height': [cssLineHeight],
      'margin-left': [cssLength],
      'margin-right': [cssLength],
      'margin-inline-start': [cssLength],
      'margin-inline-end': [cssLength],
      'padding-top': [cssLength],
      'padding-bottom': [cssLength]
    }
  }
}

export const sanitizeContractTemplateHtml = value =>
  sanitizeHtml(String(value || ''), CONTRACT_TEMPLATE_SANITIZE_OPTIONS).trim()
