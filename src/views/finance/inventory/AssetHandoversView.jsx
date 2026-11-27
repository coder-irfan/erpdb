'use client'

import { useCallback, useEffect, useState } from 'react'

import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'

import AssetHandoversTable from './AssetHandoversTable'

const EMPTY_DATA = { handovers: [], totalCount: 0 }

const AssetHandoversView = ({
  locale,
  dictionary,
  canCreate,
  canPrint,
  refreshKey,
  onCreate,
  onView,
  onPrint,
  onEdit,
  onDelete,
  onApprove,
  onReturn,
  tabs
}) => {
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(10)
  const [data, setData] = useState(EMPTY_DATA)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const timeout = setTimeout(() => {
      setSearch(searchInput.trim())
      setPage(0)
    }, 350)

    return () => clearTimeout(timeout)
  }, [searchInput])

  const loadData = useCallback(async () => {
    setLoading(true)
    const params = new URLSearchParams({ locale, page: String(page + 1), limit: String(rowsPerPage) })

    if (search) params.set('search', search)

    try {
      const response = await fetch(`/api/finance/inventory/handovers?${params}`, { cache: 'no-store' })
      const result = await response.json()

      if (!response.ok || !result.success) toast.error(result.error || dictionary.handover.messages.loadFailed)
      else setData(result.data)
    } catch {
      toast.error(dictionary.handover.messages.loadFailed)
    } finally {
      setLoading(false)
    }
  }, [dictionary.handover.messages.loadFailed, locale, page, rowsPerPage, search])

  useEffect(() => {
    loadData()
  }, [loadData, refreshKey])

  return (
    <Card className='overflow-hidden rounded-2xl border border-divider/80 shadow-sm'>
      {tabs}
      <CardContent className='flex flex-wrap items-center justify-between gap-4'>
        <CustomTextField
          label={dictionary.handover.search}
          placeholder={dictionary.handover.searchPlaceholder}
          value={searchInput}
          onChange={event => setSearchInput(event.target.value)}
          className='is-full sm:is-[360px]'
          slotProps={{ input: { startAdornment: <i className='tabler-search' /> } }}
        />
        {canCreate && (
          <Button variant='contained' startIcon={<i className='tabler-plus' />} onClick={onCreate}>
            {dictionary.handover.new}
          </Button>
        )}
      </CardContent>
      <AssetHandoversTable
        data={data}
        loading={loading}
        page={page}
        rowsPerPage={rowsPerPage}
        locale={locale}
        dictionary={dictionary}
        canPrint={canPrint}
        canManage={canCreate}
        onPageChange={(_, value) => setPage(value)}
        onRowsPerPageChange={event => {
          setRowsPerPage(Number(event.target.value))
          setPage(0)
        }}
        onCreate={canCreate ? onCreate : undefined}
        onView={onView}
        onPrint={onPrint}
        onEdit={onEdit}
        onDelete={onDelete}
        onApprove={onApprove}
        onReturn={onReturn}
      />
    </Card>
  )
}

export default AssetHandoversView
