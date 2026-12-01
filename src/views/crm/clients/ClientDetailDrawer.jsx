'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import Dialog from '@mui/material/Dialog'
import DialogContent from '@mui/material/DialogContent'
import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import { toast } from 'sonner'

import UserAvatar from '@/components/common/UserAvatar'
import DualCurrencyAmount from '@/components/currency/DualCurrencyAmount'
import DetailSkeleton from '@/components/dialogs/DetailSkeleton'
import ResponsiveDetailTabs from '@/components/tabs/ResponsiveDetailTabs'
import ResponsiveDataTable from '@/components/tables/ResponsiveDataTable'
import PhoneNumber from '@/components/common/PhoneNumber'
import QuickContact from '@/components/common/QuickContact'
import { useCurrency } from '@/contexts/CurrencyContext'
import { sumBaseAtLockedRatesToUsd, toFiniteNumber } from '@/utils/formatCurrency'
import { formatStatusLabel } from '@/utils/formatStatusLabel'

const localeMap = { en: 'en-US', fa: 'fa-AF', ps: 'ps-AF' }

const formatDate = (value, locale) =>
  value
    ? new Intl.DateTimeFormat(localeMap[locale] || localeMap.en, { dateStyle: 'medium' }).format(new Date(value))
    : '—'

const activityTitle = (activity, dictionary) => {
  const statusValue = /^LEAD_STATUS_CHANGED:([A-Z_]+)$/.exec(activity.title || '')?.[1]

  if (!statusValue) return activity.title

  const statusLabel =
    dictionary.activity.leadStatuses?.[statusValue] ||
    statusValue
      .toLowerCase()
      .replaceAll('_', ' ')
      .replace(/\b\w/g, letter => letter.toUpperCase())

  return (dictionary.activity.leadStatusChanged || 'Lead status changed to {status}').replace('{status}', statusLabel)
}

const EmptyPanel = ({ icon, title }) => (
  <div className='rounded border border-dashed border-divider p-10 text-center'>
    <i className={`${icon} text-5xl text-textDisabled`} />
    <Typography className='mt-3' color='text.secondary'>
      {title}
    </Typography>
  </div>
)

const Info = ({ label, children }) => (
  <div className='min-is-0 rounded-xl border border-divider/70 bg-backgroundPaper px-3 py-2.5 sm:px-3.5 sm:py-3'>
    <Typography variant='caption' color='text.secondary' className='block text-[11px] font-semibold uppercase tracking-wide'>
      {label}
    </Typography>
    <Typography className='mt-1 break-words text-sm font-medium leading-6 sm:text-[0.9375rem]' color='text.primary'>
      {children || '—'}
    </Typography>
  </div>
)

const ClientProfileModal = ({
  open,
  clientId,
  locale,
  currencyCode,
  dictionary,
  canUpdate,
  canLogActivity,
  detailPermissions,
  onClose,
  onEdit,
  onActivity
}) => {
  const { currentCurrency, formatCurrency } = useCurrency()
  const [tab, setTab] = useState('overview')
  const [client, setClient] = useState(null)
  const [loading, setLoading] = useState(false)
  const requestRef = useRef(null)

  const loadClient = useCallback(async () => {
    if (!clientId) return
    requestRef.current?.abort()
    const controller = new AbortController()

    requestRef.current = controller
    setLoading(true)

    try {
      const response = await fetch(`/api/crm/clients/${clientId}?locale=${locale}`, {
        cache: 'no-store',
        signal: controller.signal
      })

      const result = await response.json()

      if (!response.ok || !result.success) return toast.error(result.error || dictionary.messages.loadFailed)
      setClient(result.data)
    } catch (error) {
      if (error.name !== 'AbortError') toast.error(dictionary.messages.loadFailed)
    } finally {
      if (!controller.signal.aborted) setLoading(false)
    }
  }, [clientId, dictionary.messages.loadFailed, locale])

  useEffect(() => {
    if (open) {
      setTab('overview')
      loadClient()
    } else setClient(null)

    return () => requestRef.current?.abort()
  }, [loadClient, open])

  const closeModal = () => {
    requestRef.current?.abort()
    setLoading(false)
    onClose()
  }

  const invoicePaid =
    client?.invoices
      .filter(invoice => invoice.status.value === 'PAID')
      .reduce((sum, invoice) => sum + toFiniteNumber(invoice.amount_base), 0) || 0

  const invoicePending =
    client?.invoices
      .filter(invoice => invoice.status.value !== 'PAID')
      .reduce((sum, invoice) => sum + toFiniteNumber(invoice.amount_base), 0) || 0

  const invoicePaidUsd = sumBaseAtLockedRatesToUsd(
    client?.invoices?.filter(invoice => invoice.status.value === 'PAID') || []
  )

  const invoicePendingUsd = sumBaseAtLockedRatesToUsd(
    client?.invoices?.filter(invoice => invoice.status.value !== 'PAID') || []
  )

  const displayAggregate = (afn, usd) => formatCurrency(currentCurrency === 'USD' ? usd : afn, locale, currentCurrency)

  return (
    <Dialog
      open={open}
      onClose={closeModal}
      fullWidth
      maxWidth='lg'
      scroll='paper'
      transitionDuration={300}
      slotProps={{ paper: { className: 'flex max-h-[calc(100dvh-1.5rem)] flex-col rounded-2xl sm:max-h-[calc(100dvh-3rem)]' } }}
    >
      <div className='flex items-start justify-between gap-3 border-be border-divider px-4 py-4 sm:px-6 sm:py-5'>
        {client ? (
          <div className='flex min-w-0 items-center gap-3'>
            <UserAvatar user={{ name: client.company_name }} size={56} />
            <div className='min-w-0'>
              <div className='flex flex-wrap items-center gap-2'>
                <Typography variant='h5' className='truncate'>{client.company_name}</Typography>
                <Chip
                  size='small'
                  variant='tonal'
                  color={client.status === 'ACTIVE' ? 'success' : 'secondary'}
                  label={formatStatusLabel(client.status, dictionary.status[client.status])}
                />
              </div>
              <Typography color='text.secondary' className='truncate'>
                {client.primary_contact_name} · {client.email}
              </Typography>
            </div>
          </div>
        ) : (
          <Typography variant='h5'>{dictionary.detail.title}</Typography>
        )}
        <div className='flex shrink-0 gap-1'>
          {client && (canUpdate || canLogActivity) && (
            <>
              {canLogActivity && (
                <Tooltip title={dictionary.actions.activity}>
                  <IconButton aria-label={dictionary.actions.activity} onClick={() => onActivity(client)}>
                    <i className='tabler-activity' />
                  </IconButton>
                </Tooltip>
              )}
              {canUpdate && (
                <Tooltip title={dictionary.actions.edit}>
                  <IconButton aria-label={dictionary.actions.edit} onClick={() => onEdit(client)}>
                    <i className='tabler-edit' />
                  </IconButton>
                </Tooltip>
              )}
            </>
          )}
          <IconButton onClick={closeModal}>
            <i className='tabler-x' />
          </IconButton>
        </div>
      </div>
      <DialogContent dividers className='flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain bg-backgroundDefault/40 px-3 py-4 sm:px-6 sm:py-5'>
        {loading || !client ? (
          <div className='p-5'>
            <DetailSkeleton rows={6} />
          </div>
        ) : (
          <div className='flex flex-col gap-4 sm:gap-5'>
            <ResponsiveDetailTabs
              value={tab}
              onChange={setTab}
              tabs={[
                { value: 'overview', icon: <i className='tabler-address-book' />, label: dictionary.tabs.overview },
                (detailPermissions?.projects || detailPermissions?.contracts) && { value: 'relationships', icon: <i className='tabler-briefcase' />, label: dictionary.tabs.relationships },
                detailPermissions?.invoices && { value: 'finance', icon: <i className='tabler-receipt' />, label: dictionary.tabs.finance },
                detailPermissions?.activities && { value: 'activity', icon: <i className='tabler-history' />, label: dictionary.tabs.activity }
              ].filter(Boolean)}
            />
            <div className='flex-1'>
              {tab === 'overview' && (
                <div className='flex flex-col gap-4'>
                  <section className='grid grid-cols-1 gap-2.5 rounded-2xl border border-divider/70 bg-backgroundPaper p-3.5 shadow-sm sm:grid-cols-2 sm:gap-3 sm:p-5'>
                    <Info label={dictionary.fields.contact}>{client.primary_contact_name}</Info>
                    <Info label={dictionary.fields.email}>
                      <QuickContact email={client.email}>{client.email}</QuickContact>
                    </Info>
                    <Info label={dictionary.fields.phone}>
                      <PhoneNumber value={client.phone} />
                    </Info>
                    <Info label={dictionary.fields.tax}>{client.tax_id}</Info>
                    <Info label={dictionary.fields.address}>{client.address}</Info>
                    <Info label={dictionary.fields.created}>{formatDate(client.created_at, locale)}</Info>
                  </section>
                  <section className='rounded-2xl border border-divider/70 bg-backgroundPaper p-3.5 shadow-sm sm:p-5'>
                    <Typography variant='h6' className='mb-4'>
                      {dictionary.detail.manager}
                    </Typography>
                    {client.account_manager ? (
                      <div className='flex min-is-[220px] items-center gap-3'>
                        <UserAvatar user={client.account_manager} size={40} />
                        <div>
                          <Typography className='font-medium'>{client.account_manager.full_name}</Typography>
                          <Typography variant='body2' color='text.secondary'>
                            {client.account_manager.position} · {client.account_manager.email}
                          </Typography>
                        </div>
                      </div>
                    ) : (
                      <Typography color='text.secondary'>{dictionary.placeholders.manager}</Typography>
                    )}
                  </section>
                  {client.lead && (
                    <section className='rounded-2xl border border-divider/70 bg-backgroundPaper p-3.5 shadow-sm sm:p-5'>
                      <Typography variant='h6'>{dictionary.detail.leadOrigin}</Typography>
                      <Typography className='mt-2'>{client.lead.title}</Typography>
                      <Chip
                        className='mt-2'
                        size='small'
                        variant='tonal'
                        color='primary'
                        label={client.lead.source.label}
                      />
                    </section>
                  )}
                  {client.notes && (
                    <section className='rounded-2xl border border-divider/70 bg-backgroundPaper p-3.5 shadow-sm sm:p-5'>
                      <Typography variant='h6'>{dictionary.fields.notes}</Typography>
                      <Typography className='mt-2 whitespace-pre-line' color='text.secondary'>
                        {client.notes}
                      </Typography>
                    </section>
                  )}
                </div>
              )}
              {tab === 'relationships' && (
                <div className='flex flex-col gap-3 sm:gap-4'>
                  {detailPermissions?.projects && <section className='rounded-2xl border border-divider/70 bg-backgroundPaper p-3.5 shadow-sm sm:p-5'>
                    <Typography variant='h6' className='mb-3'>
                      {dictionary.detail.projects}
                    </Typography>
                    {client.projects.length ? (
                      <div className='flex flex-col gap-3'>
                        {client.projects.map(project => (
                          <div
                            key={project.id}
                            className='flex flex-wrap items-center justify-between gap-3 rounded-lg bg-backgroundPaper/70 p-4'
                          >
                            <div>
                              <Typography className='font-semibold'>{project.title}</Typography>
                              <Typography variant='body2' color='text.secondary'>
                                {project.project_code} · {formatDate(project.start_date, locale)} —{' '}
                                {formatDate(project.end_date, locale)}
                              </Typography>
                            </div>
                            <div className='text-end'>
                              <Chip size='small' variant='tonal' color='primary' label={project.status.label} />
                              <Typography className='mt-1 font-medium text-success'>
                                <DualCurrencyAmount
                                  amount={project.budget}
                                  amountBase={project.amount_base}
                                  currency={project.currency || currencyCode}
                                  exchangeRate={project.exchange_rate}
                                  locale={locale}
                                  className='items-end'
                                />
                              </Typography>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <EmptyPanel icon='tabler-briefcase-off' title={dictionary.empty.projects} />
                    )}
                  </section>}
                  {detailPermissions?.contracts && <section className='rounded-2xl border border-divider/70 bg-backgroundPaper p-3.5 shadow-sm sm:p-5'>
                    <Typography variant='h6' className='mb-3'>
                      {dictionary.detail.contracts}
                    </Typography>
                    {client.contracts.length ? (
                      <div className='flex flex-col gap-3'>
                        {client.contracts.map(contract => (
                          <div
                            key={contract.id}
                            className='flex flex-wrap items-center justify-between gap-3 rounded-lg bg-backgroundPaper/70 p-4'
                          >
                            <div>
                              <Typography className='font-semibold'>{contract.title}</Typography>
                              <Typography variant='body2' color='text.secondary'>
                                {contract.contract_number} · {formatDate(contract.start_date, locale)} —{' '}
                                {formatDate(contract.end_date, locale)}
                              </Typography>
                            </div>
                            <div className='text-end'>
                              <Chip size='small' variant='tonal' color='info' label={contract.status.label} />
                              <Typography className='mt-1 font-medium'>
                                <DualCurrencyAmount
                                  amount={contract.total_amount}
                                  amountBase={contract.amount_base}
                                  currency={contract.currency || currencyCode}
                                  exchangeRate={contract.exchange_rate}
                                  locale={locale}
                                  className='items-end'
                                />
                              </Typography>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <EmptyPanel icon='tabler-file-off' title={dictionary.empty.contracts} />
                    )}
                  </section>}
                </div>
              )}
              {tab === 'finance' && (
                <div className='flex flex-col gap-4 rounded-2xl border border-divider/70 bg-backgroundPaper p-3.5 shadow-sm sm:p-5'>
                  <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
                    <div className='rounded bg-successLighter p-4'>
                      <Typography color='success.main'>{dictionary.detail.paidRevenue}</Typography>
                      <Typography variant='h5' className='mt-1 text-success'>
                        {displayAggregate(invoicePaid, invoicePaidUsd)}
                      </Typography>
                    </div>
                    <div className='rounded bg-errorLighter p-4'>
                      <Typography color='warning.main'>{dictionary.detail.pendingInvoices}</Typography>
                      <Typography variant='h5' className='mt-1 text-warning'>
                        {displayAggregate(invoicePending, invoicePendingUsd)}
                      </Typography>
                    </div>
                  </div>
                  {client.invoices.length ? (
                    <ResponsiveDataTable
                      mobileRows={client.invoices}
                      getMobileRowId={invoice => invoice.id}
                      renderMobilePrimary={invoice => (
                        <Typography className='font-semibold'>{invoice.invoice_number}</Typography>
                      )}
                      renderMobileStatus={invoice => (
                        <Chip
                          size='small'
                          variant='tonal'
                          color={invoice.status.value === 'PAID' ? 'success' : 'warning'}
                          label={invoice.status.label}
                        />
                      )}
                      mobileMetadata={[
                        {
                          id: 'dueDate',
                          label: dictionary.detail.dueDate,
                          render: invoice => formatDate(invoice.due_date, locale)
                        },
                        {
                          id: 'amount',
                          label: dictionary.detail.amount,
                          render: invoice => (
                            <DualCurrencyAmount
                              amount={invoice.amount}
                              amountBase={invoice.amount_base}
                              currency={invoice.currency || currencyCode}
                              exchangeRate={invoice.exchange_rate}
                              locale={locale}
                            />
                          )
                        }
                      ]}
                    >
                      <div className='no-scrollbar overflow-x-auto scroll-smooth rounded'>
                        <table className='w-full'>
                          <thead>
                            <tr className='bg-actionHover'>
                              <th className='p-3 text-start'>{dictionary.detail.invoice}</th>
                              <th className='p-3 text-start'>{dictionary.table.status}</th>
                              <th className='p-3 text-start'>{dictionary.detail.dueDate}</th>
                              <th className='p-3 text-end'>{dictionary.detail.amount}</th>
                            </tr>
                          </thead>
                          <tbody>
                            {client.invoices.map(invoice => (
                              <tr key={invoice.id} className='transition-colors hover:bg-actionHover'>
                                <td className='p-3 font-medium'>{invoice.invoice_number}</td>
                                <td className='p-3'>
                                  <Chip
                                    size='small'
                                    variant='tonal'
                                    color={invoice.status.value === 'PAID' ? 'success' : 'warning'}
                                    label={invoice.status.label}
                                  />
                                </td>
                                <td className='p-3'>{formatDate(invoice.due_date, locale)}</td>
                                <td className='p-3 text-end font-semibold'>
                                  <DualCurrencyAmount
                                    amount={invoice.amount}
                                    amountBase={invoice.amount_base}
                                    currency={invoice.currency || currencyCode}
                                    exchangeRate={invoice.exchange_rate}
                                    locale={locale}
                                    className='items-end'
                                  />
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </ResponsiveDataTable>
                  ) : (
                    <EmptyPanel icon='tabler-receipt-off' title={dictionary.empty.invoices} />
                  )}
                </div>
              )}
              {tab === 'activity' && (
                <div className='rounded-2xl border border-divider/70 bg-backgroundPaper p-3.5 shadow-sm sm:p-5'>
                  {client.activities.length ? (
                    <div className='flex flex-col md:gap-4 gap-2'>
                      {client.activities.map(activity => (
                        <div key={activity.id} className='flex gap-3 border-bs-2 border-primary/20 ps-4 pt-4'>
                          <span className='flex size-10 shrink-0 items-center justify-center rounded-full bg-primaryLighter text-primary'>
                            <i className='tabler-activity' />
                          </span>
                          <div className=''>
                            <div className='flex flex-wrap items-center gap-2'>
                              <Typography className='font-semibold'>{activityTitle(activity, dictionary)}</Typography>
                              <Chip
                                size='small'
                                variant='tonal'
                                color='primary'
                                label={dictionary.activity.types[activity.activity_type] || activity.activity_type}
                              />
                              <Chip
                                size='small'
                                variant='tonal'
                                color={activity.is_completed ? 'success' : 'warning'}
                                label={activity.is_completed ? dictionary.activity.completed : dictionary.activity.pending}
                              />
                            </div>
                            <Typography variant='body2' color='text.secondary'>
                              <bdi dir='auto'>{activity.staff?.full_name || '—'}</bdi> <span aria-hidden='true'>·</span>{' '}
                              <bdi dir='ltr'>{formatDate(activity.activity_date, locale)}</bdi>
                            </Typography>
                            {activity.description && (
                              <Typography className='mt-2 whitespace-pre-line'>{activity.description}</Typography>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <EmptyPanel icon='tabler-history-off' title={dictionary.empty.activities} />
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </DialogContent>
      <div className='border-bs border-divider p-3 text-end sm:p-4'>
        <Button variant='tonal' color='secondary' onClick={onClose}>
          {dictionary.actions.close}
        </Button>
      </div>
    </Dialog>
  )
}

export default ClientProfileModal
