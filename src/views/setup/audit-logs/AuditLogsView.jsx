'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'

import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Chip from '@mui/material/Chip'
import Dialog from '@mui/material/Dialog'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import Divider from '@mui/material/Divider'
import Drawer from '@mui/material/Drawer'
import IconButton from '@mui/material/IconButton'
import MenuItem from '@mui/material/MenuItem'
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import { exportAuditLogs, getAuditLogFilterOptions, getAuditLogsPage } from '@/actions/notifications'
import CustomDatePicker from '@/components/inputs/CustomDatePicker'
import DashboardTablePagination from '@/components/table/DashboardTablePagination'
import TableEmptyStateRow from '@/components/table/TableEmptyStateRow'
import TableSkeletonRows from '@/components/table/TableSkeletonRows'
import ResponsiveDataTable from '@/components/tables/ResponsiveDataTable'
import { formatAfghanDateTime } from '@/utils/afghanDate'

import AuditLogsPdf from './AuditLogsPdf'

import tableStyles from '@core/styles/table.module.css'

const EMPTY = '—'
const INITIAL_FILTERS = { search: '', dateFrom: '', dateTo: '', module: '', action: '', actorId: '', entityId: '' }

const humanize = value =>
  String(value || '')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replaceAll('_', ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^./, character => character.toUpperCase())

const localizedAction = (action, audit, activityActions) => {
  if (audit.actions?.[action] || activityActions[action]) return audit.actions?.[action] || activityActions[action]

  const verbEntry = Object.entries(audit.actionVerbs || {})
    .sort(([first], [second]) => second.length - first.length)
    .find(([suffix]) => action === suffix || action.endsWith('_' + suffix))

  if (!verbEntry) return audit.systemEvent || humanize(action)

  const [suffix, verb] = verbEntry
  const subject = action === suffix ? '' : action.slice(0, -(suffix.length + 1))

  return [audit.actionSubjects?.[subject] || audit.systemEvent || humanize(subject), verb].filter(Boolean).join(' ')
}

const value = item => {
  if (item === null || item === undefined || item === '') return EMPTY
  if (typeof item === 'boolean') return item ? 'Yes' : 'No'
  if (typeof item === 'object') return JSON.stringify(item)

  return String(item)
}

const detailValue = (key, item, audit) => {
  if (Array.isArray(item) && /roles?$/i.test(key)) {
    return item.map(role => role?.displayName || role?.name || role?.id || value(role)).join(', ') || EMPTY
  }

  if (key === 'roleAssignmentMode') return audit.assignmentModes?.[item] || humanize(item)
  if (/status$/i.test(key)) return audit.statuses?.[item] || humanize(item)
  if (typeof item === 'boolean') return item ? audit.yes : audit.no

  return value(item)
}

const flatten = (item, prefix = '') => {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return [[prefix || 'value', item]]

  return Object.entries(item).flatMap(([key, nested]) =>
    nested && typeof nested === 'object' && !Array.isArray(nested)
      ? flatten(nested, prefix ? prefix + '.' + key : key)
      : [[prefix ? prefix + '.' + key : key, nested]]
  )
}

const auditDiff = details => {
  const before = details?.previousValues || details?.before || details?.previous || null
  const after = details?.newValues || details?.after || details?.next || null

  if (!before && !after) return []

  const previous = new Map(flatten(before || {}))
  const next = new Map(flatten(after || {}))
  const keys = [...new Set([...previous.keys(), ...next.keys()])]

  return keys
    .filter(key => JSON.stringify(previous.get(key)) !== JSON.stringify(next.get(key)))
    .map(key => ({ key, previous: previous.get(key), next: next.get(key) }))
}

const AuditLogsView = ({ initialResult, initialError, locale, dictionary }) => {
  const [logs, setLogs] = useState(initialResult.logs)
  const [totalCount, setTotalCount] = useState(initialResult.totalCount)
  const [page, setPage] = useState(Math.max(0, initialResult.page - 1))
  const [rowsPerPage, setRowsPerPage] = useState(25)
  const [filters, setFilters] = useState(INITIAL_FILTERS)
  const [draftFilters, setDraftFilters] = useState(INITIAL_FILTERS)
  const [search, setSearch] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [filterOptions, setFilterOptions] = useState({ modules: [], actions: [], actors: [] })
  const [loading, setLoading] = useState(false)
  const [loadingOptions, setLoadingOptions] = useState(false)
  const [exporting, setExporting] = useState('')
  const [detail, setDetail] = useState(null)
  const [detailTab, setDetailTab] = useState(0)

  const audit = useMemo(() => dictionary.audit || {}, [dictionary.audit])
  const activityActions = useMemo(() => dictionary.activityActions || {}, [dictionary.activityActions])

  const actionLabel = useCallback(
    item => localizedAction(item.action, audit, activityActions),
    [activityActions, audit]
  )

  const moduleLabel = useCallback(item => audit.modules?.[item.module] || humanize(item.module), [audit.modules])

  const entityLabel = useCallback(
    item =>
      item.details?.targetUserName ||
      item.details?.targetUserEmail ||
      item.details?.email ||
      item.details?.targetRoleName ||
      audit.entityTypes?.[item.entityType] ||
      (item.entityType ? humanize(item.entityType) : EMPTY),
    [audit.entityTypes]
  )

  const formatDate = useCallback(
    timestamp => formatAfghanDateTime(timestamp, locale, { dateStyle: 'medium', timeStyle: 'short' }),
    [locale]
  )

  const loadLogs = useCallback(async () => {
    setLoading(true)

    try {
      const result = await getAuditLogsPage({ page: page + 1, limit: rowsPerPage, filters })

      if (!result.success) {
        toast.error(audit.loadFailed)

        return
      }

      setLogs(result.data.logs)
      setTotalCount(result.data.totalCount)
    } catch {
      toast.error(audit.loadFailed)
    } finally {
      setLoading(false)
    }
  }, [audit.loadFailed, filters, page, rowsPerPage])

  const loadFilterOptions = useCallback(async () => {
    setLoadingOptions(true)

    try {
      const result = await getAuditLogFilterOptions()

      if (result.success) setFilterOptions(result.data)
      else toast.error(audit.filterLoadFailed)
    } catch {
      toast.error(audit.filterLoadFailed)
    } finally {
      setLoadingOptions(false)
    }
  }, [audit.filterLoadFailed])

  useEffect(() => {
    void loadFilterOptions()
  }, [loadFilterOptions])

  useEffect(() => {
    void loadLogs()
  }, [loadLogs])

  useEffect(() => {
    const timeout = setTimeout(() => {
      const normalizedSearch = search.trim()

      setFilters(current => (current.search === normalizedSearch ? current : { ...current, search: normalizedSearch }))
      setDraftFilters(current =>
        current.search === normalizedSearch ? current : { ...current, search: normalizedSearch }
      )
      setPage(0)
    }, 350)

    return () => clearTimeout(timeout)
  }, [search])

  const openFilters = () => {
    setDraftFilters(filters)
    setFiltersOpen(true)
  }

  const applyFilters = () => {
    setFilters({ ...draftFilters, search: draftFilters.search.trim(), entityId: draftFilters.entityId.trim() })
    setPage(0)
    setFiltersOpen(false)
  }

  const changeSearch = nextSearch => {
    setSearch(nextSearch)
    setDraftFilters(current => ({ ...current, search: nextSearch }))
  }

  const activeFilterCount = Object.values(filters).filter(Boolean).length

  const openDetail = item => {
    setDetailTab(0)
    setDetail(item)
  }

  const exportRows = async type => {
    setExporting(type)

    try {
      const result = await exportAuditLogs({ filters })

      if (!result.success) {
        toast.error(audit.exportFailed)

        return
      }

      const rows = result.data.logs.map(item => ({
        ...item,
        timestamp: formatDate(item.timestamp),
        action: actionLabel(item),
        module: moduleLabel(item),
        entity: entityLabel(item),
        actor: item.actor || dictionary.systemActor,
        ipAddress: item.ipAddress || EMPTY,
        userAgent: item.userAgent || EMPTY,
        details: JSON.stringify(item.details || {})
      }))

      const dateSegment =
        filters.dateFrom || filters.dateTo ? [filters.dateFrom || 'start', filters.dateTo || 'end'].join('-') : 'all'

      if (type === 'csv') {
        const columns = ['timestamp', 'action', 'actor', 'module', 'entity', 'ipAddress', 'userAgent', 'details']

        const csv = [
          columns.map(column => audit.exportColumns?.[column] || humanize(column)).join(','),
          ...rows.map(row =>
            columns.map(column => '"' + String(row[column] ?? '').replaceAll('"', '""') + '"').join(',')
          )
        ].join('\n')

        const href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
        const anchor = document.createElement('a')

        anchor.href = href
        anchor.download = 'audit-log-' + dateSegment + '.csv'
        anchor.click()
        URL.revokeObjectURL(href)
      } else {
        const { pdf } = await import('@react-pdf/renderer')

        const blob = await pdf(
          <AuditLogsPdf
            rows={rows}
            locale={locale}
            generatedAt={formatDate(result.data.exportedAt)}
            periodLabel={
              filters.dateFrom || filters.dateTo
                ? [filters.dateFrom || EMPTY, filters.dateTo || EMPTY].join(' ' + EMPTY + ' ')
                : audit.allRecords
            }
            labels={{
              title: audit.exportTitle,
              timestamp: audit.exportColumns?.timestamp,
              action: audit.exportColumns?.action,
              actor: audit.exportColumns?.actor,
              module: audit.exportColumns?.module,
              entity: audit.exportColumns?.entity,
              generated: audit.generated,
              allRecords: audit.allRecords
            }}
          />
        ).toBlob()

        const href = URL.createObjectURL(blob)
        const anchor = document.createElement('a')

        anchor.href = href
        anchor.download = 'audit-log-' + dateSegment + '.pdf'
        anchor.click()
        URL.revokeObjectURL(href)
      }

      if (result.data.truncated) toast.warning(audit.exportTruncated)
      else toast.success(audit.exportSuccess)
    } catch {
      toast.error(audit.exportFailed)
    } finally {
      setExporting('')
    }
  }

  const detailRows = useMemo(() => {
    if (!detail) return []

    const hidden = new Set([
      'previousValues',
      'newValues',
      'before',
      'after',
      'previous',
      'next',
      'targetUserId',
      'previousRoleIds',
      'nextRoleIds',
      'addedRoleIds',
      'removedRoleIds'
    ])

    return flatten(detail.details || {}).filter(([key]) => !hidden.has(key))
  }, [detail])

  const diffRows = useMemo(() => auditDiff(detail?.details), [detail])

  const technicalRows = useMemo(
    () => flatten(detail?.details || {}).filter(([key]) => /(^|\.)(?:.*Id|.*Ids|ipAddress|userAgent)$/i.test(key)),
    [detail]
  )

  return (
    <div className='flex flex-col gap-4'>
      {initialError && <Alert severity='error'>{initialError}</Alert>}
      <Card className='overflow-hidden rounded-2xl border border-divider/80 shadow-sm'>
        <CardContent className='flex flex-col gap-4'>
          <div className='flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between'>
            <CustomTextField
              value={search}
              onChange={event => changeSearch(event.target.value)}
              placeholder={audit.searchPlaceholder}
              aria-label={audit.searchLabel}
              className='w-full lg:max-w-md'
              slotProps={{ input: { startAdornment: <i className='tabler-search text-textSecondary' /> } }}
            />
            <div className='flex flex-wrap gap-2 lg:justify-end'>
              <Button size='small' variant='tonal' startIcon={<i className='tabler-filter' />} onClick={openFilters}>
                {audit.filters}
                {activeFilterCount ? ` (${activeFilterCount})` : ''}
              </Button>
              <Button
                size='small'
                variant='tonal'
                startIcon={<i className='tabler-file-spreadsheet' />}
                disabled={Boolean(exporting)}
                onClick={() => exportRows('csv')}
              >
                {exporting === 'csv' ? audit.exporting : audit.exportCsv}
              </Button>
              <Button
                size='small'
                variant='contained'
                startIcon={<i className='tabler-file-type-pdf' />}
                disabled={Boolean(exporting)}
                onClick={() => exportRows('pdf')}
              >
                {exporting === 'pdf' ? audit.exporting : audit.exportPdf}
              </Button>
            </div>
          </div>
        </CardContent>
        <Drawer
          anchor={locale === 'en' ? 'right' : 'left'}
          open={filtersOpen}
          onClose={() => setFiltersOpen(false)}
          PaperProps={{ className: 'w-full sm:w-[460px]' }}
        >
          <div className='flex h-full flex-col'>
            <div className='flex items-start justify-between gap-4 border-be border-divider p-5'>
              <div>
                <Typography variant='h6'>{audit.filterTitle}</Typography>
                <Typography variant='body2' color='text.secondary' className='mt-1'>
                  {audit.filterDescription}
                </Typography>
              </div>
              <IconButton onClick={() => setFiltersOpen(false)} aria-label={audit.close}>
                <i className='tabler-x' />
              </IconButton>
            </div>
            <div className='flex flex-1 flex-col gap-4 overflow-y-auto p-5'>
              <CustomTextField
                select
                label={audit.module}
                value={draftFilters.module}
                disabled={loadingOptions}
                onChange={event => setDraftFilters(current => ({ ...current, module: event.target.value }))}
              >
                <MenuItem value=''>{audit.allModules}</MenuItem>
                {filterOptions.modules.map(item => (
                  <MenuItem key={item} value={item}>
                    {moduleLabel({ module: item })}
                  </MenuItem>
                ))}
              </CustomTextField>
              <CustomTextField
                select
                label={audit.eventType}
                value={draftFilters.action}
                disabled={loadingOptions}
                onChange={event => setDraftFilters(current => ({ ...current, action: event.target.value }))}
              >
                <MenuItem value=''>{audit.allEvents}</MenuItem>
                {filterOptions.actions.map(item => (
                  <MenuItem key={item} value={item}>
                    {actionLabel({ action: item })}
                  </MenuItem>
                ))}
              </CustomTextField>
              <CustomTextField
                select
                label={audit.actor}
                value={draftFilters.actorId}
                disabled={loadingOptions}
                onChange={event => setDraftFilters(current => ({ ...current, actorId: event.target.value }))}
              >
                <MenuItem value=''>{audit.allActors}</MenuItem>
                {filterOptions.actors.map(item => (
                  <MenuItem key={item.id} value={item.id}>
                    {item.label}
                  </MenuItem>
                ))}
              </CustomTextField>
              <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
                <CustomDatePicker
                  locale={locale}
                  label={audit.fromDate}
                  value={draftFilters.dateFrom}
                  onChange={nextValue => setDraftFilters(current => ({ ...current, dateFrom: nextValue || '' }))}
                />
                <CustomDatePicker
                  locale={locale}
                  label={audit.toDate}
                  value={draftFilters.dateTo}
                  onChange={nextValue => setDraftFilters(current => ({ ...current, dateTo: nextValue || '' }))}
                />
              </div>
              <CustomTextField
                label={audit.entityId}
                value={draftFilters.entityId}
                onChange={event => setDraftFilters(current => ({ ...current, entityId: event.target.value }))}
              />
            </div>
            <div className='flex gap-3 border-bs border-divider p-5'>
              <Button fullWidth variant='tonal' color='secondary' onClick={() => setDraftFilters(INITIAL_FILTERS)}>
                {audit.clearFilters}
              </Button>
              <Button fullWidth variant='contained' onClick={applyFilters}>
                {audit.applyFilters}
              </Button>
            </div>
          </div>
        </Drawer>
        <ResponsiveDataTable
          mobileSurfaceClassName='rounded-xl border-divider/80 shadow-none'
          mobileRows={logs}
          loading={loading}
          getMobileRowId={item => item.id}
          renderMobilePrimary={item => (
            <div className='flex min-is-0 items-center gap-3'>
              <span className='flex size-10 shrink-0 items-center justify-center rounded-lg bg-primaryLighter text-primary'>
                <i className='tabler-history text-xl' />
              </span>
              <div className='min-is-0'>
                <Typography className='truncate font-semibold'>{actionLabel(item)}</Typography>
                <Typography variant='caption' color='text.secondary'>
                  {formatDate(item.timestamp)}
                </Typography>
              </div>
            </div>
          )}
          renderMobileStatus={item => <Chip size='small' variant='tonal' label={moduleLabel(item)} />}
          renderMobileActions={item => (
            <Tooltip title={audit.viewDetails}>
              <Button size='small' variant='tonal' onClick={() => openDetail(item)}>
                {audit.view}
              </Button>
            </Tooltip>
          )}
          mobileActionsPlacement='bottom'
          mobileMetadata={[
            { id: 'actor', label: audit.actor, render: item => item.actor || dictionary.systemActor },
            { id: 'entity', label: audit.entity, render: entityLabel },
            { id: 'time', label: audit.time, render: item => formatDate(item.timestamp) }
          ]}
          emptyState={{ icon: 'tabler-history-off', title: audit.emptyTitle, description: audit.noActivity }}
        >
          <div className='no-scrollbar overflow-x-auto'>
            <table className={tableStyles.table}>
              <thead>
                <tr>
                  <th>{audit.action}</th>
                  <th>{audit.actor}</th>
                  <th>{audit.module}</th>
                  <th>{audit.entity}</th>
                  <th>{audit.time}</th>
                  <th className='text-end'>{dictionary.actions}</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <TableSkeletonRows columns={6} rows={rowsPerPage} />
                ) : logs.length === 0 ? (
                  <TableEmptyStateRow
                    colSpan={6}
                    icon='tabler-history-off'
                    title={audit.emptyTitle}
                    description={audit.noActivity}
                  />
                ) : (
                  logs.map(item => (
                    <tr key={item.id}>
                      <td>
                        <div className='flex min-is-[180px] items-center gap-2'>
                          <span className='flex size-8 shrink-0 items-center justify-center rounded-lg bg-primaryLighter text-primary'>
                            <i className='tabler-history text-lg' />
                          </span>
                          <Typography className='font-medium'>{actionLabel(item)}</Typography>
                        </div>
                      </td>
                      <td>{item.actor || dictionary.systemActor}</td>
                      <td>
                        <Chip size='small' variant='tonal' label={moduleLabel(item)} />
                      </td>
                      <td>{entityLabel(item)}</td>
                      <td className='whitespace-nowrap'>{formatDate(item.timestamp)}</td>
                      <td className='text-end'>
                        <Button size='small' onClick={() => openDetail(item)}>
                          {audit.view}
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </ResponsiveDataTable>
        <DashboardTablePagination
          count={totalCount}
          page={page}
          rowsPerPage={rowsPerPage}
          rowsPerPageOptions={[10, 25, 50]}
          rowsPerPageLabel={dictionary.rowsPerPage}
          ofLabel={dictionary.of}
          onPageChange={(_, nextPage) => setPage(nextPage)}
          onRowsPerPageChange={event => {
            setRowsPerPage(Number(event.target.value))
            setPage(0)
          }}
        />
      </Card>
      <Dialog
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        fullWidth
        maxWidth='md'
        PaperProps={{ className: 'overflow-hidden rounded-2xl border border-divider/70 shadow-xl' }}
      >
        <DialogTitle className='flex items-start justify-between gap-3'>
          <div className='flex items-start gap-3'>
            <span className='flex size-10 shrink-0 items-center justify-center rounded-lg bg-primaryLighter text-primary'>
              <i className='tabler-fingerprint text-xl' />
            </span>
            <div>
              <Typography variant='h6'>{audit.detailTitle}</Typography>
              <Typography variant='body2' color='text.secondary' className='mt-1'>
                {detail && actionLabel(detail)}
              </Typography>
            </div>
          </div>
          <IconButton onClick={() => setDetail(null)} aria-label={audit.close}>
            <i className='tabler-x' />
          </IconButton>
        </DialogTitle>
        <Tabs
          value={detailTab}
          onChange={(_, nextValue) => setDetailTab(nextValue)}
          variant='scrollable'
          scrollButtons='auto'
          allowScrollButtonsMobile
          className='border-be border-divider'
        >
          <Tab label={audit.overview} />
          <Tab label={audit.eventDetails} />
          <Tab label={audit.technicalDetails} />
        </Tabs>
        <DialogContent className='flex flex-col gap-5'>
          {detailTab === 0 && (
            <div className='rounded-2xl border border-primary/15 bg-primaryLighter/30 p-4 sm:p-5'>
              <div className='mb-5 flex items-start gap-3'>
                <span className='flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-white shadow-sm'>
                  <i className='tabler-eye text-xl' />
                </span>
                <div>
                  <Typography variant='h6' className='font-semibold'>
                    {audit.eventSummary}
                  </Typography>
                  <Typography variant='body2' color='text.secondary' className='mt-1'>
                    {audit.eventSummaryHelp}
                  </Typography>
                </div>
              </div>
              <div className='mb-4 rounded-xl border border-primary/15 bg-backgroundPaper p-4 shadow-xs'>
                <Typography variant='caption' color='text.secondary' className='font-semibold uppercase tracking-wide'>
                  {audit.action}
                </Typography>
                <div className='mt-1 flex min-is-0 items-center gap-2'>
                  <span className='flex size-8 shrink-0 items-center justify-center rounded-lg bg-primaryLighter text-primary'>
                    <i className='tabler-history text-lg' />
                  </span>
                  <Typography className='break-words font-semibold text-textPrimary'>
                    {detail && actionLabel(detail)}
                  </Typography>
                </div>
              </div>
              <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
                {[
                  [audit.actor, detail?.actor || dictionary.systemActor, 'tabler-user'],
                  [audit.module, detail && moduleLabel(detail), 'tabler-box'],
                  [audit.entity, detail && entityLabel(detail), 'tabler-file-description'],
                  [audit.time, detail && formatDate(detail.timestamp), 'tabler-clock'],
                  [audit.ipAddress, detail?.ipAddress || EMPTY, 'tabler-world'],
                  [audit.userAgent, detail?.userAgent || EMPTY, 'tabler-device-desktop']
                ].map(([label, item, icon], index) => (
                  <div
                    key={`${label}-${index}`}
                    className='min-is-0 rounded-xl border border-divider/70 bg-backgroundPaper p-3.5 shadow-xs'
                  >
                    <div className='flex items-center gap-2 text-textSecondary'>
                      <i className={`${icon} text-base`} />
                      <Typography variant='caption' className='font-semibold uppercase tracking-wide'>
                        {label}
                      </Typography>
                    </div>
                    <Typography className='mt-1.5 break-words font-semibold text-textPrimary'>{item}</Typography>
                  </div>
                ))}
              </div>
              <Divider className='my-5' />
              <div>
                <Typography className='mb-2 font-semibold'>{audit.changes}</Typography>
                {diffRows.length ? (
                  <div className='overflow-x-auto rounded-lg border border-divider'>
                    <table className={tableStyles.table}>
                      <thead>
                        <tr>
                          <th>{audit.field}</th>
                          <th>{audit.before}</th>
                          <th>{audit.after}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {diffRows.map(row => (
                          <tr key={row.key}>
                            <td>{audit.detailFields?.[row.key] || humanize(row.key)}</td>
                            <td className='break-all'>{detailValue(row.key, row.previous, audit)}</td>
                            <td className='break-all'>{detailValue(row.key, row.next, audit)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <Typography color='text.secondary'>{audit.noStructuredChanges}</Typography>
                )}
              </div>
            </div>
          )}
          {detailTab === 1 && (
            <div className='rounded-2xl border border-primary/15 bg-primaryLighter/30 p-4 sm:p-5'>
              <div className='mb-5 flex items-start gap-3'>
                <span className='flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-white shadow-sm'>
                  <i className='tabler-list-details text-xl' />
                </span>
                <div>
                  <Typography variant='h6' className='font-semibold'>
                    {audit.eventDetails}
                  </Typography>
                  <Typography variant='body2' color='text.secondary' className='mt-1'>
                    {audit.eventDetailsHelp}
                  </Typography>
                </div>
              </div>
              {detailRows.length ? (
                <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
                  {detailRows.map(([key, item]) => (
                    <div
                      key={key}
                      className='min-is-0 rounded-xl border border-divider/70 bg-backgroundPaper p-3.5 shadow-xs'
                    >
                      <Typography
                        variant='caption'
                        color='text.secondary'
                        className='font-semibold uppercase tracking-wide'
                      >
                        {audit.detailFields?.[key] || humanize(key)}
                      </Typography>
                      <Typography className='mt-1 break-words font-semibold text-textPrimary'>
                        {detailValue(key, item, audit)}
                      </Typography>
                    </div>
                  ))}
                </div>
              ) : (
                <div className='rounded-xl border border-dashed border-divider bg-backgroundPaper px-4 py-8 text-center'>
                  <i className='tabler-notes-off mb-2 block text-2xl text-textSecondary' />
                  <Typography color='text.secondary'>{EMPTY}</Typography>
                </div>
              )}
            </div>
          )}
          {detailTab === 2 && (
            <div className='rounded-2xl border border-info/20 bg-infoLighter/35 p-4 sm:p-5'>
              <div className='mb-5 flex items-start gap-3'>
                <span className='flex size-10 shrink-0 items-center justify-center rounded-xl bg-info text-white shadow-sm'>
                  <i className='tabler-terminal-2 text-xl' />
                </span>
                <div>
                  <Typography variant='h6' className='font-semibold'>
                    {audit.technicalDetails}
                  </Typography>
                  <Typography variant='body2' color='text.secondary' className='mt-1'>
                    {audit.technicalDetailsHelp}
                  </Typography>
                </div>
              </div>
              {technicalRows.length ? (
                <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
                  {technicalRows.map(([key, item]) => (
                    <div
                      key={key}
                      className='min-is-0 rounded-xl border border-info/15 bg-backgroundPaper p-3.5 shadow-xs'
                    >
                      <Typography
                        variant='caption'
                        color='text.secondary'
                        className='font-semibold uppercase tracking-wide'
                      >
                        {audit.detailFields?.[key] || humanize(key)}
                      </Typography>
                      <Typography className='mt-1 break-all rounded-lg bg-actionHover px-2.5 py-2 font-mono text-sm text-textPrimary'>
                        {value(item)}
                      </Typography>
                    </div>
                  ))}
                </div>
              ) : (
                <div className='rounded-xl border border-dashed border-divider bg-backgroundPaper px-4 py-8 text-center'>
                  <i className='tabler-code-off mb-2 block text-2xl text-textSecondary' />
                  <Typography color='text.secondary'>{EMPTY}</Typography>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default AuditLogsView
