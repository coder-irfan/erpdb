'use client'

import { useCallback, useEffect, useState } from 'react'

import { valibotResolver } from '@hookform/resolvers/valibot'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Chip from '@mui/material/Chip'
import IconButton from '@mui/material/IconButton'
import Switch from '@mui/material/Switch'
import Typography from '@mui/material/Typography'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import tableStyles from '@core/styles/table.module.css'
import { createTeam, getTeamFormOptions, getTeams, setTeamStatus, updateTeam } from '@/actions/hrm/teams'
import UserAvatar from '@/components/common/UserAvatar'
import FormModal from '@/components/dialogs/FormModal'
import FormSectionCards from '@/components/forms/FormSectionCards'
import LoadingButtonContent from '@/components/LoadingButtonContent'
import SearchableSelect from '@/components/ui/SearchableSelect'
import TableEmptyStateRow from '@/components/table/TableEmptyStateRow'
import TableSkeletonRows from '@/components/table/TableSkeletonRows'
import ResponsiveDataTable from '@/components/tables/ResponsiveDataTable'
import { teamSchema } from '@/schemas/hrm/teams'

const emptyValues = { name: '', leader_staff_id: '', member_ids: [], description: '' }

const TeamFormDrawer = ({ open, team, staff, dictionary, locale, onClose, onSaved }) => {
  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting }
  } = useForm({ resolver: valibotResolver(teamSchema(dictionary.validation)), defaultValues: emptyValues })

  useEffect(() => {
    if (open)
      reset(
        team
          ? {
              name: team.name,
              leader_staff_id: team.leader_staff_id || '',
              member_ids: team.members.map(member => member.staff_id),
              description: team.description || ''
            }
          : emptyValues
      )
  }, [open, reset, team])

  const submit = async values => {
    const result = team ? await updateTeam(team.id, { ...values, locale }) : await createTeam({ ...values, locale })

    if (!result.success) return toast.error(result.error || dictionary.messages.operationFailed)
    toast.success(result.message)
    onClose()
    await onSaved()
  }

  return (
    <FormModal size='lg' open={open} onClose={isSubmitting ? undefined : onClose}>
      <div className='form-surface-header flex items-start justify-between gap-4 border-be border-divider p-5'>
        <Typography variant='h5'>{team ? dictionary.form.editTitle : dictionary.form.addTitle}</Typography>
        <IconButton onClick={onClose} disabled={isSubmitting}>
          <i className='tabler-x' />
        </IconButton>
      </div>
      <form className='form-surface-scroll flex flex-1 flex-col gap-5 p-5' onSubmit={handleSubmit(submit)} noValidate>
        <FormSectionCards labels={[team ? dictionary.form.editTitle : dictionary.form.addTitle]}>
          <div className='grid grid-cols-12 gap-4'>
            <Controller
              name='name'
              control={control}
              render={({ field }) => (
                <CustomTextField
                  {...field}
                  required
                  className='col-span-12 md:col-span-6'
                  label={dictionary.fields.name}
                  error={Boolean(errors.name)}
                  helperText={errors.name?.message}
                />
              )}
            />
            <Controller
              name='leader_staff_id'
              control={control}
              render={({ field }) => (
                <SearchableSelect
                  required
                  className='col-span-12 md:col-span-6'
                  label={dictionary.fields.lead}
                  options={staff}
                  value={field.value}
                  onChange={field.onChange}
                  getOptionLabel={option => `${option.full_name} · ${option.position || ''}`}
                  error={Boolean(errors.leader_staff_id)}
                  helperText={errors.leader_staff_id?.message}
                />
              )}
            />
            <Controller
              name='member_ids'
              control={control}
              render={({ field }) => (
                <SearchableSelect
                  multiple
                  className='col-span-12'
                  label={dictionary.fields.members}
                  options={staff}
                  value={field.value}
                  onChange={field.onChange}
                  getOptionLabel={option => `${option.full_name} · ${option.position || ''}`}
                  error={Boolean(errors.member_ids)}
                  helperText={errors.member_ids?.message}
                />
              )}
            />
            <Controller
              name='description'
              control={control}
              render={({ field }) => (
                <CustomTextField
                  {...field}
                  multiline
                  minRows={3}
                  className='col-span-12'
                  label={dictionary.fields.description}
                  error={Boolean(errors.description)}
                  helperText={errors.description?.message}
                />
              )}
            />
          </div>
        </FormSectionCards>
        <div className='flex justify-end gap-3 border-bs border-divider pt-4'>
          <Button color='secondary' variant='tonal' onClick={onClose} disabled={isSubmitting}>
            {dictionary.actions.close}
          </Button>
          <Button
            type='submit'
            variant='contained'
            disabled={isSubmitting}
            startIcon={<i className='tabler-device-floppy' />}
          >
            <LoadingButtonContent loading={isSubmitting} loadingLabel={dictionary.actions.save}>
              {team ? dictionary.actions.save : dictionary.actions.create}
            </LoadingButtonContent>
          </Button>
        </div>
      </form>
    </FormModal>
  )
}

const TeamsView = ({ locale, dictionary, canManage }) => {
  const [teams, setTeams] = useState([]),
    [staff, setStaff] = useState([]),
    [loading, setLoading] = useState(true)

  const [search, setSearch] = useState(''),
    [includeArchived, setIncludeArchived] = useState(false)

  const [editing, setEditing] = useState(null),
    [formOpen, setFormOpen] = useState(false),
    [busyId, setBusyId] = useState(null)

  const openForm = team => {
    setEditing(team || null)
    setFormOpen(true)
  }

  const load = useCallback(async () => {
    setLoading(true)

    const [teamsResult, optionsResult] = await Promise.all([
      getTeams({ locale, search, includeArchived }),
      getTeamFormOptions({ locale })
    ])

    if (teamsResult.success) setTeams(teamsResult.data.teams)
    else toast.error(teamsResult.error || dictionary.messages.loadFailed)
    if (optionsResult.success) setStaff(optionsResult.data.staff)
    else toast.error(optionsResult.error || dictionary.messages.loadFailed)
    setLoading(false)
  }, [dictionary.messages.loadFailed, includeArchived, locale, search])

  useEffect(() => {
    load()
  }, [load])

  const changeStatus = async team => {
    setBusyId(team.id)
    const result = await setTeamStatus(team.id, !team.is_active, { locale })

    if (result.success) {
      toast.success(result.message)
      await load()
    } else toast.error(result.error)
    setBusyId(null)
  }

  return (
    <div className='flex flex-col gap-4'>
      <Card className='overflow-hidden rounded-2xl border border-divider/80 shadow-sm'>
        <CardContent className='border-be border-divider'>
          <div className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
            <CustomTextField
              value={search}
              onChange={event => setSearch(event.target.value)}
              label={dictionary.title}
              placeholder={dictionary.fields.name}
              className='is-full sm:is-[320px]'
              slotProps={{ input: { startAdornment: <i className='tabler-search text-textSecondary' /> } }}
            />
            <div className='flex flex-wrap items-center gap-2'>
              <Typography variant='body2' color='text.secondary'>
                {dictionary.status.archived}
              </Typography>
              <Switch checked={includeArchived} onChange={event => setIncludeArchived(event.target.checked)} />
              {canManage && (
                <Button variant='contained' startIcon={<i className='tabler-users-plus' />} onClick={() => openForm()}>
                  {dictionary.actions.add}
                </Button>
              )}
            </div>
          </div>
        </CardContent>
        <ResponsiveDataTable
          mobileSurfaceClassName='rounded-xl border-divider/80 shadow-none'
          mobileRows={teams}
          loading={loading}
          getMobileRowId={team => team.id}
          renderMobilePrimary={team => (
            <div className='min-is-0'>
              <Typography className='truncate font-medium'>{team.name}</Typography>
              {team.description && (
                <Typography variant='caption' color='text.secondary' className='block truncate'>
                  {team.description}
                </Typography>
              )}
            </div>
          )}
          renderMobileStatus={team => (
            <Chip
              size='small'
              color={team.is_active ? 'success' : 'default'}
              variant='tonal'
              label={team.is_active ? dictionary.status.active : dictionary.status.archived}
            />
          )}
          renderMobileActions={team =>
            canManage && (
              <div className='flex justify-end gap-1'>
                <IconButton size='small' onClick={() => openForm(team)} aria-label={dictionary.actions.edit}>
                  <i className='tabler-edit' />
                </IconButton>
                <Button
                  size='small'
                  color={team.is_active ? 'warning' : 'success'}
                  variant='tonal'
                  disabled={busyId === team.id}
                  onClick={() => changeStatus(team)}
                >
                  {team.is_active ? dictionary.actions.archive : dictionary.actions.restore}
                </Button>
              </div>
            )
          }
          mobileMetadata={[
            { id: 'lead', label: dictionary.table.lead, render: team => team.leader?.full_name || '—' },
            {
              id: 'members',
              label: dictionary.table.members,
              render: team => `${team.members.length} ${dictionary.fields.members.toLowerCase()}`
            }
          ]}
          emptyState={{
            icon: 'tabler-users-group',
            title: dictionary.empty.title,
            description: dictionary.empty.description,
            actionLabel: canManage ? dictionary.actions.add : undefined,
            onAction: canManage ? () => openForm() : undefined
          }}
        >
          <div className='no-scrollbar overflow-x-auto'>
            <table className={tableStyles.table}>
              <thead>
                <tr>
                  <th>{dictionary.table.team}</th>
                  <th>{dictionary.table.lead}</th>
                  <th>{dictionary.table.members}</th>
                  <th>{dictionary.table.status}</th>
                  <th className='text-end'>{dictionary.table.actions}</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <TableSkeletonRows columns={5} />
                ) : teams.length === 0 ? (
                  <TableEmptyStateRow
                    colSpan={5}
                    icon='tabler-users-group'
                    title={dictionary.empty.title}
                    description={dictionary.empty.description}
                    actionLabel={canManage ? dictionary.actions.add : null}
                    onAction={canManage ? () => openForm() : null}
                  />
                ) : (
                  teams.map(team => (
                    <tr key={team.id}>
                      <td>
                        <div className='min-is-[180px]'>
                          <Typography className='font-medium'>{team.name}</Typography>
                          {team.description && (
                            <Typography
                              variant='caption'
                              color='text.secondary'
                              className='block max-is-[260px] truncate'
                            >
                              {team.description}
                            </Typography>
                          )}
                        </div>
                      </td>
                      <td>
                        <div className='flex min-is-[180px] items-center gap-2'>
                          <UserAvatar user={team.leader} size={32} />
                          <Typography variant='body2'>{team.leader?.full_name || '—'}</Typography>
                        </div>
                      </td>
                      <td>
                        {team.members.length} {dictionary.fields.members.toLowerCase()}
                      </td>
                      <td>
                        <Chip
                          size='small'
                          color={team.is_active ? 'success' : 'default'}
                          variant='tonal'
                          label={team.is_active ? dictionary.status.active : dictionary.status.archived}
                        />
                      </td>
                      <td className='text-end'>
                        {canManage && (
                          <div className='flex justify-end gap-1'>
                            <IconButton
                              size='small'
                              onClick={() => openForm(team)}
                              aria-label={dictionary.actions.edit}
                            >
                              <i className='tabler-edit' />
                            </IconButton>
                            <Button
                              size='small'
                              color={team.is_active ? 'warning' : 'success'}
                              variant='tonal'
                              disabled={busyId === team.id}
                              onClick={() => changeStatus(team)}
                            >
                              {team.is_active ? dictionary.actions.archive : dictionary.actions.restore}
                            </Button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </ResponsiveDataTable>
      </Card>
      <TeamFormDrawer
        open={formOpen}
        team={editing}
        staff={staff}
        dictionary={dictionary}
        locale={locale}
        onClose={() => setFormOpen(false)}
        onSaved={load}
      />
    </div>
  )
}

export default TeamsView
