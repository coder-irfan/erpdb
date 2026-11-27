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
import { toast } from 'sonner'

import { deleteStaffDocument, getStaffById } from '@/actions/hrm/staff'
import ConfirmationDeleteModal from '@/components/dialogs/ConfirmationDeleteModal'
import { getStaffContractById } from '@/actions/hrm/contracts'
import QuickContact from '@/components/common/QuickContact'
import DualCurrencyAmount from '@/components/currency/DualCurrencyAmount'
import UserAvatar from '@/components/common/UserAvatar'
import DetailSkeleton from '@/components/dialogs/DetailSkeleton'
import ResponsiveDetailTabs from '@/components/tabs/ResponsiveDetailTabs'
import TableEmptyStateRow from '@/components/table/TableEmptyStateRow'
import { formatDisplayDate } from '@/utils/afghanDate'
import { formatCurrency } from '@/utils/formatCurrency'
import { formatStatusLabel } from '@/utils/formatStatusLabel'

import StaffAttendanceHistory from './StaffAttendanceHistory'
import StaffDocumentsDialog from './StaffDocumentsDialog'
import StaffContractPrintModal from '../contracts/StaffContractPrintModal'

import tableStyles from '@core/styles/table.module.css'

const STAFF_STATUS_COLORS = { ACTIVE: 'success', INACTIVE: 'secondary', TERMINATED: 'error' }
const localeMap = { en: 'en-US', fa: 'fa-AF', ps: 'ps-AF' }

const formatDate = (value, locale) => {
  if (!value) return '—'

  return formatDisplayDate(value, locale)
}

const DetailItem = ({ label, value }) => (
  <div className='min-is-0 rounded-xl border border-divider/70 bg-backgroundPaper px-3 py-2.5 sm:px-3.5 sm:py-3'>
    <Typography
      variant='caption'
      color='text.secondary'
      className='block text-[11px] font-semibold uppercase tracking-wide'
    >
      {label}
    </Typography>
    <Typography color='text.primary' className='mt-1 break-words text-sm font-medium leading-6 sm:text-[0.9375rem]'>
      {value || '—'}
    </Typography>
  </div>
)

const annualLeaveValue = (days, used, usedLabel) => (
  <>
    {days ?? 'â€”'}{' '}
    <Typography component='span' variant='caption' color='text.secondary' className='text-xs font-normal'>
      ({usedLabel.replace('{count}', String(used ?? 0))})
    </Typography>
  </>
)

const formatDocumentSize = (size, locale) => {
  if (!Number.isFinite(Number(size))) return ''
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toLocaleString(locale, { maximumFractionDigits: 1 })} KB`

  return `${(size / (1024 * 1024)).toLocaleString(locale, { maximumFractionDigits: 1 })} MB`
}

const documentIcon = document => {
  if (document.mime_type?.startsWith('image/')) return 'tabler-photo'
  if (document.mime_type === 'application/pdf') return 'tabler-file-type-pdf'
  if (document.mime_type?.includes('wordprocessingml')) return 'tabler-file-type-docx'
  if (document.mime_type === 'text/plain') return 'tabler-file-text'

  return 'tabler-file'
}

const StaffDetailModal = ({
  open,
  staffId,
  locale,
  dictionary,
  contractDictionary,
  detailPermissions,
  canDelete,
  onAssignContract,
  onRehire,
  onDelete,
  onExited,
  onClose
}) => {
  const [staff, setStaff] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [activeTab, setActiveTab] = useState('profile')
  const [printingContract, setPrintingContract] = useState(null)
  const [printLoadingId, setPrintLoadingId] = useState(null)
  const [documentsOpen, setDocumentsOpen] = useState(false)
  const [documentToDelete, setDocumentToDelete] = useState(null)

  useEffect(() => {
    if (!open || !staffId) return undefined

    let active = true

    setActiveTab('profile')

    const loadStaff = async () => {
      setLoading(true)
      setError('')

      try {
        const result = await getStaffById(staffId, { locale })

        if (!active) return

        if (result.success) setStaff(result.data)
        else setError(result.error)
      } catch {
        if (active) setError(dictionary.messages.loadFailed)
      } finally {
        if (active) setLoading(false)
      }
    }

    loadStaff()

    return () => {
      active = false
    }
  }, [dictionary.messages.loadFailed, locale, open, staffId])

  const closeModal = () => onClose()

  const printContract = async contractId => {
    setPrintLoadingId(contractId)

    try {
      const result = await getStaffContractById(contractId, { locale, intent: 'print' })

      if (result.success) setPrintingContract(result.data)
      else toast.error(result.error || dictionary.messages.loadFailed)
    } catch {
      toast.error(dictionary.messages.loadFailed)
    } finally {
      setPrintLoadingId(null)
    }
  }

  const activeContract = staff?.contracts?.find(contract => contract.status?.value === 'ACTIVE')

  const deleteDocument = async () => {
    if (!staff || !documentToDelete) return { success: false }

    const result = await deleteStaffDocument(staff.id, documentToDelete.id, { locale })

    if (result.success) {
      toast.success(result.message || dictionary.documents.deleted)
      setStaff(current => ({
        ...current,
        documents: current.documents.filter(document => document.id !== documentToDelete.id)
      }))
      setDocumentToDelete(null)
    }

    return result
  }

  return (
    <Dialog
      open={open}
      onClose={closeModal}
      fullWidth
      maxWidth='lg'
      slotProps={{
        transition: { onExited },
        paper: {
          className: 'm-1 flex max-h-[calc(100dvh-8px)] flex-col rounded-2xl sm:m-6 sm:max-h-[calc(100dvh-3rem)]'
        }
      }}
    >
      <DialogTitle className='flex items-start justify-between gap-3 px-4 py-4 sm:px-6 sm:py-5'>
        <div className='min-is-0'>
          <Typography variant='h6' className='font-semibold'>
            {dictionary.details.title}
          </Typography>
          <Typography variant='body2' color='text.secondary' className='mt-0.5'>
            {dictionary.details.description}
          </Typography>
        </div>
        <IconButton onClick={closeModal} aria-label={dictionary.actions.close}>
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
        ) : staff ? (
          <div className='flex flex-col gap-4 sm:gap-5'>
            <div className='flex items-start justify-between gap-3 rounded-2xl border border-divider/70 bg-backgroundPaper p-4 shadow-sm sm:p-5'>
              <div className='flex min-is-0 flex-1 items-center gap-3'>
                <UserAvatar user={{ ...staff, image: staff.user?.image }} size={72} />
                <div className='min-is-0'>
                  <Typography variant='h5' className='truncate font-semibold sm:text-2xl'>
                    {staff.full_name}
                  </Typography>
                  <Typography variant='body2' color='text.secondary' className='mt-0.5 truncate'>
                    {staff.position}
                  </Typography>
                  <div className='mt-2 flex flex-wrap gap-2'>
                    <Chip
                      size='small'
                      variant='tonal'
                      color={STAFF_STATUS_COLORS[staff.status] || 'default'}
                      label={formatStatusLabel(staff.status, dictionary.status[staff.status])}
                    />
                    {staff.user && (
                      <Chip size='small' variant='tonal' color='info' label={dictionary.details.linkedUser} />
                    )}
                  </div>
                </div>
              </div>
              {((canDelete && staff.can_delete) ||
                (staff.status === 'TERMINATED' && detailPermissions.assignContracts)) && (
                <div className='flex shrink-0 flex-wrap items-start justify-end gap-2'>
                  {staff.status === 'TERMINATED' && detailPermissions.assignContracts && (
                    <Button
                      size='small'
                      color='primary'
                      variant='tonal'
                      startIcon={<i className='tabler-user-plus' />}
                      onClick={() => onRehire?.(staff)}
                      className='detail-dialog-action !min-h-9 !px-3 !py-1.5 text-xs sm:!min-h-10 sm:!px-4 sm:text-sm'
                    >
                      {dictionary.details.rehire}
                    </Button>
                  )}
                  {canDelete && staff.can_delete && (
                    <Button
                      size='small'
                      color='error'
                      variant='tonal'
                      startIcon={<i className='tabler-trash' />}
                      onClick={() => onDelete?.(staff)}
                      className='detail-dialog-action !min-h-9 !px-3 !py-1.5 text-xs sm:!min-h-10 sm:!px-4 sm:text-sm'
                    >
                      {dictionary.actions.delete || 'Delete'}
                    </Button>
                  )}
                </div>
              )}
            </div>

            <ResponsiveDetailTabs
              value={activeTab}
              onChange={setActiveTab}
              tabs={[
                { value: 'profile', icon: <i className='tabler-user' />, label: dictionary.details.profileTab },
                detailPermissions.contracts && {
                  value: 'contracts',
                  icon: <i className='tabler-file-certificate' />,
                  label: `${dictionary.details.contracts} (${staff.contracts.length})`
                },
                detailPermissions.attendance && {
                  value: 'attendance',
                  icon: <i className='tabler-calendar-time' />,
                  label: dictionary.details.attendanceTab
                },
                detailPermissions.documents && {
                  value: 'documents',
                  icon: <i className='tabler-files' />,
                  label: `${dictionary.documents.tab} (${staff.documents.length})`
                }
              ].filter(Boolean)}
            />

            {activeTab === 'profile' ? (
              <div className='flex flex-col gap-3 sm:gap-4'>
                <section className='rounded-2xl border border-divider/70 bg-backgroundPaper p-3.5 shadow-sm sm:p-5'>
                  <Typography variant='subtitle1' className='mb-3 font-semibold sm:mb-4'>
                    {dictionary.sections.personal}
                  </Typography>
                  <div className='grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3 lg:grid-cols-3'>
                    {detailPermissions.privateIdentity && (
                      <DetailItem label={dictionary.fields.fatherName} value={staff.father_name} />
                    )}
                    <DetailItem
                      label={dictionary.fields.email}
                      value={<QuickContact email={staff.email}>{staff.email}</QuickContact>}
                    />
                    <DetailItem
                      label={dictionary.fields.phone}
                      value={<QuickContact phone={staff.phone}>{staff.phone}</QuickContact>}
                    />
                    {detailPermissions.privateIdentity && (
                      <>
                        <DetailItem label={dictionary.fields.tazkiraNo} value={staff.tazkira_no} />
                        <DetailItem label={dictionary.fields.address} value={staff.address} />
                        <DetailItem label={dictionary.fields.educations} value={staff.educations} />
                      </>
                    )}
                  </div>
                </section>
                <section className='rounded-2xl border border-divider/70 bg-backgroundPaper p-3.5 shadow-sm sm:p-5'>
                  <Typography variant='subtitle1' className='mb-3 font-semibold sm:mb-4'>
                    {dictionary.sections.employment}
                  </Typography>
                  <div className='grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3 lg:grid-cols-3'>
                    <DetailItem label={dictionary.fields.position} value={staff.position} />
                    {detailPermissions.salary && staff.compensation_type !== 'PROJECT_ONLY' && (
                      <DetailItem
                        label={dictionary.fields.salary}
                        value={
                          <DualCurrencyAmount
                            showConversion
                            amount={staff.salary}
                            amountBase={staff.amount_base}
                            currency={staff.salary_currency}
                            exchangeRate={staff.salary_exchange_rate}
                            locale={locale}
                          />
                        }
                      />
                    )}
                    {detailPermissions.salary && staff.compensation_type && staff.compensation_type !== 'FIXED' && (
                      <DetailItem
                        label={dictionary.fields.projectPay}
                        value={
                          staff.project_pay_type === 'PERCENTAGE' ? (
                            `${staff.project_pay_value}%`
                          ) : (
                            <DualCurrencyAmount
                              amount={staff.project_pay_value}
                              currency={staff.salary_currency}
                              exchangeRate={staff.salary_exchange_rate}
                              locale={locale}
                            />
                          )
                        }
                      />
                    )}
                    <DetailItem label={dictionary.fields.joinDate} value={formatDate(staff.join_date, locale)} />
                    {detailPermissions.employmentTerms && (
                      <DetailItem
                        label={contractDictionary.fields.annualLeaveDays}
                        value={
                          activeContract
                            ? annualLeaveValue(
                                activeContract.annual_leave_days,
                                activeContract.paid_leave_days_used,
                                contractDictionary.fields.leaveDaysUsed
                              )
                            : null
                        }
                      />
                    )}
                    <DetailItem label={dictionary.fields.systemUser} value={staff.user?.name || staff.user?.email} />
                    <DetailItem label={dictionary.details.createdAt} value={formatDate(staff.created_at, locale)} />
                  </div>
                </section>
                {detailPermissions.privateIdentity && (
                  <section className='rounded-2xl border border-divider/70 bg-backgroundPaper p-3.5 shadow-sm sm:p-5'>
                    <Typography variant='subtitle1' className='mb-3 font-semibold sm:mb-4'>
                      {dictionary.sections.guarantor}
                    </Typography>
                    <div className='grid grid-cols-1 gap-2.5 sm:grid-cols-3 sm:gap-3'>
                      <DetailItem label={dictionary.fields.guarantorName} value={staff.guarantor_name} />
                      <DetailItem
                        label={dictionary.fields.guarantorPhone}
                        value={<QuickContact phone={staff.guarantor_phone}>{staff.guarantor_phone}</QuickContact>}
                      />
                      <DetailItem label={dictionary.fields.guarantorLicense} value={staff.guarantor_license} />
                    </div>
                  </section>
                )}
              </div>
            ) : activeTab === 'documents' && detailPermissions.documents ? (
              <div className='flex flex-col gap-3 sm:gap-4'>
                <div className='flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-divider/70 bg-backgroundPaper p-3.5 shadow-sm sm:p-4'>
                  <div>
                    <Typography className='font-semibold'>{dictionary.documents.title}</Typography>
                    <Typography variant='body2' color='text.secondary' className='mt-0.5'>
                      {dictionary.documents.description}
                    </Typography>
                  </div>
                  {detailPermissions.manageDocuments && (
                    <Button
                      variant='contained'
                      size='small'
                      startIcon={<i className='tabler-paperclip' />}
                      onClick={() => setDocumentsOpen(true)}
                    >
                      {dictionary.documents.add}
                    </Button>
                  )}
                </div>
                {staff.documents.length ? (
                  <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
                    {staff.documents.map(document => (
                      <Card key={document.id} variant='outlined' className='rounded-2xl border-divider/70 shadow-sm'>
                        <CardContent className='p-3.5 sm:p-4'>
                          <div className='flex min-is-0 items-start gap-3'>
                            <div className='flex size-11 shrink-0 items-center justify-center rounded-xl bg-primaryLighter text-primary'>
                              <i className={`${documentIcon(document)} text-xl`} />
                            </div>
                            <div className='min-is-0 grow'>
                              <Typography className='truncate text-sm font-semibold' title={document.name}>
                                {document.name}
                              </Typography>
                              <Typography variant='caption' color='text.secondary' className='mt-0.5 block'>
                                {formatDocumentSize(document.file_size, locale)} ·{' '}
                                {new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(
                                  new Date(document.created_at)
                                )}
                              </Typography>
                            </div>
                          </div>
                          <div className='mt-3 flex justify-end gap-1 border-t border-divider pt-2'>
                            <Tooltip title={dictionary.documents.preview}>
                              <IconButton
                                component='a'
                                href={document.url}
                                target='_blank'
                                rel='noreferrer'
                                size='small'
                                aria-label={dictionary.documents.preview}
                              >
                                <i className='tabler-eye' />
                              </IconButton>
                            </Tooltip>
                            {detailPermissions.manageDocuments && (
                              <Tooltip title={dictionary.documents.delete}>
                                <IconButton
                                  size='small'
                                  color='error'
                                  aria-label={dictionary.documents.delete}
                                  onClick={() => setDocumentToDelete(document)}
                                >
                                  <i className='tabler-trash' />
                                </IconButton>
                              </Tooltip>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                ) : (
                  <div className='flex flex-col items-center rounded-2xl border border-dashed border-divider bg-backgroundPaper px-5 py-10 text-center'>
                    <i className='tabler-files mb-3 text-3xl text-textSecondary' />
                    <Typography className='font-semibold'>{dictionary.documents.emptyTitle}</Typography>
                    <Typography variant='body2' color='text.secondary' className='mt-1'>
                      {dictionary.documents.emptyDescription}
                    </Typography>
                  </div>
                )}
              </div>
            ) : activeTab === 'contracts' && detailPermissions.contracts && staff.contracts.length === 0 ? (
              <div className='overflow-hidden rounded-2xl border border-divider bg-backgroundPaper shadow-sm'>
                <table className={tableStyles.table}>
                  <tbody>
                    <TableEmptyStateRow
                      colSpan={1}
                      icon='tabler-file-certificate'
                      title={dictionary.details.noContractsTitle}
                      description={dictionary.details.noContracts}
                      actionLabel={detailPermissions.assignContracts ? dictionary.details.assignContract : null}
                      onAction={detailPermissions.assignContracts ? () => onAssignContract?.(staff) : null}
                    />
                  </tbody>
                </table>
              </div>
            ) : activeTab === 'contracts' && detailPermissions.contracts ? (
              <div className='flex flex-col gap-3 sm:gap-4'>
                {staff.contracts.map(contract => (
                  <Card key={contract.id} variant='outlined' className='w-full rounded-2xl border-divider/70 shadow-sm'>
                    <CardContent className='flex flex-col gap-4 p-3.5 sm:gap-5 sm:p-5'>
                      <div className='flex items-start justify-between gap-3'>
                        <div className='min-is-0'>
                          <Typography
                            variant='caption'
                            color='text.secondary'
                            className='font-semibold uppercase tracking-wide'
                          >
                            {dictionary.details.contractId || 'Contract ID'}
                          </Typography>
                          <Typography variant='subtitle1' className='mt-1 break-words font-semibold'>
                            {contract.contract_number}
                          </Typography>
                        </div>
                        <Chip
                          size='small'
                          variant='tonal'
                          color={STAFF_STATUS_COLORS[contract.status?.value] || 'default'}
                          label={contract.status?.label}
                        />
                      </div>
                      <div className='grid grid-cols-1 gap-2.5 border-y border-divider py-3.5 sm:grid-cols-2 sm:gap-3 sm:py-4 xl:grid-cols-4'>
                        <DetailItem label={dictionary.fields.position} value={contract.position || staff.position} />
                        <DetailItem
                          label={contractDictionary.fields.startDate}
                          value={formatDate(contract.start_date, locale)}
                        />
                        <DetailItem
                          label={contractDictionary.fields.endDate}
                          value={formatDate(contract.end_date, locale)}
                        />
                        {detailPermissions.contractCompensation && (
                          <DetailItem
                            label={contractDictionary.fields.baseSalary}
                            value={
                              <DualCurrencyAmount
                                showConversion
                                amount={contract.salary}
                                amountBase={contract.amount_base}
                                currency={contract.salary_currency}
                                exchangeRate={contract.salary_exchange_rate}
                                locale={locale}
                              />
                            }
                          />
                        )}
                      </div>
                      {detailPermissions.printContracts && (
                        <div className='flex justify-end'>
                          <Button
                            variant='tonal'
                            size='small'
                            startIcon={<i className='tabler-printer' />}
                            disabled={printLoadingId === contract.id}
                            onClick={() => printContract(contract.id)}
                          >
                            {dictionary.details.printContract}
                          </Button>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <StaffAttendanceHistory
                active={activeTab === 'attendance'}
                staffId={staff.id}
                locale={locale}
                dictionary={{ attendance: dictionary.details.attendance, messages: dictionary.messages }}
              />
            )}
          </div>
        ) : null}
      </DialogContent>
      <StaffContractPrintModal
        open={Boolean(printingContract)}
        contract={printingContract?.contract}
        setup={printingContract?.setup}
        locale={locale}
        dictionary={contractDictionary}
        onClose={() => setPrintingContract(null)}
      />
      <StaffDocumentsDialog
        open={documentsOpen}
        staff={staff}
        locale={locale}
        dictionary={dictionary.documents}
        canManage={detailPermissions.manageDocuments}
        onClose={() => setDocumentsOpen(false)}
        onDocumentsChanged={() => {
          if (staffId) {
            getStaffById(staffId, { locale }).then(result => {
              if (result.success) setStaff(result.data)
            })
          }
        }}
      />
      <ConfirmationDeleteModal
        open={Boolean(documentToDelete)}
        title={dictionary.documents.deleteTitle}
        description={dictionary.documents.deleteDescription}
        itemName={documentToDelete?.name}
        confirmText={dictionary.documents.delete}
        cancelText={dictionary.actions.cancel}
        locale={locale}
        onConfirm={deleteDocument}
        onClose={() => setDocumentToDelete(null)}
      />
    </Dialog>
  )
}

export default StaffDetailModal
