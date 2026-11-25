'use client'

import { StyleSheet, Text, View } from '@react-pdf/renderer'

const RTL_TEXT = /[\u0600-\u06ff]/

const styles = StyleSheet.create({
  block: { marginBottom: 7, fontSize: 9.5, lineHeight: 1.45 },
  heading1: { marginTop: 10, marginBottom: 6, fontSize: 15, fontWeight: 700, lineHeight: 1.2 },
  heading2: { marginTop: 9, marginBottom: 5, fontSize: 13, fontWeight: 700, lineHeight: 1.25 },
  heading3: { marginTop: 8, marginBottom: 4, fontSize: 11, fontWeight: 700, lineHeight: 1.3 },
  heading4: { marginTop: 7, marginBottom: 4, fontSize: 10, fontWeight: 700, lineHeight: 1.35 },
  quote: { borderLeftWidth: 2, borderLeftColor: '#94a3b8', paddingLeft: 8, color: '#334155' },
  note: { marginBottom: 7, paddingTop: 8, paddingRight: 10, paddingBottom: 8, paddingLeft: 10, borderRadius: 7 },
  list: { marginBottom: 6 },
  listItem: { flexDirection: 'row', marginBottom: 3 },
  listMarker: { width: 18, fontSize: 9.5 },
  listText: { flex: 1, fontSize: 9.5, lineHeight: 1.45 },
  table: { marginBottom: 8, borderTopWidth: 0.5, borderLeftWidth: 0.5, borderColor: '#64748b' },
  row: { flexDirection: 'row' },
  cell: { paddingHorizontal: 5, paddingVertical: 4, borderRightWidth: 0.5, borderBottomWidth: 0.5, borderColor: '#64748b' },
  headerCell: { backgroundColor: '#f1f5f9', fontWeight: 700 },
  rule: { marginVertical: 8, borderTopWidth: 0.5, borderTopColor: '#94a3b8' }
})

const cleanText = value => String(value || '').replace(/\u00a0/g, ' ')

const hasRtlText = value => RTL_TEXT.test(String(value || ''))

const PDF_FONT_FAMILY_MAP = {
  'public sans': 'Helvetica',
  iranyekan: 'Vazirmatn',
  vazirmatn: 'Vazirmatn',
  'noto sans arabic': 'Vazirmatn',
  'noto naskh arabic': 'Vazirmatn',
  tahoma: 'Helvetica',
  arial: 'Helvetica',
  georgia: 'Times-Roman',
  'times new roman': 'Times-Roman',
  monospace: 'Courier'
}

const writingStyle = value =>
  hasRtlText(value)
    ? { direction: 'rtl', fontFamily: 'Vazirmatn', textAlign: 'right' }
    : { direction: 'ltr', fontFamily: 'Helvetica', textAlign: 'left' }

const pdfFontFamily = value => {
  const family = String(value || '').split(',')[0].trim().replace(/^['"]|['"]$/g, '').toLowerCase()

  return PDF_FONT_FAMILY_MAP[family]
}

const pointValue = value => {
  const number = Number.parseFloat(value)

  if (!Number.isFinite(number)) return undefined

  return String(value).trim().endsWith('px') ? number * 0.75 : number
}

const safeColor = value => {
  const color = String(value || '').trim()

  return /^(?:#[\da-f]{3,8}|rgba?\([^)]*\)|[a-z]+)$/i.test(color) ? color : undefined
}

const styleFromElement = element => {
  const css = element.style
  const style = {}
  const color = safeColor(css.color)
  const backgroundColor = safeColor(css.backgroundColor)
  const fontSize = pointValue(css.fontSize)
  const lineHeight = Number.parseFloat(css.lineHeight)
  const marginStart = pointValue(css.marginInlineStart || css.marginLeft)
  const marginEnd = pointValue(css.marginInlineEnd || css.marginRight)
  const paddingTop = pointValue(css.paddingTop)
  const paddingBottom = pointValue(css.paddingBottom)
  const fontFamily = pdfFontFamily(css.fontFamily)

  if (color) style.color = color
  if (backgroundColor) style.backgroundColor = backgroundColor
  if (fontFamily) style.fontFamily = fontFamily
  if (fontSize) style.fontSize = Math.min(24, Math.max(6, fontSize))
  if (css.fontWeight) style.fontWeight = Number(css.fontWeight) >= 600 || css.fontWeight === 'bold' ? 700 : 400
  if (css.fontStyle === 'italic') style.fontStyle = 'italic'
  if (css.textDecorationLine?.includes('underline') || css.textDecoration?.includes('underline')) style.textDecoration = 'underline'
  if (['left', 'right', 'center', 'justify'].includes(css.textAlign)) style.textAlign = css.textAlign
  if (Number.isFinite(lineHeight) && lineHeight > 0) style.lineHeight = Math.min(3, Math.max(0.8, lineHeight))
  if (marginStart) style.marginLeft = Math.min(72, Math.max(0, marginStart))
  if (marginEnd) style.marginRight = Math.min(72, Math.max(0, marginEnd))
  if (paddingTop) style.paddingTop = Math.min(36, Math.max(0, paddingTop))
  if (paddingBottom) style.paddingBottom = Math.min(36, Math.max(0, paddingBottom))

  return style
}

const inlineNodes = (nodes, keyPrefix) =>
  [...nodes].map((node, index) => {
    const key = `${keyPrefix}-${index}`

    if (node.nodeType === 3) {
      const value = cleanText(node.nodeValue)

      return value ? <Text key={key}>{value}</Text> : null
    }

    if (node.nodeType !== 1) return null
    if (node.tagName === 'BR') return <Text key={key}>{'\n'}</Text>

    const tag = node.tagName.toLowerCase()
    const style = styleFromElement(node)

    if (tag === 'strong' || tag === 'b') style.fontWeight = 700
    if (tag === 'em' || tag === 'i') style.fontStyle = 'italic'
    if (tag === 'u') style.textDecoration = 'underline'

    return <Text key={key} style={style}>{inlineNodes(node.childNodes, key)}</Text>
  })

const listItems = (element, keyPrefix, ordered) =>
  [...element.children]
    .filter(child => child.tagName?.toLowerCase() === 'li')
    .map((item, index) => {
      const value = cleanText(item.textContent)
      const direction = writingStyle(value)
      const nestedLists = [...item.children].filter(child => ['ul', 'ol'].includes(child.tagName?.toLowerCase()))
      const inlineChildren = [...item.childNodes].filter(child => !['ul', 'ol'].includes(child.tagName?.toLowerCase()))

      return (
        <View key={`${keyPrefix}-${index}`} style={[styles.listItem, hasRtlText(value) ? { flexDirection: 'row-reverse' } : null]}>
          <Text style={[styles.listMarker, direction]}>{ordered ? `${index + 1}.` : '•'}</Text>
          <View style={styles.listText}>
            <Text style={[styles.listText, direction, styleFromElement(item)]}>{inlineNodes(inlineChildren, `${keyPrefix}-${index}`)}</Text>
            {nestedLists.map((list, nestedIndex) => (
              <View key={`${keyPrefix}-${index}-nested-${nestedIndex}`} style={{ marginTop: 3, marginLeft: 10 }}>
                {listItems(list, `${keyPrefix}-${index}-nested-${nestedIndex}`, list.tagName.toLowerCase() === 'ol')}
              </View>
            ))}
          </View>
        </View>
      )
    })

const tableRows = (element, keyPrefix) => {
  const rows = [...element.querySelectorAll('tr')]
  const columnCount = Math.max(1, ...rows.map(row => row.children.length))

  return (
    <View style={styles.table}>
      {rows.map((row, rowIndex) => {
        const isHeader = [...row.children].some(cell => cell.tagName?.toLowerCase() === 'th')

        return (
          <View key={`${keyPrefix}-row-${rowIndex}`} style={styles.row} wrap={false}>
            {[...row.children].map((cell, cellIndex) => {
              const width = `${(100 * Number(cell.getAttribute('colspan') || 1)) / columnCount}%`
              const value = cleanText(cell.textContent)

              const cellStyle = styleFromElement(cell)

              return (
                <View key={`${keyPrefix}-${rowIndex}-${cellIndex}`} style={[styles.cell, { width }, isHeader ? styles.headerCell : null, cellStyle]}>
                  <Text style={[writingStyle(value), cellStyle]}>{inlineNodes(cell.childNodes, `${keyPrefix}-${rowIndex}-${cellIndex}`)}</Text>
                </View>
              )
            })}
          </View>
        )
      })}
    </View>
  )
}

const blockNodes = (nodes, keyPrefix, headingColor, noteTint, noteColor) =>
  [...nodes].flatMap((node, index) => {
    const key = `${keyPrefix}-${index}`

    if (node.nodeType === 3) {
      const value = cleanText(node.nodeValue).trim()

      return value ? [<Text key={key} style={[styles.block, writingStyle(value)]}>{value}</Text>] : []
    }

    if (node.nodeType !== 1) return []

    const tag = node.tagName.toLowerCase()

    if (['div', 'article', 'section'].includes(tag)) return blockNodes(node.childNodes, key, headingColor, noteTint, noteColor)
    if (tag === 'hr') return [<View key={key} style={styles.rule} />]
    if (tag === 'table') return [tableRows(node, key)]
    if (tag === 'ul' || tag === 'ol') return [<View key={key} style={styles.list}>{listItems(node, key, tag === 'ol')}</View>]

    const value = cleanText(node.textContent)
    const style = styleFromElement(node)
    const headingLevel = /^h([1-6])$/.exec(tag)

    if (headingLevel) {
      const headingStyle = styles[`heading${Math.min(4, Number(headingLevel[1]))}`]

      return [
        <Text key={key} style={[headingStyle, writingStyle(value), { color: headingColor }, style]}>
          {inlineNodes(node.childNodes, key)}
        </Text>
      ]
    }

    if (tag === 'blockquote' && node.getAttribute('data-contract-note') === 'true') {
      const noteBorder = hasRtlText(value)
        ? { borderRightWidth: 7, borderRightColor: noteColor }
        : { borderLeftWidth: 7, borderLeftColor: noteColor }

      return [
        <View key={key} style={[styles.note, { backgroundColor: noteTint }, noteBorder]}>
          <Text style={[styles.block, writingStyle(value), style]}>{inlineNodes(node.childNodes, key)}</Text>
        </View>
      ]
    }

    if (tag === 'blockquote') style.borderLeftColor = headingColor

    return [
      <Text key={key} style={[styles.block, tag === 'blockquote' ? styles.quote : null, writingStyle(value), style]}>
        {inlineNodes(node.childNodes, key)}
      </Text>
    ]
  })

export const hasContractRichText = html => cleanText(String(html || '').replace(/<[^>]*>/g, '')).trim().length > 0

const ContractRichTextPdf = ({ html, headingColor = '#0f172a', noteColor = headingColor, noteTint = '#e7edf7' }) => {
  if (!hasContractRichText(html)) return null

  if (typeof DOMParser === 'undefined') {
    const text = cleanText(String(html).replace(/<[^>]*>/g, ' '))

    return <Text style={[styles.block, writingStyle(text)]}>{text}</Text>
  }

  const document = new DOMParser().parseFromString(String(html), 'text/html')

  return <View>{blockNodes(document.body.childNodes, 'contract-content', headingColor, noteTint, noteColor)}</View>
}

export default ContractRichTextPdf
