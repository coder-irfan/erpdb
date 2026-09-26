'use client'

import { useEffect, useMemo, useState } from 'react'

import Link from 'next/link'

import Button from '@mui/material/Button'
import Divider from '@mui/material/Divider'
import IconButton from '@mui/material/IconButton'
import MenuItem from '@mui/material/MenuItem'
import Typography from '@mui/material/Typography'
import { valibotResolver } from '@hookform/resolvers/valibot'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import LoadingButtonContent from '@/components/LoadingButtonContent'
import FormModal from '@/components/dialogs/FormModal'
import FormSectionCards from '@/components/forms/FormSectionCards'
import NativeDateTimeInput from '@/components/inputs/NativeDateTimeInput'
import { createStaff, updateStaff } from '@/actions/hrm/staff'
import { getOptionsByCategory } from '@/actions/options'
import { createStaffSchema, STAFF_STATUSES } from '@/schemas/hrm/staff'

const DEFAULT_VALUES = {
  first_name: '',
  last_name: '',
  father_name: '',
  email: '',
  phone: '',
  address: '',
  tazkira_no: '',
  position: '',
  salary: '',
  salary_currency: 'AFN',
  join_date: '',
  user_id: '',
  status: 'ACTIVE',
  guarantor_name: '',
  guarantor_phone: '',
  guarantor_license: '',
  educations: ''
}

const getFormValues = (staff, baseCurrency) => {
  if (!staff) return { ...DEFAULT_VALUES, salary_currency: baseCurrency }

  return {
    first_name: staff.first_name || '',
    last_name: staff.last_name || '',
    father_name: staff.father_name || '',
    email: staff.email || '',
    phone: staff.phone || '',
    address: staff.address || '',
    tazkira_no: staff.tazkira_no || '',
    position: staff.position || '',
    salary: staff.salary || '',
    salary_currency: staff.salary_currency || baseCurrency,
    join_date: staff.join_date?.slice(0, 10) || '',
    user_id: staff.user_id || '',
    status: staff.status || 'ACTIVE',
    guarantor_name: staff.guarantor_name || '',
    guarantor_phone: staff.guarantor_phone || '',
    guarantor_license: staff.guarantor_license || '',
    educations: staff.educations || ''
  }
}

// FormSectionCards renders the heading; this component only marks section boundaries.
const SectionTitle = ({ children }) => children

const StaffDrawer = ({ open, staff, users, locale, dictionary, baseCurrency, onClose, onSaved }) => {
  const [positionOptions, setPositionOptions] = useState([])
  const [positionsLoading, setPositionsLoading] = useState(false)

  const availableUsers = useMemo(() => {
    if (!staff?.user || users.some(user => user.id === staff.user.id)) return users

    return [staff.user, ...users]
  }, [staff, users])

  const availablePositions = useMemo(() => {
    const names = positionOptions.map(option => option.name)

    if (staff?.position && !names.includes(staff.position)) return [staff.position, ...names]

    return names
  }, [positionOptions, staff])

  const {
    control,
    register,
    handleSubmit,
    reset,
    getFieldState,
    getValues,
    setValue,
    formState: { errors, isSubmitting }
  } = useForm({
    resolver: valibotResolver(createStaffSchema(dictionary.validation)),
    defaultValues: DEFAULT_VALUES
  })

  useEffect(() => {
    if (open) reset(getFormValues(staff, baseCurrency))
  }, [baseCurrency, open, reset, staff])

  useEffect(() => {
    if (!open) return undefined

    let active = true

    const loadPositions = async () => {
      setPositionsLoading(true)

      try {
        const result = await getOptionsByCategory('STAFF_POSITION', { locale })

        if (!active) return

        if (result.success) setPositionOptions(result.data)
        else toast.error(result.error)
      } catch {
        if (active) toast.error(dictionary.messages.positionsLoadFailed)
      } finally {
        if (active) setPositionsLoading(false)
      }
    }

    loadPositions()

    return () => {
      active = false
    }
  }, [dictionary.messages.positionsLoadFailed, locale, open])

  const handleSystemUserChange = userId => {
    setValue('user_id', userId, { shouldDirty: true, shouldValidate: true })

    const user = availableUsers.find(option => option.id === userId)

    if (!user) {
      setValue('first_name', '', { shouldDirty: true, shouldValidate: true })
      setValue('last_name', '', { shouldDirty: true, shouldValidate: true })
      setValue('email', '', { shouldDirty: true, shouldValidate: true })

      return
    }

    const [firstName = '', ...lastNameParts] = (user.name || '').trim().split(/\s+/)

    const identityValues = {
      first_name: firstName,
      last_name: lastNameParts.join(' '),
      email: user.email || ''
    }

    Object.entries(identityValues).forEach(([fieldName, value]) => {
      if (value && (!getValues(fieldName) || !getFieldState(fieldName).isDirty)) {
        setValue(fieldName, value, { shouldDirty: true, shouldValidate: true })
      }
    })
  }

  const handleClose = () => {
    if (!isSubmitting) onClose()
  }

  const submitForm = async values => {
    try {
      const payload = { ...values, user_id: values.user_id || null, locale }
      const result = staff ? await updateStaff(staff.id, payload) : await createStaff(payload)

      if (!result.success) {
        toast.error(result.error)

        return
      }

      toast.success(result.message)
      onSaved(result.data)
      onClose()
    } catch {
      toast.error(dictionary.messages.operationFailed)
    }
  }

  const fieldProps = name => ({
    error: Boolean(errors[name]),
    helperText: errors[name]?.message,
    disabled: isSubmitting,
    ...register(name)
  })

  return (
    <FormModal size='4xl' open={open} onClose={handleClose}>
      <div className='form-surface-header flex items-start justify-between gap-4 border-be border-divider p-6'>
        <div>
          <Typography variant='h5'>{staff ? dictionary.drawer.editTitle : dictionary.drawer.addTitle}</Typography>
          <Typography color='text.secondary'>{dictionary.drawer.description}</Typography>
        </div>
        <IconButton onClick={handleClose} disabled={isSubmitting} aria-label={dictionary.actions.close}>
          <i className='tabler-x' />
        </IconButton>
      </div>

      <form onSubmit={handleSubmit(submitForm)} noValidate className='flex min-bs-0 flex-1 flex-col'>
        <div className='form-surface-scroll flex flex-1 flex-col gap-6 p-6'>
          <FormSectionCards
            labels={[dictionary.sections.personal, dictionary.sections.employment, dictionary.sections.guarantor]}
          >
            {/* <SectionTitle>{dictionary.sections.personal}</SectionTitle> */}
            <Controller
              name='user_id'
              control={control}
              render={({ field }) => (
                <CustomTextField
                  {...field}
                  fullWidth
                  select
                  className='form-field-full'
                  label={dictionary.fields.systemUser}
                  value={field.value || ''}
                  onChange={event => handleSystemUserChange(event.target.value)}
                  disabled={isSubmitting}
                >
                  <MenuItem value=''>{dictionary.fields.noSystemUser}</MenuItem>
                  {availableUsers.map(user => (
                    <MenuItem key={user.id} value={user.id}>
                      {user.name || user.email}
                    </MenuItem>
                  ))}
                </CustomTextField>
              )}
            />

            <div className='grid grid-cols-12 gap-5'>
              <CustomTextField
                className='col-span-12 md:col-span-4'
                fullWidth
                label={dictionary.fields.firstName}
                {...fieldProps('first_name')}
              />
              <CustomTextField
                className='col-span-12 md:col-span-4'
                fullWidth
                label={dictionary.fields.lastName}
                {...fieldProps('last_name')}
              />
              <CustomTextField
                className='col-span-12 md:col-span-4'
                fullWidth
                label={dictionary.fields.fatherName}
                {...fieldProps('father_name')}
              />

              <CustomTextField
                className='col-span-12 md:col-span-4'
                fullWidth
                type='email'
                label={dictionary.fields.email}
                {...fieldProps('email')}
              />
              <CustomTextField
                className='col-span-12 md:col-span-4'
                fullWidth
                label={dictionary.fields.phone}
                {...fieldProps('phone')}
              />
              <CustomTextField
                className='col-span-12 md:col-span-4'
                fullWidth
                label={dictionary.fields.tazkiraNo}
                {...fieldProps('tazkira_no')}
              />

              <CustomTextField
                fullWidth
                multiline
                minRows={2}
                className='col-span-12'
                label={dictionary.fields.address}
                {...fieldProps('address')}
              />
            </div>

            <SectionTitle>{dictionary.sections.employment}</SectionTitle>
            <div className='grid grid-cols-12 gap-5'>
              <div className='col-span-12 md:col-span-6'>
                <Typography variant='body2' color='text.primary'>
                  {dictionary.fields.position}
                </Typography>
                <Controller
                  name='position'
                  control={control}
                  render={({ field }) => (
                    <CustomTextField
                      {...field}
                      fullWidth
                      select
                      value={field.value || ''}
                      aria-label={dictionary.fields.position}
                      error={Boolean(errors.position)}
                      helperText={errors.position?.message}
                      disabled={isSubmitting || positionsLoading}
                    >
                      <MenuItem value='' disabled>
                        {positionsLoading
                          ? dictionary.actions.loadingPositions
                          : availablePositions.length === 0
                            ? dictionary.actions.noPositions
                            : ''}
                      </MenuItem>
                      {availablePositions.map(position => (
                        <MenuItem key={position} value={position}>
                          {position}
                        </MenuItem>
                      ))}
                    </CustomTextField>
                  )}
                />
              </div>

              <div className='col-span-12 md:col-span-6'>
                <Controller
                  name='status'
                  control={control}
                  render={({ field }) => (
                    <CustomTextField
                      {...field}
                      fullWidth
                      select
                      label={dictionary.fields.status}
                      value={field.value || 'ACTIVE'}
                      disabled={isSubmitting}
                    >
                      {STAFF_STATUSES.map(status => (
                        <MenuItem key={status} value={status}>
                          {dictionary.status[status]}
                        </MenuItem>
                      ))}
                    </CustomTextField>
                  )}
                />
              </div>

              <div className='col-span-12 md:col-span-4'>
                <CustomTextField
                  fullWidth
                  type='number'
                  label={dictionary.fields.salary}
                  slotProps={{ htmlInput: { min: 0.01, step: 0.01 } }}
                  {...fieldProps('salary')}
                />
              </div>

              <div className='col-span-12 md:col-span-4'>
                <Controller
                  name='salary_currency'
                  control={control}
                  render={({ field }) => (
                    <CustomTextField
                      {...field}
                      fullWidth
                      select
                      label={dictionary.fields.currency}
                      value={field.value || baseCurrency}
                      error={Boolean(errors.salary_currency)}
                      helperText={errors.salary_currency?.message}
                      disabled={isSubmitting}
                    >
                      <MenuItem value='AFN'>AFN</MenuItem>
                      <MenuItem value='USD'>USD</MenuItem>
                    </CustomTextField>
                  )}
                />
              </div>

              <div className='col-span-12 md:col-span-4'>
                <NativeDateTimeInput
                  fullWidth
                  locale={locale}
                  label={dictionary.fields.joinDate}
                  {...fieldProps('join_date')}
                />
              </div>
            </div>

            <CustomTextField
              fullWidth
              multiline
              minRows={3}
              label={dictionary.fields.educations}
              {...fieldProps('educations')}
            />

            <SectionTitle>{dictionary.sections.guarantor}</SectionTitle>
            <div className='grid grid-cols-12 gap-5 [&>*]:col-span-12 md:[&>*]:col-span-4'>
              <CustomTextField fullWidth label={dictionary.fields.guarantorName} {...fieldProps('guarantor_name')} />
              <CustomTextField fullWidth label={dictionary.fields.guarantorPhone} {...fieldProps('guarantor_phone')} />
              <CustomTextField
                fullWidth
                label={dictionary.fields.guarantorLicense}
                {...fieldProps('guarantor_license')}
              />
            </div>
          </FormSectionCards>
        </div>

        <div className='form-surface-actions flex justify-end gap-3 p-6'>
          <Button variant='tonal' color='secondary' onClick={handleClose} disabled={isSubmitting}>
            {dictionary.actions.cancel}
          </Button>
          <Button type='submit' variant='contained' disabled={isSubmitting}>
            <LoadingButtonContent loading={isSubmitting} loadingLabel={dictionary.actions.saving}>
              {staff ? dictionary.actions.saveChanges : dictionary.actions.create}
            </LoadingButtonContent>
          </Button>
        </div>
      </form>
    </FormModal>
  )
}

export default StaffDrawer
