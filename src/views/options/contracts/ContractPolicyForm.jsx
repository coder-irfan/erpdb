'use client'

import { useEffect, useRef, useState } from 'react'

import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import Divider from '@mui/material/Divider'
import FormControlLabel from '@mui/material/FormControlLabel'
import IconButton from '@mui/material/IconButton'
import ListSubheader from '@mui/material/ListSubheader'
import MenuItem from '@mui/material/MenuItem'
import Popover from '@mui/material/Popover'
import Switch from '@mui/material/Switch'
import Tooltip from '@mui/material/Tooltip'
import { valibotResolver } from '@hookform/resolvers/valibot'
import { Extension } from '@tiptap/core'
import Color from '@tiptap/extension-color'
import { TableKit } from '@tiptap/extension-table'
import TextAlign from '@tiptap/extension-text-align'
import { BackgroundColor, FontFamily, FontSize, LineHeight, TextStyle } from '@tiptap/extension-text-style'
import Underline from '@tiptap/extension-underline'
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import { createOption, updateOption } from '@/actions/options'
import LoadingButtonContent from '@/components/LoadingButtonContent'
import ColorPickerField from '@/components/inputs/ColorPickerField'
import { createOptionSchema } from '@/schemas/options'
import { CONTRACT_TEMPLATE_TOKEN_GROUPS, contractTemplateToken } from '@/utils/contractTemplateTokens'

const DEFAULT_VALUES = { name: '', category: 'CONTRACT_POLICY', description: '', is_active: true }
const FONT_FAMILIES = ['Public Sans', 'IRANYekan', 'Vazirmatn', 'Noto Sans Arabic', 'Noto Naskh Arabic', 'Tahoma', 'Arial', 'Georgia', 'Times New Roman', 'monospace']
const FONT_SIZES = ['12px', '14px', '16px', '18px', '20px', '24px', '28px', '32px']
const FONT_WEIGHTS = ['300', '400', '500', '600', '700', '800', '900']
const LINE_HEIGHTS = Array.from({ length: 16 }, (_, index) => ((index + 5) / 10).toFixed(1))
const TABLE_SIZES = [1, 2, 3, 4, 5, 6, 7, 8]
const TABLE_CELL_PADDINGS = ['0px', '4px', '8px', '12px', '16px', '20px', '24px']

const FontWeight = Extension.create({
  name: 'fontWeight',
  addGlobalAttributes() {
    return [{
      types: ['textStyle'],
      attributes: {
        fontWeight: {
          default: null,
          parseHTML: element => element.style.fontWeight || null,
          renderHTML: attributes => attributes.fontWeight ? { style: `font-weight: ${attributes.fontWeight}` } : {}
        }
      }
    }]
  },
  addCommands() {
    return {
      setFontWeight: fontWeight => ({ chain }) => chain().setMark('textStyle', { fontWeight }).run(),
      unsetFontWeight: () => ({ chain }) => chain().setMark('textStyle', { fontWeight: null }).removeEmptyTextStyle().run()
    }
  }
})

const Indent = Extension.create({
  name: 'indent',
  addGlobalAttributes() {
    return [
      {
        types: ['heading', 'paragraph'],
        attributes: {
          indent: {
            default: 0,
            parseHTML: element => {
              const dataIndent = Number(element.getAttribute('data-indent'))

              if (Number.isFinite(dataIndent) && dataIndent > 0) return dataIndent

              const margin = Number.parseFloat(element.style.marginInlineStart || element.style.marginLeft)

              return Number.isFinite(margin) ? Math.round(margin / 1.5) : 0
            },
            renderHTML: attributes =>
              attributes.indent
                ? {
                    'data-indent': attributes.indent,
                    style: `margin-inline-start: ${attributes.indent * 1.5}rem`
                  }
                : {}
          }
        }
      }
    ]
  }
})

// Tiptap's bundled line-height command writes a text mark even when it is
// configured for blocks. Contract documents need the property on paragraphs
// and headings, otherwise it is lost when a renderer reads the block style.
const BlockLineHeight = Extension.create({
  name: 'blockLineHeight',
  addGlobalAttributes() {
    return [{
      types: ['heading', 'paragraph'],
      attributes: {
        lineHeight: {
          default: null,
          parseHTML: element => element.style.lineHeight || null,
          renderHTML: attributes => attributes.lineHeight ? { style: `line-height: ${attributes.lineHeight}` } : {}
        }
      }
    }]
  },
  addCommands() {
    return {
      setBlockLineHeight: lineHeight => ({ commands }) =>
        ['heading', 'paragraph']
          .map(type => commands.updateAttributes(type, { lineHeight }))
          .some(Boolean),
      unsetBlockLineHeight: () => ({ commands }) =>
        ['heading', 'paragraph']
          .map(type => commands.resetAttributes(type, 'lineHeight'))
          .some(Boolean)
    }
  }
})

const TableCellFormatting = Extension.create({
  name: 'tableCellFormatting',
  addGlobalAttributes() {
    return [{
      types: ['tableCell', 'tableHeader'],
      attributes: {
        paddingTop: {
          default: null,
          parseHTML: element => element.style.paddingTop || null,
          renderHTML: attributes => attributes.paddingTop ? { style: `padding-top: ${attributes.paddingTop}` } : {}
        },
        paddingBottom: {
          default: null,
          parseHTML: element => element.style.paddingBottom || null,
          renderHTML: attributes => attributes.paddingBottom ? { style: `padding-bottom: ${attributes.paddingBottom}` } : {}
        }
      }
    }]
  }
})

const ContractNote = Extension.create({
  name: 'contractNote',
  addGlobalAttributes() {
    return [{
      types: ['blockquote'],
      attributes: {
        contractNote: {
          default: false,
          parseHTML: element => element.getAttribute('data-contract-note') === 'true',
          renderHTML: attributes => attributes.contractNote ? { 'data-contract-note': 'true' } : {}
        }
      }
    }]
  },
  addCommands() {
    return {
      toggleContractNote: () => ({ commands, editor }) => {
        if (editor.isActive('blockquote', { contractNote: true })) return commands.toggleBlockquote()
        if (editor.isActive('blockquote')) return commands.updateAttributes('blockquote', { contractNote: true })

        return commands.toggleBlockquote({ contractNote: true })
      }
    }
  }
})

const EditorButton = ({ active = false, label, icon, onClick, disabled = false }) => (
  <Tooltip title={label}>
    <span>
      <IconButton
        type='button'
        size='small'
        color={active ? 'primary' : 'default'}
        onClick={onClick}
        disabled={disabled}
      >
        <i className={icon} />
      </IconButton>
    </span>
  </Tooltip>
)

const ColorControl = ({ label, value, onChange, disabled }) => (
  <Tooltip title={label}>
    <span className='flex size-8 items-center justify-center'>
      <ColorPickerField compact value={value} onChange={onChange} disabled={disabled} label={label} />
    </span>
  </Tooltip>
)

const ContractPolicyForm = ({ open, option, locale, dictionary, onClose, onSaved }) => {
  const [sourceMode, setSourceMode] = useState(false)
  const [sourceHtml, setSourceHtml] = useState('')
  const [tableRows, setTableRows] = useState(1)
  const [tableColumns, setTableColumns] = useState(1)
  const [tableAnchor, setTableAnchor] = useState(null)
  const sourceTextareaRef = useRef(null)

  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting }
  } = useForm({
    resolver: valibotResolver(createOptionSchema(dictionary.validation)),
    defaultValues: DEFAULT_VALUES
  })

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3, 4, 5, 6] } }),
      TextStyle,
      Color,
      BackgroundColor,
      FontFamily,
      FontSize,
      FontWeight,
      LineHeight,
      Underline,
      BlockLineHeight,
      TextAlign.configure({ types: ['heading', 'paragraph', 'tableCell', 'tableHeader'] }),
      TableKit.configure({ table: { resizable: true } }),
      TableCellFormatting,
      Indent,
      ContractNote
    ],
    content: '',
    editorProps: {
      attributes: {
        class: 'policy-document-editor min-bs-[360px] text-textPrimary'
      }
    },
    onUpdate: ({ editor: activeEditor }) => {
      const html = activeEditor.isEmpty ? '' : activeEditor.getHTML()

      setSourceHtml(html)
      setValue('description', html, { shouldDirty: true, shouldValidate: true })
    }
  })

  useEffect(() => {
    if (!open) return

    const values = option
      ? {
          name: option.name || '',
          category: 'CONTRACT_POLICY',
          description: option.description || '',
          is_active: option.is_active
        }
      : DEFAULT_VALUES

    reset(values)
    setSourceHtml(values.description)
    setSourceMode(false)
    editor?.commands.setContent(values.description, { emitUpdate: false })
  }, [editor, open, option, reset])

  const resetForm = () => {
    reset(DEFAULT_VALUES)
    setSourceHtml('')
    setSourceMode(false)
    editor?.commands.setContent('', { emitUpdate: false })
  }

  const closeForm = () => {
    if (isSubmitting) return

    resetForm()
    onClose()
  }

  const submitForm = async values => {
    try {
      const payload = { ...values, description: sourceMode ? sourceHtml : values.description, locale }
      const result = option ? await updateOption(option.id, payload) : await createOption(payload)

      if (!result.success) {
        toast.error(result.error)

        return
      }

      toast.success(result.message)
      onSaved(result.data)
      resetForm()
      onClose()
    } catch {
      toast.error(dictionary.messages.operationFailed)
    }
  }

  const setBlockType = value => {
    if (!editor) return

    if (value === 'paragraph') editor.chain().focus().setParagraph().run()
    else
      editor
        .chain()
        .focus()
        .toggleHeading({ level: Number(value) })
        .run()
  }

  const getBlockType = () => {
    if (!editor) return 'paragraph'

    const activeLevel = [1, 2, 3, 4, 5, 6].find(level => editor.isActive('heading', { level }))

    return activeLevel ? String(activeLevel) : 'paragraph'
  }

  const getActiveBlockAttributes = () =>
    editor?.isActive('heading') ? editor.getAttributes('heading') : editor?.getAttributes('paragraph') || {}

  const getActiveTableCellAttributes = () =>
    editor?.getAttributes(editor.isActive('tableHeader') ? 'tableHeader' : 'tableCell') || {}

  const changeIndent = delta => {
    if (!editor) return

    const nodeType = editor.isActive('heading') ? 'heading' : 'paragraph'
    const currentIndent = Number(editor.getAttributes(nodeType).indent || 0)
    const nextIndent = Math.min(6, Math.max(0, currentIndent + delta))

    editor.chain().focus().updateAttributes(nodeType, { indent: nextIndent }).run()
  }

  const toggleSourceMode = () => {
    if (!editor) return

    if (sourceMode) {
      editor.commands.setContent(sourceHtml || '', { emitUpdate: false })
      setValue('description', sourceHtml, { shouldDirty: true, shouldValidate: true })
    } else {
      setSourceHtml(editor.getHTML())
    }

    setSourceMode(current => !current)
  }

  const insertTemplateToken = key => {
    const token = contractTemplateToken(key)

    if (!sourceMode) {
      editor?.chain().focus().insertContent(token).run()

      return
    }

    const textarea = sourceTextareaRef.current
    const start = textarea?.selectionStart ?? sourceHtml.length
    const end = textarea?.selectionEnd ?? start
    const nextValue = `${sourceHtml.slice(0, start)}${token}${sourceHtml.slice(end)}`

    setSourceHtml(nextValue)
    setValue('description', nextValue, { shouldDirty: true, shouldValidate: true })

    requestAnimationFrame(() => {
      textarea?.focus()
      textarea?.setSelectionRange(start + token.length, start + token.length)
    })
  }

  const editorDisabled = isSubmitting || !editor
  const textColor = editor?.getAttributes('textStyle').color || '#022483'
  const highlightColor = editor?.getAttributes('textStyle').backgroundColor || '#fff3cd'
  const activeBlockAttributes = getActiveBlockAttributes()
  const activeTableCellAttributes = getActiveTableCellAttributes()
  const tableActive = Boolean(editor?.isActive('table'))
  const templateTokenGroups = dictionary.contractPolicies.templateTokenGroups || {}
  const templateTokens = dictionary.contractPolicies.templateTokens || {}

  return (
    <Dialog
      open={open}
      onClose={closeForm}
      fullWidth
      maxWidth='3xl'
      PaperProps={{ className: 'form-dialog-paper options-contract-template-form options-form-surface' }}
    >
      <form onSubmit={handleSubmit(submitForm)} noValidate>
        <input type='hidden' {...register('category')} />
        <DialogTitle className='relative z-30 flex items-center justify-between gap-4'>
          <span>{option ? dictionary.contractPolicies.editTitle : dictionary.contractPolicies.addTitle}</span>
          <IconButton type='button' onClick={closeForm} disabled={isSubmitting} aria-label={dictionary.common.close}>
            <i className='tabler-x' />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers className='form-dialog-grid grid grid-cols-12 gap-5'>
          <CustomTextField
            fullWidth
            label={dictionary.contractPolicies.fields.name}
            error={Boolean(errors.name)}
            helperText={errors.name?.message}
            disabled={isSubmitting}
            className='col-span-12 sm:col-span-6'
            {...register('name')}
          />

          <CustomTextField
            select
            value=''
            label={dictionary.editor.insertTemplateField}
            disabled={isSubmitting || !editor}
            onChange={event => insertTemplateToken(event.target.value)}
            className='col-span-12 sm:col-span-6'
            slotProps={{
              select: {
                displayEmpty: true,
                renderValue: () => dictionary.editor.chooseTemplateField
              }
            }}
          >
            {CONTRACT_TEMPLATE_TOKEN_GROUPS.flatMap(group => [
              <ListSubheader key={`${group.id}-heading`}>{templateTokenGroups[group.id] || group.label}</ListSubheader>,
              ...group.tokens.map(token => (
                <MenuItem key={token.key} value={token.key}>
                  <span className='flex is-full items-center justify-between gap-4'>
                    <span>{templateTokens[token.key] || token.label}</span>
                    <span className='font-mono text-xs text-textSecondary'>
                      {contractTemplateToken(token.key)}
                    </span>
                  </span>
                </MenuItem>
              ))
            ])}
          </CustomTextField>

          <div className='col-span-12'>
            <div className='mb-2 text-sm font-medium text-textPrimary'>
              {dictionary.contractPolicies.fields.description}
            </div>
            <div className='overflow-hidden rounded border border-divider transition-colors focus-within:border-primary focus-within:shadow-[0_0_0_3px_rgb(var(--mui-palette-primary-mainChannel)/0.16)]'>
              <div className='policy-description-toolbar sticky top-0 z-10 grid grid-cols-10 items-center gap-2 border-be border-divider bg-backgroundPaper/95 p-2 shadow-sm backdrop-blur'>
                <CustomTextField
                  select
                  value={getBlockType()}
                  onChange={event => setBlockType(event.target.value)}
                  disabled={editorDisabled}
                  aria-label={dictionary.editor.heading}
                  className='col-span-2 min-w-0'
                >
                  <MenuItem value='paragraph'>{dictionary.editor.paragraph}</MenuItem>
                  {[1, 2, 3, 4, 5, 6].map(level => (
                    <MenuItem key={level} value={String(level)}>{`H${level}`}</MenuItem>
                  ))}
                </CustomTextField>
                <CustomTextField
                  select
                  value={editor?.getAttributes('textStyle').fontFamily || ''}
                  onChange={event => editor?.chain().focus().setFontFamily(event.target.value).run()}
                  disabled={editorDisabled}
                  aria-label={dictionary.editor.fontFamily}
                  className='col-span-2 min-w-0'
                >
                  <MenuItem value=''>{dictionary.editor.defaultFont}</MenuItem>
                  {FONT_FAMILIES.map(font => (
                    <MenuItem key={font} value={font} style={{ fontFamily: font }}>
                      {font}
                    </MenuItem>
                  ))}
                </CustomTextField>
                <CustomTextField
                  select
                  value={editor?.getAttributes('textStyle').fontSize || ''}
                  onChange={event => editor?.chain().focus().setFontSize(event.target.value).run()}
                  disabled={editorDisabled}
                  aria-label={dictionary.editor.fontSize}
                  className='col-span-2 min-w-0'
                >
                  <MenuItem value=''>{dictionary.editor.defaultSize}</MenuItem>
                  {FONT_SIZES.map(size => (
                    <MenuItem key={size} value={size}>
                      {size}
                    </MenuItem>
                  ))}
                </CustomTextField>
                <CustomTextField
                  select
                  value={editor?.getAttributes('textStyle').fontWeight || ''}
                  onChange={event => event.target.value
                    ? editor?.chain().focus().setFontWeight(event.target.value).run()
                    : editor?.chain().focus().unsetFontWeight().run()}
                  disabled={editorDisabled}
                  aria-label={dictionary.editor.fontWeight || 'Font weight'}
                  className='col-span-2 min-w-0'
                >
                  <MenuItem value=''>{dictionary.editor.defaultWeight || 'Default weight'}</MenuItem>
                  {FONT_WEIGHTS.map(weight => <MenuItem key={weight} value={weight}>{weight}</MenuItem>)}
                </CustomTextField>
                <CustomTextField
                  select
                  value={activeBlockAttributes.lineHeight || ''}
                  onChange={event => event.target.value
                    ? editor?.chain().focus().setBlockLineHeight(event.target.value).run()
                    : editor?.chain().focus().unsetBlockLineHeight().run()}
                  disabled={editorDisabled}
                  aria-label={dictionary.editor.lineHeight}
                  className='col-span-2 min-w-0'
                >
                  <MenuItem value=''>{dictionary.editor.lineHeight}</MenuItem>
                  {LINE_HEIGHTS.map(height => (
                    <MenuItem key={height} value={height}>
                      {height}
                    </MenuItem>
                  ))}
                </CustomTextField>

                <div className='col-span-10 flex flex-wrap items-center gap-1 border-bs border-divider pt-2'>
                <EditorButton
                  label={dictionary.editor.bold}
                  icon='tabler-bold'
                  active={editor?.isActive('bold')}
                  onClick={() => editor?.chain().focus().toggleBold().run()}
                  disabled={editorDisabled}
                />
                <EditorButton
                  label={dictionary.editor.italic}
                  icon='tabler-italic'
                  active={editor?.isActive('italic')}
                  onClick={() => editor?.chain().focus().toggleItalic().run()}
                  disabled={editorDisabled}
                />
                <EditorButton
                  label={dictionary.editor.underline || 'Underline'}
                  icon='tabler-underline'
                  active={editor?.isActive('underline')}
                  onClick={() => editor?.chain().focus().toggleUnderline().run()}
                  disabled={editorDisabled}
                />
                <EditorButton
                  label={dictionary.editor.strike}
                  icon='tabler-strikethrough'
                  active={editor?.isActive('strike')}
                  onClick={() => editor?.chain().focus().toggleStrike().run()}
                  disabled={editorDisabled}
                />
                <ColorControl
                  label={dictionary.editor.textColor}
                  value={textColor}
                  onChange={event => editor?.chain().focus().setColor(event.target.value).run()}
                  disabled={editorDisabled}
                />
                <ColorControl
                  label={dictionary.editor.highlightColor}
                  value={highlightColor}
                  onChange={event => editor?.chain().focus().setBackgroundColor(event.target.value).run()}
                  disabled={editorDisabled}
                />

                <Divider orientation='vertical' flexItem className='mx-1' />
                {[
                  ['left', 'tabler-align-left'],
                  ['center', 'tabler-align-center'],
                  ['right', 'tabler-align-right'],
                  ['justify', 'tabler-align-justified']
                ].map(([alignment, icon]) => (
                  <EditorButton
                    key={alignment}
                    label={dictionary.editor[`align${alignment.charAt(0).toUpperCase()}${alignment.slice(1)}`]}
                    icon={icon}
                    active={editor?.isActive({ textAlign: alignment })}
                    onClick={() => editor?.chain().focus().setTextAlign(alignment).run()}
                    disabled={editorDisabled}
                  />
                ))}
                <EditorButton
                  label={dictionary.editor.outdent}
                  icon='tabler-indent-decrease'
                  onClick={() => changeIndent(-1)}
                  disabled={editorDisabled}
                />
                <EditorButton
                  label={dictionary.editor.indent}
                  icon='tabler-indent-increase'
                  onClick={() => changeIndent(1)}
                  disabled={editorDisabled}
                />

                <Divider orientation='vertical' flexItem className='mx-1' />
                <EditorButton
                  label={dictionary.editor.bulletList}
                  icon='tabler-list'
                  active={editor?.isActive('bulletList')}
                  onClick={() => editor?.chain().focus().toggleBulletList().run()}
                  disabled={editorDisabled}
                />
                <EditorButton
                  label={dictionary.editor.orderedList}
                  icon='tabler-list-numbers'
                  active={editor?.isActive('orderedList')}
                  onClick={() => editor?.chain().focus().toggleOrderedList().run()}
                  disabled={editorDisabled}
                />
                <EditorButton
                  label={dictionary.editor.blockquote}
                  icon='tabler-blockquote'
                  active={editor?.isActive('blockquote')}
                  onClick={() => editor?.chain().focus().toggleBlockquote().run()}
                  disabled={editorDisabled}
                />
                <EditorButton
                  label={dictionary.editor.highlightNote || 'Highlight note'}
                  icon='tabler-note'
                  active={editor?.isActive('blockquote', { contractNote: true })}
                  onClick={() => editor?.chain().focus().toggleContractNote().run()}
                  disabled={editorDisabled}
                />
                <EditorButton
                  label={dictionary.editor.horizontalRule}
                  icon='tabler-separator-horizontal'
                  onClick={() => editor?.chain().focus().setHorizontalRule().run()}
                  disabled={editorDisabled}
                />
                <EditorButton
                  label={dictionary.editor.insertTable}
                  icon='tabler-table'
                  onClick={event => setTableAnchor(event.currentTarget)}
                  disabled={editorDisabled}
                />
                <EditorButton label={dictionary.editor.addBlankSpace} icon='tabler-space' onClick={() => editor?.chain().focus().insertContent('<p><br></p>').run()} disabled={editorDisabled} />

                <Divider orientation='vertical' flexItem className='mx-1' />
                <EditorButton
                  label={dictionary.editor.undo}
                  icon='tabler-arrow-back-up'
                  onClick={() => editor?.chain().focus().undo().run()}
                  disabled={editorDisabled || !editor?.can().chain().focus().undo().run()}
                />
                <EditorButton
                  label={dictionary.editor.redo}
                  icon='tabler-arrow-forward-up'
                  onClick={() => editor?.chain().focus().redo().run()}
                  disabled={editorDisabled || !editor?.can().chain().focus().redo().run()}
                />
                </div>
              </div>

              <Popover open={Boolean(tableAnchor)} anchorEl={tableAnchor} onClose={() => setTableAnchor(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}>
                <div className='w-[320px] max-w-[calc(100vw-32px)] p-4'>
                  <div className='mb-3 text-sm font-semibold'>{dictionary.editor.insertTable}</div>
                  <div className='grid grid-cols-2 gap-3'>
                    <CustomTextField select value={tableRows} label={dictionary.editor.tableRows} onChange={event => setTableRows(Number(event.target.value))}>{TABLE_SIZES.map(size => <MenuItem key={size} value={size}>{size}</MenuItem>)}</CustomTextField>
                    <CustomTextField select value={tableColumns} label={dictionary.editor.tableColumns} onChange={event => setTableColumns(Number(event.target.value))}>{TABLE_SIZES.map(size => <MenuItem key={size} value={size}>{size}</MenuItem>)}</CustomTextField>
                  </div>
                  <Button fullWidth variant='contained' className='mt-3' onClick={() => { editor?.chain().focus().insertTable({ rows: tableRows, cols: tableColumns, withHeaderRow: false }).run(); setTableAnchor(null) }}>{dictionary.editor.insertTable}</Button>
                  <Divider className='my-3' />
                  <div className='mb-2 text-sm font-semibold'>{dictionary.editor.tableFormatting || 'Selected cell formatting'}</div>
                  <div className='grid grid-cols-2 gap-3'>
                    <CustomTextField
                      select
                      value={activeTableCellAttributes.paddingTop || ''}
                      label={dictionary.editor.tablePaddingTop || 'Top padding'}
                      disabled={!tableActive}
                      onChange={event => editor?.chain().focus().setCellAttribute('paddingTop', event.target.value || null).run()}
                    >
                      <MenuItem value=''>{dictionary.editor.defaultSize || 'Default'}</MenuItem>
                      {TABLE_CELL_PADDINGS.map(padding => <MenuItem key={padding} value={padding}>{padding}</MenuItem>)}
                    </CustomTextField>
                    <CustomTextField
                      select
                      value={activeTableCellAttributes.paddingBottom || ''}
                      label={dictionary.editor.tablePaddingBottom || 'Bottom padding'}
                      disabled={!tableActive}
                      onChange={event => editor?.chain().focus().setCellAttribute('paddingBottom', event.target.value || null).run()}
                    >
                      <MenuItem value=''>{dictionary.editor.defaultSize || 'Default'}</MenuItem>
                      {TABLE_CELL_PADDINGS.map(padding => <MenuItem key={padding} value={padding}>{padding}</MenuItem>)}
                    </CustomTextField>
                  </div>
                  <div className='mt-3'>
                    <div className='mb-1 text-xs font-medium text-textSecondary'>{dictionary.editor.tableTextAlignment || 'Cell text alignment'}</div>
                    <div className='grid grid-cols-4 gap-1'>
                      {[
                        ['left', 'tabler-align-left'],
                        ['center', 'tabler-align-center'],
                        ['right', 'tabler-align-right'],
                        ['justify', 'tabler-align-justified']
                      ].map(([alignment, icon]) => (
                        <Button
                          key={alignment}
                          type='button'
                          size='small'
                          variant={activeTableCellAttributes.textAlign === alignment ? 'contained' : 'tonal'}
                          disabled={!tableActive}
                          onClick={() => editor?.chain().focus().setCellAttribute('textAlign', alignment).run()}
                          aria-label={dictionary.editor[`align${alignment.charAt(0).toUpperCase()}${alignment.slice(1)}`]}
                        >
                          <i className={icon} />
                        </Button>
                      ))}
                    </div>
                  </div>
                  <Divider className='my-3' />
                  <div className='grid grid-cols-2 gap-1'>
                    <Button size='small' startIcon={<i className='tabler-row-insert-bottom' />} onClick={() => editor?.chain().focus().addRowAfter().run()} disabled={!editor?.isActive('table')}>{dictionary.editor.addRow}</Button>
                    <Button size='small' startIcon={<i className='tabler-row-remove' />} onClick={() => editor?.chain().focus().deleteRow().run()} disabled={!editor?.isActive('table')}>{dictionary.editor.deleteRow}</Button>
                    <Button size='small' startIcon={<i className='tabler-column-insert-right' />} onClick={() => editor?.chain().focus().addColumnAfter().run()} disabled={!editor?.isActive('table')}>{dictionary.editor.addColumn}</Button>
                    <Button size='small' startIcon={<i className='tabler-column-remove' />} onClick={() => editor?.chain().focus().deleteColumn().run()} disabled={!editor?.isActive('table')}>{dictionary.editor.deleteColumn}</Button>
                    <Button size='small' color='error' className='col-span-2' startIcon={<i className='tabler-table-off' />} onClick={() => { editor?.chain().focus().deleteTable().run(); setTableAnchor(null) }} disabled={!editor?.isActive('table')}>{dictionary.editor.deleteTable}</Button>
                  </div>
                </div>
              </Popover>

              {sourceMode ? (
                <textarea
                  ref={sourceTextareaRef}
                  value={sourceHtml}
                  onChange={event => {
                    setSourceHtml(event.target.value)
                    setValue('description', event.target.value, { shouldDirty: true, shouldValidate: true })
                  }}
                  aria-label={dictionary.editor.sourceCode}
                  spellCheck={false}
                  className='min-bs-[420px] w-full resize-y bg-backgroundPaper p-5 font-mono text-sm leading-6 text-textPrimary outline-none'
                />
              ) : (
                <EditorContent editor={editor} />
              )}
            </div>
            {errors.description && <p className='mt-1 text-sm text-error'>{errors.description.message}</p>}
          </div>

          <Controller
            name='is_active'
            control={control}
            render={({ field }) => (
              <FormControlLabel className='col-span-12'
                control={
                  <Switch
                    color={field.value ? 'primary' : 'secondary'}
                    checked={field.value}
                    onChange={event => field.onChange(event.target.checked)}
                  />
                }
                label={field.value ? dictionary.common.active : dictionary.common.inactive}
                disabled={isSubmitting || Boolean(option)}
              />
            )}
          />
        </DialogContent>
        <DialogActions className='p-5'>
          <Button variant='tonal' color='secondary' onClick={closeForm} disabled={isSubmitting}>
            {dictionary.common.cancel}
          </Button>
          <Button type='submit' variant='contained' disabled={isSubmitting}>
            <LoadingButtonContent loading={isSubmitting} loadingLabel={dictionary.common.saving}>
              {option ? dictionary.common.saveChanges : dictionary.common.create}
            </LoadingButtonContent>
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

export default ContractPolicyForm
