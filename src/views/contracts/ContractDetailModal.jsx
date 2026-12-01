'use client'

import { useEffect, useState } from 'react'

import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Chip from '@mui/material/Chip'
import Dialog from '@mui/material/Dialog'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'

import { getContractDetail } from '@/actions/contracts'
import QuickContact from '@/components/common/QuickContact'
import UserAvatar from '@/components/common/UserAvatar'
import DualCurrencyAmount from '@/components/currency/DualCurrencyAmount'
import DetailSkeleton from '@/components/dialogs/DetailSkeleton'
import ResponsiveDetailTabs from '@/components/tabs/ResponsiveDetailTabs'
import { formatAfghanDateTime, formatDisplayDate } from '@/utils/afghanDate'
import { formatContractDuration } from '@/utils/contractDuration'
import { formatCurrency } from '@/utils/formatCurrency'
import { parseDatabaseContractMetadata } from '@/utils/databaseContractMetadata'
import { parseGraphicDesignContractMetadata } from '@/utils/graphicDesignContractMetadata'
import { parseWebsiteContractMetadata } from '@/utils/websiteContractMetadata'
import { hasAgencyServices } from '@/libs/appMode'
import { parseHostingContractMetadata } from '@/utils/hostingContractMetadata'

const STATUS_COLORS = {
  ACTIVE: 'success',
  DRAFT: 'secondary',
  PENDING: 'warning',
  PENDING_APPROVAL: 'warning',
  PENDING_SIGNATURE: 'info',
  EXPIRED: 'error',
  TERMINATED: 'error',
  CANCELLED: 'error'
}

const DetailItem = ({ label, value, valueClassName = '' }) => (
  <div className='min-is-0 rounded-xl border border-divider/70 bg-backgroundPaper px-3 py-2.5 sm:px-3.5 sm:py-3'>
    <Typography
      variant='caption'
      color='text.secondary'
      className='block text-[11px] font-semibold uppercase tracking-wide'
    >
      {label}
    </Typography>
    <Typography
      color='text.primary'
      className={`mt-1 break-words text-sm font-medium leading-6 sm:text-[0.9375rem] ${valueClassName}`}
    >
      {value || '—'}
    </Typography>
  </div>
)

const ContractDetailModal = ({
  open,
  contractId,
  locale,
  baseCurrency,
  dictionary,
  technicalDictionary = {},
  canUpdate,
  deliverableLabels = {},
  onClose,
  onEdit,
  refreshKey,
  contractContext = 'CUSTOMER'
}) => {
  const technical = technicalDictionary
  const [activeTab, setActiveTab] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [contract, setContract] = useState(null)

  useEffect(() => {
    if (!open || !contractId) return undefined
    let active = true

    const load = async () => {
      setLoading(true)
      setError('')
      const result = await getContractDetail(contractId, { locale, scope: contractContext })

      if (!active) return
      if (result.success) setContract(result.data)
      else setError(result.error || dictionary.messages.loadFailed)
      setLoading(false)
    }

    setActiveTab(0)
    load()

    return () => {
      active = false
    }
  }, [contractContext, contractId, dictionary.messages.loadFailed, locale, open, refreshKey])

  const remainingText =
    contract?.remaining_days < 0
      ? dictionary.remaining.expired.replace('{days}', Math.abs(contract?.remaining_days || 0))
      : dictionary.remaining.days.replace('{days}', contract?.remaining_days || 0)

  const isOther = contractContext === 'OTHERS' || contract?.contract_type?.category === 'CONTRACT_TYPE_OTHER'
  const partyName = isOther ? contract?.vendor?.company_name : contract?.client?.company_name

  const websiteMetadata =
    contract?.service_type?.value === 'WEBSITE_DEVELOPMENT'
      ? parseWebsiteContractMetadata(contract.service_metadata)
      : null

  const hostingMetadata =
    contract?.service_type?.value === 'HOSTING_DOMAIN' ? parseHostingContractMetadata(contract.service_metadata) : null

  const graphicDesignMetadata =
    contract?.service_type?.value === 'GRAPHIC_DESIGN'
      ? parseGraphicDesignContractMetadata(contract.service_metadata)
      : null

  const databaseMetadata =
    contract?.service_type?.value === 'DATABASE' ? parseDatabaseContractMetadata(contract.service_metadata) : null

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth='lg'
      slotProps={{
        paper: { className: 'flex max-h-[calc(100dvh-1.5rem)] flex-col rounded-2xl sm:max-h-[calc(100dvh-3rem)]' }
      }}
    >
      <DialogTitle className='flex items-start justify-between gap-3 px-4 py-4 sm:px-6 sm:py-5'>
        <div className='min-is-0'>
          <div className='min-is-0'>
            <div className='flex flex-wrap items-center gap-2'>
              <Typography variant='h5' className='truncate'>
                {contract?.title || dictionary.detail.title}
              </Typography>
            </div>
            <Typography color='text.secondary'>
              {contract ? `${contract.contract_number} · ${partyName || contract.title}` : dictionary.common.loading}
            </Typography>
          </div>
        </div>
        <IconButton onClick={onClose}>
          <i className='tabler-x' />
        </IconButton>
      </DialogTitle>
      <DialogContent
        dividers
        className='min-h-0 flex-1 overflow-y-auto overscroll-contain bg-backgroundDefault/40 px-3 py-4 sm:px-6 sm:py-5'
      >
        {loading ? (
          <DetailSkeleton />
        ) : error ? (
          <Alert severity='error'>{error}</Alert>
        ) : contract ? (
          <div className='flex flex-col gap-4 sm:gap-5'>
            <div className='flex items-start justify-between gap-3 rounded-2xl border border-divider/70 bg-backgroundPaper p-4 shadow-sm sm:p-5'>
              <div className='flex min-is-0 flex-1 items-center gap-3'>
                <UserAvatar user={{ name: partyName || contract.title }} size={64} />
                <div className='min-is-0'>
                  <Typography variant='h5' className='truncate font-semibold sm:text-2xl'>
                    {contract.title}
                  </Typography>
                  <Typography variant='body2' color='text.secondary' className='mt-0.5 truncate'>
                    {contract.contract_number} · {partyName}
                  </Typography>
                  <div className='mt-2 flex flex-wrap gap-2'>
                    <Chip
                      size='small'
                      variant='tonal'
                      color={STATUS_COLORS[contract.status.value] || 'default'}
                      label={contract.status.label}
                    />
                    <Chip size='small' variant='tonal' color='primary' label={remainingText} />
                  </div>
                </div>
              </div>
              {canUpdate && (
                <div className='flex shrink-0 items-start'>
                  <Button
                    size='small'
                    variant='tonal'
                    startIcon={<i className='tabler-edit' />}
                    onClick={() => onEdit(contract)}
                    className='detail-dialog-action'
                  >
                    {dictionary.actions.edit}
                  </Button>
                </div>
              )}
            </div>
            <ResponsiveDetailTabs
              value={activeTab}
              onChange={setActiveTab}
              tabs={[
                { value: 0, icon: <i className='tabler-file-description' />, label: dictionary.detail.overview },
                { value: 1, icon: <i className='tabler-file-certificate' />, label: dictionary.detail.agreement },
                {
                  value: 2,
                  icon: <i className='tabler-bell' />,
                  label: `${dictionary.detail.notifications} (${contract.notifications.length})`
                }
              ]}
            />
            {activeTab === 0 ? (
              <div className='flex flex-col gap-5'>
                <Card className='rounded-2xl border border-divider/70 bg-backgroundPaper shadow-sm'>
                  <CardContent className='p-3.5 sm:p-5'>
                    <div className='mb-4 flex items-center gap-3'>
                      <span className='flex size-10 items-center justify-center rounded bg-primaryLighter text-primary'>
                        <i className='tabler-cash text-xl' />
                      </span>
                      <Typography variant='h6'>{dictionary.detail.financial}</Typography>
                    </div>
                    <div className='grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3 lg:grid-cols-3'>
                      <DetailItem
                        label={dictionary.detail.transactionAmount}
                        value={
                          <DualCurrencyAmount
                            amount={contract.total_amount}
                            amountBase={contract.amount_base}
                            currency={contract.currency}
                            exchangeRate={contract.exchange_rate}
                            locale={locale}
                          />
                        }
                        valueClassName='font-semibold text-primary'
                      />
                      <DetailItem
                        label={dictionary.detail.baseAmount.replace('{currency}', baseCurrency)}
                        value={formatCurrency(contract.amount_base, locale, baseCurrency)}
                        valueClassName='font-semibold text-success'
                      />
                      <DetailItem label={dictionary.fields.currency} value={contract.currency} />
                      <DetailItem label={dictionary.fields.exchangeRate} value={contract.exchange_rate} />
                      <DetailItem
                        label={dictionary.fields.startDate}
                        value={formatDisplayDate(contract.start_date, locale)}
                      />
                      <DetailItem
                        label={dictionary.fields.endDate}
                        value={formatDisplayDate(contract.end_date, locale)}
                      />
                      <DetailItem label={dictionary.table.remaining} value={remainingText} />
                      {!isOther && (
                        <DetailItem
                          label={dictionary.fields.duration}
                          value={formatContractDuration(contract.duration_option, contract.contract_duration)}
                        />
                      )}
                      <DetailItem
                        label={isOther ? dictionary.fields.internalOwner : dictionary.fields.manager}
                        value={contract.account_manager?.full_name}
                      />
                      {isOther && (
                        <DetailItem
                          label={dictionary.fields.internalOwnerPosition}
                          value={contract.account_manager?.position}
                        />
                      )}
                    </div>
                  </CardContent>
                </Card>
                {websiteMetadata && (
                  <Card className='rounded-2xl border border-divider/70 bg-backgroundPaper shadow-sm'>
                    <CardContent className='p-3.5 sm:p-5'>
                      <div className='mb-4 flex items-center gap-3'>
                        <span className='flex size-10 items-center justify-center rounded bg-primaryLighter text-primary'>
                          <i className='tabler-world-code text-xl' />
                        </span>
                        <Typography variant='h6'>{technical.websiteScope || 'Website details'}</Typography>
                      </div>
                      <div className='grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3 lg:grid-cols-3'>
                        <DetailItem label={technical.domain || 'Domain'} value={websiteMetadata.domain} />
                        <DetailItem label={technical.host || 'Host'} value={websiteMetadata.host} />
                        <DetailItem label={technical.pages || 'Pages'} value={websiteMetadata.pageCount} />
                        <DetailItem
                          label={technical.technologies || 'Technologies'}
                          value={websiteMetadata.technologies.join(', ')}
                        />
                        <DetailItem
                          label={technical.languages || 'Languages'}
                          value={websiteMetadata.languages.join(', ')}
                        />
                      </div>
                    </CardContent>
                  </Card>
                )}
                {hostingMetadata && (
                  <Card className='rounded-2xl border border-divider/70 bg-backgroundPaper shadow-sm'>
                    <CardContent className='p-3.5 sm:p-5'>
                      <div className='mb-4 flex items-center gap-3'>
                        <span className='flex size-10 items-center justify-center rounded bg-primaryLighter text-primary'>
                          <i className='tabler-server text-xl' />
                        </span>
                        <Typography variant='h6'>Hosting & domain details</Typography>
                      </div>
                      <div className='grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3 lg:grid-cols-3'>
                        <DetailItem
                          label='Hosting included'
                          value={hostingMetadata.includeHosting ? dictionary.common.yes : dictionary.common.no}
                        />
                        <DetailItem
                          label='Domains included'
                          value={hostingMetadata.includeDomain ? dictionary.common.yes : dictionary.common.no}
                        />
                        <DetailItem
                          label='Extension fee'
                          value={hostingMetadata.extendFee ? `${hostingMetadata.extendFee} ${contract.currency}` : null}
                        />
                        <DetailItem
                          label='Hosting plans'
                          value={hostingMetadata.hostingItems
                            .map(item => `${item.planId} × ${item.quantity}`)
                            .join(', ')}
                        />
                        <DetailItem
                          label='Storage / email'
                          value={hostingMetadata.hostingItems
                            .map(item => `${item.storageGb} GB / ${item.emailAccounts} emails`)
                            .join(', ')}
                        />
                        <DetailItem
                          label='Domains'
                          value={hostingMetadata.domainItems
                            .map(item => `${item.domainName}${item.tld} × ${item.quantity}`)
                            .join(', ')}
                        />
                        {hostingMetadata.note && <DetailItem label='Notes' value={hostingMetadata.note} />}
                      </div>
                    </CardContent>
                  </Card>
                )}
                {hostingMetadata && (contract.previous_contract || contract.renewed_contract) && (
                  <Card className='rounded-2xl border border-divider/70 bg-backgroundPaper shadow-sm'>
                    <CardContent className='p-3.5 sm:p-5'>
                      <div className='mb-4 flex items-center gap-3'>
                        <span className='flex size-10 items-center justify-center rounded bg-infoLighter text-info'>
                          <i className='tabler-git-branch text-xl' />
                        </span>
                        <Typography variant='h6'>{dictionary.detail.renewalHistory || 'Renewal history'}</Typography>
                      </div>
                      <div className='grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3'>
                        {contract.previous_contract && (
                          <DetailItem
                            label={dictionary.detail.previousTerm || 'Previous term'}
                            value={`${contract.previous_contract.contract_number} · ${formatDisplayDate(contract.previous_contract.start_date, locale)} – ${formatDisplayDate(contract.previous_contract.end_date, locale)}`}
                          />
                        )}
                        {contract.renewed_contract && (
                          <DetailItem
                            label={dictionary.detail.renewedTerm || 'Renewed term'}
                            value={`${contract.renewed_contract.contract_number} · ${formatDisplayDate(contract.renewed_contract.start_date, locale)} – ${formatDisplayDate(contract.renewed_contract.end_date, locale)}`}
                          />
                        )}
                      </div>
                    </CardContent>
                  </Card>
                )}
                {graphicDesignMetadata && (
                  <Card className='rounded-2xl border border-divider/70 bg-backgroundPaper shadow-sm'>
                    <CardContent className='p-3.5 sm:p-5'>
                      <div className='mb-4 flex items-center gap-3'>
                        <span className='flex size-10 items-center justify-center rounded bg-primaryLighter text-primary'>
                          <i className='tabler-palette text-xl' />
                        </span>
                        <Typography variant='h6'>{technical.description || 'Graphic design details'}</Typography>
                      </div>
                      <div className='grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3 lg:grid-cols-3'>
                        <DetailItem
                          label={technical.deliverablesSection || 'Deliverables'}
                          value={graphicDesignMetadata.designItems
                            .map(
                              item =>
                                `${deliverableLabels[item.deliverableId] || item.deliverableId} × ${item.quantity}`
                            )
                            .join(', ')}
                        />
                        <DetailItem
                          label={technical.designTools || 'Design tools'}
                          value={graphicDesignMetadata.designTools.join(', ')}
                        />
                        {graphicDesignMetadata.note && <DetailItem label='Notes' value={graphicDesignMetadata.note} />}
                      </div>
                    </CardContent>
                  </Card>
                )}
                {databaseMetadata && (
                  <Card className='rounded-2xl border border-divider/70 bg-backgroundPaper shadow-sm'>
                    <CardContent className='p-3.5 sm:p-5'>
                      <div className='mb-4 flex items-center gap-3'>
                        <span className='flex size-10 items-center justify-center rounded bg-primaryLighter text-primary'>
                          <i className='tabler-database text-xl' />
                        </span>
                        <Typography variant='h6'>{technical.websiteScope || 'Database details'}</Typography>
                      </div>
                      <div className='grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3 lg:grid-cols-3'>
                        <DetailItem
                          label={technical.technologies || 'Technologies'}
                          value={databaseMetadata.technologies.join(', ')}
                        />
                        <DetailItem label={technical.pages || 'Number of Pages'} value={databaseMetadata.pageCount} />
                        <DetailItem
                          label={technical.languages || 'Languages'}
                          value={databaseMetadata.languages.join(', ')}
                        />
                        <DetailItem label={technical.host || 'Hosting'} value={databaseMetadata.host} />
                        <DetailItem label={technical.domain || 'Domain'} value={databaseMetadata.domain} />
                      </div>
                    </CardContent>
                  </Card>
                )}
                <Card className='rounded-2xl border border-divider/70 bg-backgroundPaper shadow-sm'>
                  <CardContent className='p-3.5 sm:p-5'>
                    <div className='mb-4 flex items-center gap-3'>
                      <span className='flex size-10 items-center justify-center rounded bg-infoLighter text-info'>
                        <i className='tabler-users text-xl' />
                      </span>
                      <Typography variant='h6'>{dictionary.detail.contacts}</Typography>
                    </div>
                    <div className='grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3 lg:grid-cols-3'>
                      <DetailItem
                        label={isOther ? dictionary.fields.vendorName : dictionary.fields.client}
                        value={isOther ? contract.vendor?.company_name : contract.client?.company_name}
                      />
                      <DetailItem
                        label={isOther ? dictionary.fields.vendorRepresentative : dictionary.detail.clientContact}
                        value={isOther ? contract.vendor?.contact_name : contract.client?.primary_contact_name}
                      />
                      <DetailItem
                        label={isOther ? dictionary.fields.vendorEmail : dictionary.fields.email}
                        value={
                          <QuickContact email={isOther ? contract.vendor?.email : contract.client?.email}>
                            {isOther ? contract.vendor?.email : contract.client?.email}
                          </QuickContact>
                        }
                      />
                      {isOther && (
                        <DetailItem
                          label={dictionary.fields.vendorPhone}
                          value={<QuickContact phone={contract.vendor?.phone}>{contract.vendor?.phone}</QuickContact>}
                        />
                      )}
                      {isOther && (
                        <DetailItem label={dictionary.fields.vendorAddress} value={contract.vendor?.address} />
                      )}
                      <DetailItem
                        label={hasAgencyServices() ? dictionary.fields.serviceType : dictionary.fields.contractType}
                        value={contract.contract_type.label}
                      />
                      <DetailItem
                        label={dictionary.fields.template || 'Contract Template'}
                        value={contract.template?.label}
                      />
                      <DetailItem label={dictionary.fields.country} value={contract.country?.label} />
                      {!isOther && <DetailItem label={dictionary.fields.level} value={contract.level?.label} />}
                      <DetailItem
                        label={isOther ? dictionary.fields.internalOwnerContact : dictionary.detail.managerContact}
                        value={
                          contract.account_manager?.email ? (
                            <QuickContact email={contract.account_manager.email}>
                              {contract.account_manager.email}
                            </QuickContact>
                          ) : (
                            <QuickContact phone={contract.account_manager?.phone}>
                              {contract.account_manager?.phone}
                            </QuickContact>
                          )
                        }
                      />
                      <DetailItem
                        label={dictionary.detail.createdAt}
                        value={formatDisplayDate(contract.created_at, locale)}
                      />
                      <DetailItem
                        label={dictionary.detail.createdBy || 'Created by'}
                        value={contract.created_by_user?.name}
                      />
                    </div>
                  </CardContent>
                </Card>
              </div>
            ) : activeTab === 1 ? (
              <Card className='bg-actionHover shadow-none'>
                <CardContent className='p-4'>
                  <div className='mb-4 flex flex-wrap items-center justify-between gap-3'>
                    <div className='flex items-center gap-3'>
                      <span className='flex size-10 items-center justify-center rounded bg-primaryLighter text-primary'>
                        <i className='tabler-file-certificate text-xl' />
                      </span>
                      <div>
                        <Typography variant='h6'>{dictionary.detail.agreementTerms}</Typography>
                        <Typography variant='body2' color='text.secondary'>
                          {contract.template?.label || dictionary.detail.savedSnapshot}
                        </Typography>
                      </div>
                    </div>
                    {contract.template && (
                      <Chip size='small' variant='tonal' color='primary' label={contract.template.label} />
                    )}
                  </div>
                  <div
                    className='policy-document-preview rounded border border-divider bg-backgroundPaper p-6'
                    dangerouslySetInnerHTML={{
                      __html: contract.content_html || `<p>${dictionary.detail.noAgreementTemplate}</p>`
                    }}
                  />
                </CardContent>
              </Card>
            ) : contract.notifications.length === 0 ? (
              <div className='flex min-bs-[300px] flex-col items-center justify-center text-center'>
                <i className='tabler-mail-off mb-3 text-4xl text-textDisabled' />
                <Typography variant='h6'>{dictionary.detail.noNotifications}</Typography>
                <Typography color='text.secondary'>{dictionary.detail.noNotificationsDescription}</Typography>
              </div>
            ) : (
              <div className='grid grid-cols-1 gap-4 md:grid-cols-2'>
                {contract.notifications.map(notification => (
                  <div
                    key={notification.id}
                    className='flex min-w-0 flex-col gap-3 rounded-xl bg-actionHover p-4 transition-colors hover:bg-backgroundPaper/70'
                  >
                    <div className='flex items-start justify-between gap-3'>
                      <span className='flex size-10 shrink-0 items-center justify-center rounded-full bg-successLighter text-success'>
                        <i className='tabler-mail-check' />
                      </span>
                      <Chip
                        size='small'
                        variant='tonal'
                        color={notification.status === 'SENT' ? 'success' : 'error'}
                        label={notification.status}
                      />
                    </div>
                    <div className='min-w-0'>
                      <Typography className='break-words font-semibold'>
                        {dictionary.reminders[notification.reminder_type] || notification.reminder_type}
                      </Typography>
                      <Typography variant='body2' color='text.secondary' className='mt-1 break-words'>
                        {notification.recipient_email}
                      </Typography>
                      <Typography variant='caption' color='text.secondary' className='mt-2 block'>
                        {formatAfghanDateTime(notification.sent_at, locale, { dateStyle: 'medium' })}
                      </Typography>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

export default ContractDetailModal
