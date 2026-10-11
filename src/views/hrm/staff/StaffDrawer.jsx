'use client'

import { useEffect, useMemo, useState } from 'react'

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
import FileUpload from '@/components/common/FileUpload'
import FormModal from '@/components/dialogs/FormModal'
import FormSectionCards from '@/components/forms/FormSectionCards'
import NativeDateTimeInput from '@/components/inputs/NativeDateTimeInput'
import SearchableSelect from '@/components/ui/SearchableSelect'
import { createStaff, updateStaff } from '@/actions/hrm/staff'
import { getOptionsByCategory } from '@/actions/options'
import { createStaffSchema, STAFF_STATUSES } from '@/schemas/hrm/staff'
import { toDateInputValue } from '@/utils/contractDuration'

const PROFILE_IMAGE_ACCEPT = 'image/avif,image/bmp,image/gif,image/jpeg,image/jpg,image/png,image/webp,image/svg+xml'

const DEFAULT_VALUES = {
  first_name: '',
  last_name: '',
  father_name: '',
  email: '',
  phone: '',
  profile_image: '',
  address: '',
  tazkira_no: '',
  position: '',
  salary: '',
  salary_currency: 'AFN',
  join_date: toDateInputValue(new Date()),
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
    profile_image: staff.profile_image || '',
    address: staff.address || '',
    tazkira_no: staff.tazkira_no || '',
    position: staff.position || '',
    salary: staff.salary || '',
    salary_currency: staff.salary_currency || baseCurrency,
    join_date: staff.join_date ? toDateInputValue(staff.join_date) : toDateInputValue(new Date()),
    status: staff.status || 'ACTIVE',
    guarantor_name: staff.guarantor_name || '',
    guarantor_phone: staff.guarantor_phone || '',
    guarantor_license: staff.guarantor_license || '',
    educations: staff.educations || ''
  }
}

// FormSectionCards renders the heading; this component only marks section boundaries.
const SectionTitle = ({ children }) => children

const StaffDrawer = ({ open, staff, locale, dictionary, baseCurrency, onClose, onSaved }) => {
  const [positionOptions, setPositionOptions] = useState([])
  const [positionsLoading, setPositionsLoading] = useState(false)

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

  const handleClose = () => {
    if (!isSubmitting) onClose()
  }

  const submitForm = async values => {
    try {
      const payload = { ...values, locale }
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
            labels={[
              dictionary.sections.personal,
              dictionary.sections.employment,
              dictionary.sections.guarantor,
              dictionary.sections.profileImage
            ]}
          >
            <SectionTitle>{dictionary.sections.personal}</SectionTitle>
            <div className='grid grid-cols-12 gap-5'>
              <CustomTextField
                className='col-span-12 md:col-span-4'
                fullWidth
                required
                label={dictionary.fields.firstName}
                {...fieldProps('first_name')}
              />
              <CustomTextField
                className='col-span-12 md:col-span-4'
                fullWidth
                required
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
                required
                label={dictionary.fields.email}
                {...fieldProps('email')}
              />
              <CustomTextField
                className='col-span-12 md:col-span-4'
                fullWidth
                required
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
              <div className='col-span-12 md:col-span-4'>
                <Controller
                  name='position'
                  control={control}
                  render={({ field }) => (
                    <SearchableSelect
                      disabled={isSubmitting || positionsLoading}
                      error={Boolean(errors.position)}
                      helperText={errors.position?.message}
                      label={dictionary.fields.position}
                      loading={positionsLoading}
                      loadingText={dictionary.actions.loadingPositions}
                      noOptionsText={dictionary.actions.noPositions}
                      options={availablePositions}
                      required
                      value={field.value || ''}
                      onChange={field.onChange}
                    />
                  )}
                />
              </div>

              <div className='col-span-12 md:col-span-4'>
                <CustomTextField fullWidth label={dictionary.fields.educations} {...fieldProps('educations')} />
              </div>

              <div className='col-span-12 md:col-span-4'>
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
                  required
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
                      required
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
                <Controller
                  name='join_date'
                  control={control}
                  render={({ field }) => (
                    <NativeDateTimeInput
                      fullWidth
                      locale={locale}
                      required
                      label={dictionary.fields.joinDate}
                      name={field.name}
                      value={field.value || toDateInputValue(new Date())}
                      onBlur={field.onBlur}
                      onChange={event => field.onChange(event?.target?.value || '')}
                      disabled={isSubmitting}
                      error={Boolean(errors.join_date)}
                      helperText={errors.join_date?.message}
                    />
                  )}
                />
              </div>
            </div>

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

            <SectionTitle>{dictionary.sections.profileImage}</SectionTitle>
            <Controller
              name='profile_image'
              control={control}
              render={({ field }) => (
                <div className='max-is-[560px] rounded-xl border border-divider/70 bg-actionHover/40 p-3 sm:p-4'>
                  <FileUpload
                    compact
                    accept={PROFILE_IMAGE_ACCEPT}
                    disabled={isSubmitting}
                    label={dictionary.fields.profileImage}
                    maxSizeMB={4}
                    translations={dictionary.upload}
                    uploadType='profile'
                    value={field.value || ''}
                    onChange={value => field.onChange(value || '')}
                  />
                </div>
              )}
            />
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
