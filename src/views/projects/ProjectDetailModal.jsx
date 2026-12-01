'use client'

import { useEffect, useMemo, useState } from 'react'

import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Chip from '@mui/material/Chip'
import Dialog from '@mui/material/Dialog'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import IconButton from '@mui/material/IconButton'
import LinearProgress from '@mui/material/LinearProgress'
import MenuItem from '@mui/material/MenuItem'
import Typography from '@mui/material/Typography'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import { assignProjectMember, getProjectDetail, removeProjectMember, updateProjectContract } from '@/actions/projects'
import { attachTimesheetToTask } from '@/actions/tasks'
import UserAvatar from '@/components/common/UserAvatar'
import DetailSkeleton from '@/components/dialogs/DetailSkeleton'
import DualCurrencyAmount from '@/components/currency/DualCurrencyAmount'
import ResponsiveDetailTabs from '@/components/tabs/ResponsiveDetailTabs'
import ResponsiveDataTable from '@/components/tables/ResponsiveDataTable'
import { useCurrency } from '@/contexts/CurrencyContext'
import { PROJECT_TERMINAL_STATUSES } from '@/libs/projectLifecycle'
import { formatDisplayDate } from '@/utils/afghanDate'
import { formatCurrency, toFiniteNumber } from '@/utils/formatCurrency'
import { sanitizeRichText } from '@/utils/richText'
import TasksView from '@/views/tasks/TasksView'

import ProjectCommissionsPanel from './ProjectCommissionsPanel'

const COLORS = {
  ACTIVE: 'success',
  IN_PROGRESS: 'primary',
  PLANNING: 'info',
  ON_HOLD: 'warning',
  COMPLETED: 'success',
  CANCELLED: 'secondary'
}

const PALETTE_COLORS = new Set(['primary', 'secondary', 'success', 'error', 'info', 'warning'])

const statusChipProps = option => {
  const configuredColor = option?.color_code?.toLowerCase()

  if (PALETTE_COLORS.has(configuredColor)) return { color: configuredColor }
  if (/^#[0-9a-f]{6}$/i.test(configuredColor || ''))
    return { sx: { color: configuredColor, backgroundColor: `${configuredColor}18` } }

  return { color: COLORS[option?.value] || 'default' }
}

const Item = ({ label, value, accent }) => (
  <div className='min-is-0 rounded-xl border border-divider/70 bg-backgroundPaper px-3 py-2.5 sm:px-3.5 sm:py-3'>
    <Typography
      variant='caption'
      color='text.secondary'
      className='block text-[11px] font-semibold uppercase tracking-wide'
    >
      {label}
    </Typography>
    <Typography className={`mt-1 break-words text-sm font-medium leading-6 sm:text-[0.9375rem] ${accent || ''}`}>
      {value || '—'}
    </Typography>
  </div>
)

const EmptyPanel = ({ icon, text }) => (
  <div className='flex min-bs-[240px] flex-col items-center justify-center text-center'>
    <i className={`${icon} mb-3 text-4xl text-textDisabled`} />
    <Typography color='text.secondary'>{text}</Typography>
  </div>
)

const formatHours = value => toFiniteNumber(value).toFixed(2)

const ProjectTimesheetTable = ({ rows, tasks, dictionary, canAttach, locked, working, onAttach }) => (
  <ResponsiveDataTable
    mobileSurfaceClassName='rounded-xl border-divider/80 shadow-none'
    mobileRows={rows}
    getMobileRowId={row => row.id}
    renderMobilePrimary={row => <Typography className='font-medium'>{row.staff.full_name}</Typography>}
    mobileMetadata={[
      { id: 'date', label: dictionary.detail.date, render: row => formatDisplayDate(row.date, locale) },
      { id: 'hours', label: dictionary.detail.hours, render: row => `${row.hours_worked || 0}h` },
      { id: 'note', label: dictionary.detail.note, render: row => row.notes || '—' },
      { id: 'task', label: dictionary.detail.task, render: row => row.task?.title || '—' }
    ]}
  >
    <div className='no-scrollbar overflow-x-auto'>
      <table className='w-full'>
        <thead>
          <tr className='text-start'>
            <th className='p-3'>{dictionary.detail.staff}</th>
            <th className='p-3'>{dictionary.detail.date}</th>
            <th className='p-3'>{dictionary.detail.hours}</th>
            <th className='p-3'>{dictionary.detail.note}</th>
            <th className='p-3'>{dictionary.detail.task}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(row => (
            <tr key={row.id}>
              <td className='p-3'>
                <Typography variant='body2'>{row.staff.full_name}</Typography>
              </td>
              <td className='p-3'>{formatDisplayDate(row.date, locale)}</td>
              <td className='p-3'>{row.hours_worked || 0}h</td>
              <td className='max-is-[280px] p-3'>
                <Typography variant='body2' className='truncate'>
                  {row.notes || '—'}
                </Typography>
              </td>
              <td className='min-is-[190px] p-3'>
                {canAttach ? (
                  <CustomTextField
                    select
                    size='small'
                    value={row.task_id || ''}
                    disabled={locked || working}
                    onChange={event => onAttach(row.id, event.target.value)}
                  >
                    {tasks.map(task => (
                      <MenuItem key={task.id} value={task.id}>
                        {task.title}
                      </MenuItem>
                    ))}
                  </CustomTextField>
                ) : (
                  row.task?.title || '—'
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </ResponsiveDataTable>
)

const ProjectFinanceTable = ({ project, dictionary, locale }) => {
  const rows = [
    ...project.incomes.map(row => ({
      ...row,
      rowType: 'income',
      note: row.name,
      date: row.created_at,
      amount: row.total_amount
    })),
    ...project.expenses.map(row => ({
      ...row,
      rowType: 'expense',
      note: row.details,
      date: row.expense_date,
      amount: row.sub_total
    }))
  ]

  const typeChip = row => (
    <Chip
      size='small'
      variant='tonal'
      color={row.rowType === 'income' ? 'success' : 'error'}
      label={row.rowType === 'income' ? dictionary.detail.income : dictionary.detail.cashExpenses}
    />
  )

  return (
    <ResponsiveDataTable
      mobileSurfaceClassName='rounded-xl border-divider/80 shadow-none'
      mobileRows={rows}
      getMobileRowId={row => `${row.rowType}-${row.id}`}
      renderMobilePrimary={typeChip}
      mobileMetadata={[
        { id: 'note', label: dictionary.detail.note, render: row => row.note || '—' },
        { id: 'date', label: dictionary.detail.date, render: row => formatDisplayDate(row.date, locale) },
        {
          id: 'amount',
          label: dictionary.detail.amount,
          render: row => (
            <DualCurrencyAmount
              amount={row.amount}
              amountBase={row.amount_base}
              currency={row.currency}
              exchangeRate={row.exchange_rate}
              locale={locale}
            />
          )
        }
      ]}
    >
      <div className='no-scrollbar overflow-x-auto rounded-xl bg-actionHover p-2'>
        <table className='w-full'>
          <thead>
            <tr>
              <th className='p-3 text-start'>{dictionary.detail.type}</th>
              <th className='p-3 text-start'>{dictionary.detail.note}</th>
              <th className='p-3 text-start'>{dictionary.detail.date}</th>
              <th className='p-3 text-end'>{dictionary.detail.amount}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(row => (
              <tr key={`${row.rowType}-${row.id}`}>
                <td className='p-3'>{typeChip(row)}</td>
                <td className='p-3'>
                  <Typography variant='body2' className='max-is-[280px] truncate'>
                    {row.note || '—'}
                  </Typography>
                </td>
                <td className='p-3'>{formatDisplayDate(row.date, locale)}</td>
                <td className={`p-3 text-end ${row.rowType === 'income' ? 'text-success' : 'text-error'}`}>
                  <DualCurrencyAmount
                    showConversion
                    amount={row.amount}
                    amountBase={row.amount_base}
                    currency={row.currency}
                    exchangeRate={row.exchange_rate}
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
  )
}

const ProjectDetailModal = ({
  open,
  projectId,
  locale,
  baseCurrency,
  dictionary,
  taskDictionary,
  options,
  canUpdate,
  canManageMembers,
  canManageContract,
  canManageCommissions,
  canApproveCommissions,
  canAttachTimesheet,
  detailPermissions,
  taskPermissions,
  refreshKey,
  initialTab = 'overview',
  onClose,
  onEdit,
  onChanged
}) => {
  const { currentCurrency, formatCurrency: formatDisplayCurrency } = useCurrency()
  const [tab, setTab] = useState('overview')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [project, setProject] = useState(null)
  const [staffId, setStaffId] = useState('')
  const [role, setRole] = useState('')
  const [contractId, setContractId] = useState('')
  const [working, setWorking] = useState(false)

  const load = async () => {
    if (!projectId) return
    setLoading(true)
    const result = await getProjectDetail(projectId, { locale })

    if (result.success) {
      setProject(result.data)
      setContractId(result.data.contract_id || '')
    } else setError(result.error || dictionary.messages.detailLoadFailed)
    setLoading(false)
  }

  useEffect(() => {
    if (!open) return
    setTab(initialTab)
    setError('')
    setStaffId('')
    setRole('')
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, projectId, locale, refreshKey, initialTab])

  const eligibleStaff = useMemo(
    () => options.staff.filter(staff => !project?.members.some(member => member.staff.id === staff.id)),
    [options.staff, project?.members]
  )

  const eligibleContracts = useMemo(
    () => options.contracts.filter(contract => contract.client_id === project?.client_id),
    [options.contracts, project?.client_id]
  )

  const assign = async () => {
    if (!staffId) return
    setWorking(true)
    const result = await assignProjectMember(project.id, { staff_id: staffId, role, locale })

    if (result.success) {
      toast.success(result.message)
      setStaffId('')
      setRole('')
      await load()
      await onChanged()
    } else toast.error(result.error)
    setWorking(false)
  }

  const remove = async memberId => {
    setWorking(true)
    const result = await removeProjectMember(project.id, memberId, { locale })

    if (result.success) {
      toast.success(result.message)
      await load()
      await onChanged()
    } else toast.error(result.error)
    setWorking(false)
  }

  const updateContract = async value => {
    setWorking(true)
    const result = await updateProjectContract(project.id, value, { locale })

    if (result.success) {
      toast.success(result.message)
      setContractId(value)
      await load()
      await onChanged()
    } else toast.error(result.error)
    setWorking(false)
  }

  const attachTimesheet = async (timesheetId, taskId) => {
    if (!taskId) return
    setWorking(true)
    const result = await attachTimesheetToTask(taskId, timesheetId, { locale })

    if (result.success) {
      toast.success(result.message)
      await load()
    } else toast.error(result.error)
    setWorking(false)
  }

  const timesheetHours = toFiniteNumber(project?.logged_hours)
  const estimatedHours = toFiniteNumber(project?.estimated_hours)
  const hasEstimate = estimatedHours > 0
  const hoursProgress = hasEstimate ? Math.round((timesheetHours / estimatedHours) * 100) : null
  const profit = project?.financeSummary.netCashProfit || 0

  const financeCards = project
    ? [
        [dictionary.detail.cashReceived, project.financeSummary.cashReceived, project.financeSummary.cashReceivedUsd, 'text-success'],
        [dictionary.detail.cashExpenses, project.financeSummary.cashExpenses, project.financeSummary.cashExpensesUsd, 'text-error'],
        [
          dictionary.detail.netCashProfit,
          profit,
          project.financeSummary.netCashProfitUsd,
          profit >= 0 ? 'text-primary' : 'text-error'
        ],
        [
          dictionary.detail.pendingCollection,
          project.financeSummary.pendingCollection,
          project.financeSummary.pendingCollectionUsd,
          'text-warning'
        ]
      ]
    : []

  return (
    <Dialog
      open={open}
      onClose={working ? undefined : onClose}
      fullWidth
      maxWidth='lg'
      slotProps={{
        paper: { className: 'flex max-h-[calc(100dvh-1.5rem)] flex-col rounded-2xl sm:max-h-[calc(100dvh-3rem)]' }
      }}
    >
      <DialogTitle className='flex items-start justify-between gap-3 px-4 py-4 sm:px-6 sm:py-5'>
        <div className='min-is-0'>
          <div className='flex flex-wrap items-center gap-2'>
            <Typography variant='h5' className='truncate'>
              {dictionary.actions.view}
            </Typography>
            {project && (
              <Chip size='small' variant='tonal' label={project.status.label} {...statusChipProps(project.status)} />
            )}
          </div>
          <Typography color='text.secondary'>{project ? project.project_code : dictionary.common.loading}</Typography>
        </div>
        <div className='flex shrink-0 items-start'>
          <IconButton onClick={onClose} disabled={working}>
            <i className='tabler-x' />
          </IconButton>
        </div>
      </DialogTitle>
      <DialogContent
        dividers
        className='min-h-0 flex-1 overflow-y-auto overscroll-contain bg-backgroundDefault/40 px-3 py-4 sm:px-6 sm:py-5'
      >
        {loading ? (
          <DetailSkeleton rows={6} />
        ) : error ? (
          <Alert severity='error'>{error}</Alert>
        ) : project ? (
          <div className='flex flex-col gap-5'>
            <div className='flex items-start justify-between gap-3 rounded-2xl border border-divider/70 bg-backgroundPaper p-4 shadow-sm sm:p-5'>
              <div className='flex min-is-0 flex-1 items-center gap-3'>
                <span className='flex size-[72px] shrink-0 items-center justify-center rounded-2xl bg-primaryLighter text-3xl text-primary'>
                  <i className='tabler-briefcase' />
                </span>
                <div className='min-is-0'>
                  <Typography variant='h5' className='truncate font-semibold sm:text-2xl'>
                    {project.title}
                  </Typography>
                  <Typography variant='body2' color='text.secondary' className='mt-0.5 truncate'>
                    {project.project_code} · {project.client?.company_name || dictionary.common.notAvailable}
                  </Typography>
                  <div className='mt-2 flex flex-wrap gap-2'>
                    <Chip
                      size='small'
                      variant='tonal'
                      label={project.status.label}
                      {...statusChipProps(project.status)}
                    />
                    <Chip size='small' variant='tonal' color='primary' label={project.priority.label} />
                  </div>
                </div>
              </div>
              {canUpdate && (
                <div className='flex shrink-0 items-start'>
                  <Button
                    size='small'
                    variant='tonal'
                    startIcon={<i className='tabler-edit' />}
                    onClick={() => onEdit(project)}
                    className='detail-dialog-action !min-h-9 !px-3 !py-1.5 text-xs sm:!min-h-10 sm:!px-4 sm:text-sm'
                  >
                    {dictionary.actions.edit}
                  </Button>
                </div>
              )}
            </div>
            <ResponsiveDetailTabs
              value={tab}
              onChange={setTab}
              tabs={[
                {
                  value: 'overview',
                  icon: <i className='tabler-layout-dashboard' />,
                  label: dictionary.detail.overview
                },
                detailPermissions.members && {
                  value: 'members',
                  icon: <i className='tabler-users' />,
                  label: `${dictionary.detail.team} (${project.members.length})`
                },
                detailPermissions.tasks && {
                  value: 'tasks',
                  icon: <i className='tabler-list-check' />,
                  label: dictionary.detail.tasks
                },
                detailPermissions.contract && {
                  value: 'contract',
                  icon: <i className='tabler-file-certificate' />,
                  label: dictionary.detail.contract
                },
                detailPermissions.timesheets && {
                  value: 'timesheets',
                  icon: <i className='tabler-clock' />,
                  label: dictionary.detail.timesheets
                },
                detailPermissions.finances && {
                  value: 'finances',
                  icon: <i className='tabler-chart-pie' />,
                  label: dictionary.detail.finances
                },
                detailPermissions.commissions && {
                  value: 'commissions',
                  icon: <i className='tabler-coins' />,
                  label: dictionary.commissions.title
                }
              ].filter(Boolean)}
            />
            {tab === 'overview' && (
              <div className='grid grid-cols-1 gap-4 lg:grid-cols-2'>
                <Card className='rounded-2xl border border-divider/70 bg-backgroundPaper shadow-sm'>
                  <CardContent>
                    <Typography variant='h6' className='mb-4'>
                      {dictionary.detail.scope}
                    </Typography>
                    <div className='grid grid-cols-2 gap-4'>
                      <Item label={dictionary.fields.area} value={project.project_area} />
                      <Item label={dictionary.fields.sponsor} value={project.project_sponsor} />
                      <Item label={dictionary.fields.manager} value={project.project_manager?.full_name} />
                      <Item
                        label={dictionary.fields.client}
                        value={project.client?.company_name || dictionary.common.notAvailable}
                      />
                    </div>
                    {project.teams?.length > 0 && (
                      <div className='mt-4'>
                        <Typography variant='caption' color='text.secondary' className='mb-1.5 block font-semibold'>
                          {dictionary.fields.teams || 'Teams'}
                        </Typography>
                        <div className='flex flex-wrap gap-2'>
                          {project.teams.map(item => (
                            <Chip
                              key={item.id}
                              size='small'
                              variant='tonal'
                              icon={<i className='tabler-users-group' />}
                              label={`${item.team.name}${item.team.leader?.full_name ? ` · ${item.team.leader.full_name}` : ''}`}
                            />
                          ))}
                        </div>
                      </div>
                    )}
                    <div className='mt-4'>
                      <Typography variant='caption' color='text.secondary' className='mb-1.5 block font-semibold'>
                        {dictionary.detail.note}
                      </Typography>
                      {project.description ? (
                        <div
                          className='rounded-xl bg-actionHover p-3 text-textSecondary [&_blockquote]:border-is-4 [&_blockquote]:border-primary [&_blockquote]:pis-3 [&_li]:mb-1 [&_ol]:list-decimal [&_ol]:pis-6 [&_ul]:list-disc [&_ul]:pis-6'
                          dangerouslySetInnerHTML={{ __html: sanitizeRichText(project.description) }}
                        />
                      ) : (
                        <Typography color='text.secondary' className='rounded-xl bg-actionHover p-3'>
                          —
                        </Typography>
                      )}
                    </div>
                  </CardContent>
                </Card>
                <Card className='rounded-2xl border border-divider/70 bg-backgroundPaper shadow-sm'>
                  <CardContent>
                    <Typography variant='h6' className='mb-4'>
                      {dictionary.detail.timeline}
                    </Typography>
                    <div className='grid grid-cols-2 gap-4'>
                      <Item label={dictionary.fields.startDate} value={formatDisplayDate(project.start_date, locale)} />
                      <Item label={dictionary.fields.endDate} value={formatDisplayDate(project.end_date, locale)} />
                      <Item
                        label={dictionary.fields.actualEndDate}
                        value={formatDisplayDate(project.actual_end_date, locale)}
                      />
                      <Item
                        label={dictionary.fields.estimatedHours}
                        value={
                          hasEstimate
                            ? `${formatHours(timesheetHours)} / ${formatHours(project.estimated_hours)}h · ${hoursProgress}%`
                            : `${formatHours(timesheetHours)}h · ${dictionary.common.noEstimate}`
                        }
                      />
                    </div>
                    {hasEstimate && (
                      <LinearProgress
                        variant='determinate'
                        value={Math.min(hoursProgress || 0, 100)}
                        color={hoursProgress > 100 ? 'error' : 'primary'}
                        className='mt-5 bs-2 rounded'
                      />
                    )}
                  </CardContent>
                </Card>
                {project.budget != null && (
                  <Card className='rounded-2xl border border-divider/70 bg-backgroundPaper shadow-sm lg:col-span-2'>
                    <CardContent>
                      <Typography variant='h6' className='mb-4'>
                        {dictionary.detail.financial}
                      </Typography>
                      <div className='grid grid-cols-2 gap-4 md:grid-cols-4'>
                        <Item
                          label={dictionary.detail.transactionAmount}
                          value={
                            <DualCurrencyAmount
                              showConversion
                              amount={project.budget}
                              amountBase={project.amount_base}
                              currency={project.currency}
                              exchangeRate={project.exchange_rate}
                              locale={locale}
                            />
                          }
                          accent='font-semibold text-primary'
                        />
                        <Item
                          label={dictionary.detail.baseAmount}
                          value={formatCurrency(project.amount_base, locale, baseCurrency)}
                          accent='font-semibold text-success'
                        />
                        <Item label={dictionary.fields.currency} value={project.currency} />
                        <Item label={dictionary.detail.rate} value={project.exchange_rate} />
                      </div>
                    </CardContent>
                  </Card>
                )}
              </div>
            )}
            {tab === 'members' && detailPermissions.members && (
              <div className='flex flex-col gap-4'>
                {canManageMembers && (
                  <Card className='rounded-2xl border border-divider/70 bg-backgroundPaper shadow-sm'>
                    <CardContent className='grid grid-cols-1 items-end gap-3 md:grid-cols-[1fr_1fr_auto]'>
                      <CustomTextField
                        select
                        label={dictionary.fields.member}
                        value={staffId}
                        onChange={event => {
                          const selectedStaff = eligibleStaff.find(staff => staff.id === event.target.value)

                          setStaffId(event.target.value)
                          setRole(selectedStaff?.position || '')
                        }}
                      >
                        {eligibleStaff.map(staff => (
                          <MenuItem key={staff.id} value={staff.id}>
                            {staff.full_name} · {staff.position}
                          </MenuItem>
                        ))}
                      </CustomTextField>
                      <CustomTextField
                        label={dictionary.fields.role}
                        value={role}
                        onChange={event => setRole(event.target.value)}
                      />
                      <Button
                        variant='contained'
                        startIcon={<i className='tabler-user-plus' />}
                        disabled={!staffId || working}
                        onClick={assign}
                      >
                        {dictionary.actions.assign}
                      </Button>
                    </CardContent>
                  </Card>
                )}
                {project.members.length === 0 ? (
                  <EmptyPanel icon='tabler-users-minus' text={dictionary.detail.noMembers} />
                ) : (
                  <div className='grid grid-cols-1 gap-3 md:grid-cols-2'>
                    {project.members.map(member => (
                      <Card
                        key={member.id}
                        className='rounded-2xl border border-divider/70 bg-backgroundPaper shadow-sm'
                      >
                        <CardContent className='flex items-center gap-3'>
                          <UserAvatar user={member.staff} size={40} />
                          <div className='min-is-0 grow'>
                            <Typography className='truncate font-medium'>{member.staff.full_name}</Typography>
                            <Typography variant='body2' color='text.secondary' className='truncate'>
                              {member.role || member.staff.position}
                            </Typography>
                            <Typography variant='caption' color='text.secondary'>
                              {dictionary.detail.assigned}: {formatDisplayDate(member.assigned_at, locale)}
                            </Typography>
                          </div>
                          {canManageMembers && (
                            <IconButton
                              color='error'
                              disabled={working}
                              aria-label={dictionary.actions.remove}
                              onClick={() => remove(member.id)}
                            >
                              <i className='tabler-trash' />
                            </IconButton>
                          )}
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </div>
            )}
            {tab === 'tasks' && detailPermissions.tasks && (
              <div className='rounded-2xl border border-divider/70 bg-backgroundPaper p-4 shadow-sm'>
                <TasksView
                  locale={locale}
                  dictionary={taskDictionary}
                  {...taskPermissions}
                  fixedProjectId={project.id}
                  fixedProject={project}
                  embedded
                />
              </div>
            )}
            {tab === 'contract' && detailPermissions.contract && (
              <div className='flex flex-col gap-4'>
                {canManageContract && (
                  <Card className='rounded-2xl border border-divider/70 bg-backgroundPaper shadow-sm'>
                    <CardContent className='flex flex-col items-end gap-3 sm:flex-row'>
                      <CustomTextField
                        select
                        className='is-full'
                        label={dictionary.fields.contract}
                        value={contractId}
                        onChange={event => setContractId(event.target.value)}
                      >
                        {eligibleContracts.map(contract => (
                          <MenuItem key={contract.id} value={contract.id}>
                            {contract.contract_number} · {contract.title}
                          </MenuItem>
                        ))}
                      </CustomTextField>
                      <Button
                        className='whitespace-nowrap'
                        variant='contained'
                        disabled={working || contractId === (project.contract_id || '')}
                        onClick={() => updateContract(contractId)}
                      >
                        {contractId ? dictionary.actions.link : dictionary.actions.unlink}
                      </Button>
                    </CardContent>
                  </Card>
                )}
                {!project.contract ? (
                  <EmptyPanel icon='tabler-file-off' text={dictionary.detail.noContract} />
                ) : (
                  <Card className='rounded-2xl border border-divider/70 bg-backgroundPaper shadow-sm'>
                    <CardContent>
                      <div className='mb-4 flex items-center gap-3'>
                        <span className='flex size-10 items-center justify-center rounded bg-primaryLighter text-primary'>
                          <i className='tabler-file-certificate' />
                        </span>
                        <div>
                          <Typography variant='h6'>{project.contract.title}</Typography>
                          <Typography color='text.secondary'>{project.contract.contract_number}</Typography>
                        </div>
                      </div>
                      <div className='grid grid-cols-2 gap-4 md:grid-cols-4'>
                        <Item label={dictionary.fields.status} value={project.contract.status.label} />
                        <Item
                          label={dictionary.fields.budget}
                          value={formatCurrency(project.contract.total_amount, locale, project.contract.currency)}
                        />
                        <Item
                          label={dictionary.fields.startDate}
                          value={formatDisplayDate(project.contract.start_date, locale)}
                        />
                        <Item
                          label={dictionary.fields.endDate}
                          value={formatDisplayDate(project.contract.end_date, locale)}
                        />
                      </div>
                    </CardContent>
                  </Card>
                )}
              </div>
            )}
            {tab === 'timesheets' && detailPermissions.timesheets && (
              <div className='flex flex-col gap-4'>
                <Card className='rounded-2xl border border-divider/70 bg-backgroundPaper shadow-sm'>
                  <CardContent>
                    <div className='flex flex-wrap items-center justify-between gap-3'>
                      <div>
                        <Typography variant='h6'>{dictionary.detail.timesheets}</Typography>
                        <Typography color='text.secondary'>
                          {hasEstimate
                            ? `${formatHours(timesheetHours)} / ${formatHours(project.estimated_hours)}h`
                            : `${formatHours(timesheetHours)}h · ${dictionary.common.noEstimate}`}
                        </Typography>
                      </div>
                      {hasEstimate && (
                        <Chip
                          variant='tonal'
                          color={hoursProgress > 100 ? 'error' : 'primary'}
                          label={`${hoursProgress}%`}
                        />
                      )}
                    </div>
                    {hasEstimate && (
                      <LinearProgress
                        variant='determinate'
                        value={Math.min(hoursProgress || 0, 100)}
                        color={hoursProgress > 100 ? 'error' : 'primary'}
                        className='mt-4 bs-2 rounded'
                      />
                    )}
                  </CardContent>
                </Card>
                {project.timesheets.length === 0 ? (
                  <EmptyPanel icon='tabler-clock-off' text={dictionary.detail.noTimesheets} />
                ) : (
                  <ProjectTimesheetTable
                    rows={project.timesheets}
                    tasks={project.tasks}
                    dictionary={dictionary}
                    canAttach={canAttachTimesheet}
                    locked={PROJECT_TERMINAL_STATUSES.includes(project.status.value)}
                    working={working}
                    onAttach={attachTimesheet}
                  />
                )}
              </div>
            )}
            {tab === 'finances' && detailPermissions.finances && (
              <div className='flex flex-col gap-4'>
                <div className='grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4'>
                  {financeCards
                    .filter(([, value]) => value != null)
                    .map(([label, afnValue, usdValue, colorClass]) => (
                      <Card key={label} className='rounded-2xl border border-divider/70 bg-backgroundPaper shadow-sm'>
                        <CardContent>
                          <Typography color='text.secondary'>{label}</Typography>
                          <Typography variant='h5' className={`mt-1 ${colorClass}`}>
                            {formatDisplayCurrency(
                              currentCurrency === 'USD' ? usdValue : afnValue,
                              locale,
                              currentCurrency
                            )}
                          </Typography>
                        </CardContent>
                      </Card>
                    ))}
                </div>
                {project.expenses.length + project.incomes.length === 0 ? (
                  <EmptyPanel icon='tabler-cash-off' text={dictionary.detail.noFinances} />
                ) : (
                  <ProjectFinanceTable project={project} dictionary={dictionary} locale={locale} />
                )}
              </div>
            )}
            {tab === 'commissions' && detailPermissions.commissions && (
              <ProjectCommissionsPanel
                projectId={project.id}
                locale={locale}
                dictionary={dictionary}
                canManage={canManageCommissions}
                canApprove={canApproveCommissions}
                onChanged={onChanged}
              />
            )}
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

export default ProjectDetailModal
