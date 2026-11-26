'use client'

import { useCallback, useEffect, useState } from 'react'

import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Chip from '@mui/material/Chip'
import IconButton from '@mui/material/IconButton'
import Switch from '@mui/material/Switch'
import Typography from '@mui/material/Typography'
import { Controller, useForm } from 'react-hook-form'
import { valibotResolver } from '@hookform/resolvers/valibot'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import { createTeam, getTeamFormOptions, getTeams, setTeamStatus, updateTeam } from '@/actions/hrm/teams'
import FormModal from '@/components/dialogs/FormModal'
import LoadingButtonContent from '@/components/LoadingButtonContent'
import UserAvatar from '@/components/common/UserAvatar'
import SearchableSelect from '@/components/ui/SearchableSelect'
import { teamSchema } from '@/schemas/hrm/teams'

const emptyValues = { name: '', leader_staff_id: '', member_ids: [], description: '' }

const TeamFormDrawer = ({ open, team, staff, dictionary, locale, onClose, onSaved }) => {
  const { control, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm({
    resolver: valibotResolver(teamSchema(dictionary.validation)),
    defaultValues: emptyValues
  })

  useEffect(() => {
    if (!open) return
    reset(team ? { name: team.name, leader_staff_id: team.leader_staff_id || '', member_ids: team.members.map(member => member.staff_id), description: team.description || '' } : emptyValues)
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
        <div>
          <Typography variant='h5'>{team ? dictionary.form.editTitle : dictionary.form.addTitle}</Typography>
          <Typography variant='body2' color='text.secondary' className='mt-1'>{dictionary.form.help}</Typography>
        </div>
        <IconButton onClick={onClose} disabled={isSubmitting}><i className='tabler-x' /></IconButton>
      </div>
      <form className='form-surface-scroll flex flex-1 flex-col gap-5 p-5' onSubmit={handleSubmit(submit)} noValidate>
        <Controller name='name' control={control} render={({ field }) => (
          <CustomTextField {...field} required label={dictionary.fields.name} error={Boolean(errors.name)} helperText={errors.name?.message} />
        )} />
        <Controller name='leader_staff_id' control={control} render={({ field }) => (
          <SearchableSelect required label={dictionary.fields.lead} options={staff} value={field.value} onChange={field.onChange} getOptionLabel={option => `${option.full_name} · ${option.position || ''}`} error={Boolean(errors.leader_staff_id)} helperText={errors.leader_staff_id?.message} />
        )} />
        <Controller name='member_ids' control={control} render={({ field }) => (
          <SearchableSelect multiple label={dictionary.fields.members} options={staff} value={field.value} onChange={field.onChange} getOptionLabel={option => `${option.full_name} · ${option.position || ''}`} error={Boolean(errors.member_ids)} helperText={errors.member_ids?.message} />
        )} />
        <Controller name='description' control={control} render={({ field }) => (
          <CustomTextField {...field} multiline minRows={3} label={dictionary.fields.description} error={Boolean(errors.description)} helperText={errors.description?.message} />
        )} />
        <div className='flex justify-end gap-3 border-bs border-divider pt-4'>
          <Button color='secondary' variant='tonal' onClick={onClose} disabled={isSubmitting}>{dictionary.actions.close}</Button>
          <Button type='submit' variant='contained' disabled={isSubmitting} startIcon={<i className='tabler-device-floppy' />}>
            <LoadingButtonContent loading={isSubmitting} idleLabel={team ? dictionary.actions.save : dictionary.actions.create} loadingLabel={dictionary.actions.save} />
          </Button>
        </div>
      </form>
    </FormModal>
  )
}

const TeamsView = ({ locale, dictionary, canManage }) => {
  const [teams, setTeams] = useState([])
  const [staff, setStaff] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [includeArchived, setIncludeArchived] = useState(false)
  const [editing, setEditing] = useState(null)
  const [formOpen, setFormOpen] = useState(false)
  const [busyId, setBusyId] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    const [teamsResult, optionsResult] = await Promise.all([getTeams({ locale, search, includeArchived }), getTeamFormOptions({ locale })])

    if (teamsResult.success) setTeams(teamsResult.data.teams)
    else toast.error(teamsResult.error || dictionary.messages.loadFailed)
    if (optionsResult.success) setStaff(optionsResult.data.staff)
    else toast.error(optionsResult.error || dictionary.messages.loadFailed)
    setLoading(false)
  }, [dictionary.messages.loadFailed, includeArchived, locale, search])

  useEffect(() => { load() }, [load])

  const changeStatus = async team => {
    setBusyId(team.id)
    const result = await setTeamStatus(team.id, !team.is_active, { locale })

    if (result.success) { toast.success(result.message); await load() } else toast.error(result.error)
    setBusyId(null)
  }

  return (
    <div className='flex flex-col gap-4'>
      <Card className='border border-divider/70 shadow-sm'>
        <CardContent>
          <div className='flex flex-wrap items-center justify-between gap-3'>
            <CustomTextField value={search} onChange={event => setSearch(event.target.value)} label={dictionary.title} placeholder={dictionary.fields.name} className='is-full sm:is-[320px]' slotProps={{ input: { startAdornment: <i className='tabler-search text-textSecondary' /> } }} />
            <div className='flex items-center gap-2'>
              <Typography variant='body2' color='text.secondary'>{dictionary.status.archived}</Typography>
              <Switch checked={includeArchived} onChange={event => setIncludeArchived(event.target.checked)} />
              {canManage && <Button variant='contained' startIcon={<i className='tabler-users-plus' />} onClick={() => { setEditing(null); setFormOpen(true) }}>{dictionary.actions.add}</Button>}
            </div>
          </div>
        </CardContent>
      </Card>
      {loading ? <Card className='border border-divider/70'><CardContent><Typography color='text.secondary'>{dictionary.messages.loadFailed}</Typography></CardContent></Card> : teams.length === 0 ? (
        <Card className='border border-divider/70'><CardContent className='flex flex-col items-center gap-3 py-12 text-center'><span className='flex size-12 items-center justify-center rounded-full bg-actionHover text-2xl text-primary'><i className='tabler-users-group' /></span><Typography variant='h6'>{dictionary.empty.title}</Typography><Typography color='text.secondary'>{dictionary.empty.description}</Typography>{canManage && <Button variant='contained' onClick={() => { setEditing(null); setFormOpen(true) }}>{dictionary.actions.add}</Button>}</CardContent></Card>
      ) : (
        <div className='grid grid-cols-1 gap-4 lg:grid-cols-2'>
          {teams.map(team => (
            <Card key={team.id} className='border border-divider/70 shadow-sm'>
              <CardContent className='flex flex-col gap-4'>
                <div className='flex items-start justify-between gap-3'>
                  <div className='min-is-0'>
                    <Typography variant='h6' className='truncate'>{team.name}</Typography>
                    {team.description && <Typography variant='body2' color='text.secondary' className='mt-1 line-clamp-2'>{team.description}</Typography>}
                  </div>
                  <Chip size='small' color={team.is_active ? 'success' : 'default'} variant='tonal' label={team.is_active ? dictionary.status.active : dictionary.status.archived} />
                </div>
                <div className='flex items-center gap-3 rounded-lg bg-actionHover p-3'>
                  <UserAvatar user={team.leader} size={36} />
                  <div className='min-is-0'><Typography variant='caption' color='text.secondary'>{dictionary.fields.lead}</Typography><Typography className='truncate text-sm font-medium'>{team.leader?.full_name || '—'}</Typography></div>
                </div>
                <div className='flex items-center justify-between gap-3'>
                  <div className='flex -space-i-2 overflow-hidden py-1'>
                    {team.members.slice(0, 6).map(member => <UserAvatar key={member.id} user={member.staff} size={30} className='border-2 border-backgroundPaper' />)}
                    {team.members.length > 6 && <span className='flex size-[30px] items-center justify-center rounded-full border-2 border-backgroundPaper bg-actionHover text-xs'>+{team.members.length - 6}</span>}
                  </div>
                  <Typography variant='body2' color='text.secondary'>{team.members.length} {dictionary.fields.members.toLowerCase()}</Typography>
                </div>
                {canManage && <div className='flex justify-end gap-1 border-bs border-divider pt-3'>
                  <Button size='small' variant='tonal' startIcon={<i className='tabler-edit' />} onClick={() => { setEditing(team); setFormOpen(true) }}>{dictionary.actions.edit}</Button>
                  <Button size='small' color={team.is_active ? 'warning' : 'success'} variant='tonal' disabled={busyId === team.id} onClick={() => changeStatus(team)}>{team.is_active ? dictionary.actions.archive : dictionary.actions.restore}</Button>
                </div>}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      <TeamFormDrawer open={formOpen} team={editing} staff={staff} dictionary={dictionary} locale={locale} onClose={() => setFormOpen(false)} onSaved={load} />
    </div>
  )
}

export default TeamsView
