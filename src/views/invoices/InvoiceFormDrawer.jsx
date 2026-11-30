'use client'

import { useEffect, useMemo, useState } from 'react'

import { valibotResolver } from '@hookform/resolvers/valibot'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import IconButton from '@mui/material/IconButton'
import MenuItem from '@mui/material/MenuItem'
import Typography from '@mui/material/Typography'
import { Controller, useFieldArray, useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import { createInvoice, updateInvoice } from '@/actions/invoices'
import DateDurationHelper from '@/components/contracts/DateDurationHelper'
import FormModal from '@/components/dialogs/FormModal'
import FormSectionCards, { FormSectionTitle } from '@/components/forms/FormSectionCards'
import SearchableSelect from '@/components/ui/SearchableSelect'
import NativeDateTimeInput from '@/components/inputs/NativeDateTimeInput'
import LoadingButtonContent from '@/components/LoadingButtonContent'
import { createInvoiceSchema } from '@/schemas/invoices'
import { toDateInputValue } from '@/utils/contractDuration'
import { convertToBaseCurrency, formatCurrency, toFiniteNumber } from '@/utils/formatCurrency'

const REQUIRED_FIELDS = new Set(['amount', 'exchange_rate', 'issued_date', 'due_date'])
const EMPTY_ITEM = { description: '', quantity: '1', unit_price: '' }

const EMPTY_CLIENT = {
  company_name: '',
  primary_contact_name: '',
  email: '',
  phone: '',
  address: '',
  country_id: '',
  tax_number: '',
  account_manager_id: '',
  status: 'ACTIVE',
  notes: ''
}

const addDays = (value, days) => {
  const date = new Date(`${value}T00:00:00.000Z`)

  date.setUTCDate(date.getUTCDate() + days)

  return toDateInputValue(date)
}

const defaultStatus = statuses =>
  statuses.find(status => status.value === 'UNPAID')?.id ||
  statuses.find(status => status.is_default)?.id ||
  statuses.find(status => status.value !== 'PAID')?.id ||
  ''

const emptyValues = (options, invoiceType = 'CONTRACT') => {
  const issuedDate = toDateInputValue(new Date())

  return {
    invoice_type: invoiceType,
    contract_id: '',
    client_id: '',
    amount: '',
    items: invoiceType === 'DIRECT' ? [{ ...EMPTY_ITEM }] : [],
    new_client: undefined,
    currency: options.baseCurrency || 'AFN',
    exchange_rate: String(options.exchangeRate || '65'),
    issued_date: issuedDate,
    due_date: addDays(issuedDate, 30),
    status_id: defaultStatus(options.statuses)
  }
}

const InvoiceFormDrawer = ({
  open,
  invoice,
  invoiceType = 'CONTRACT',
  options,
  locale,
  dictionary,
  canQuickAddClient,
  onClose,
  onSaved
}) => {
  const resolvedInvoiceType = invoice?.invoice_type || invoiceType
  const isDirect = resolvedInvoiceType === 'DIRECT'
  const [durationId, setDurationId] = useState('')
  const [quickAddClient, setQuickAddClient] = useState(false)

  const hasPayments = Boolean(
    invoice?.payment_incomes?.length ||
      invoice?.payment_income ||
      ['PAID', 'PARTIALLY_PAID'].includes(invoice?.status.value)
  )

  const contractOptions = useMemo(() => {
    if (!invoice?.contract_id || options.contracts.some(contract => contract.id === invoice.contract_id)) {
      return options.contracts
    }

    return [
      ...options.contracts,
      {
        ...invoice.contract,
        client_id: invoice.client_id,
        client: invoice.client
      }
    ]
  }, [invoice, options.contracts])

  const clientOptions = useMemo(() => {
    if (!invoice?.client_id || options.clients.some(client => client.id === invoice.client_id)) return options.clients

    return [
      ...options.clients,
      {
        ...invoice.client,
        contact_person: invoice.client.primary_contact_name
      }
    ]
  }, [invoice, options.clients])

  const {
    control,
    clearErrors,
    handleSubmit,
    reset,
    setError,
    setValue,
    formState: { errors, isSubmitting }
  } = useForm({
    resolver: valibotResolver(createInvoiceSchema(dictionary.validation)),
    defaultValues: emptyValues(options, resolvedInvoiceType),
    mode: 'onBlur',
    reValidateMode: 'onChange'
  })

  const { fields: itemFields, append, remove } = useFieldArray({ control, name: 'items' })
  const contractAmount = useWatch({ control, name: 'amount' })
  const currency = useWatch({ control, name: 'currency' })
  const exchangeRate = useWatch({ control, name: 'exchange_rate' })
  const issuedDate = useWatch({ control, name: 'issued_date' })
  const dueDate = useWatch({ control, name: 'due_date' })
  const selectedContractId = useWatch({ control, name: 'contract_id' })
  const selectedClientId = useWatch({ control, name: 'client_id' })
  const quickClientValues = useWatch({ control, name: 'new_client' })
  const watchedItemsValue = useWatch({ control, name: 'items' })
  const watchedItems = useMemo(() => watchedItemsValue || [], [watchedItemsValue])

  const client =
    clientOptions.find(item => item.id === selectedClientId) ||
    (invoice?.client_id === selectedClientId ? invoice.client : null)

  const subtotal = useMemo(
    () =>
      isDirect
        ? watchedItems.reduce(
            (total, item) => total + toFiniteNumber(item?.quantity) * toFiniteNumber(item?.unit_price),
            0
          )
        : toFiniteNumber(contractAmount),
    [contractAmount, isDirect, watchedItems]
  )

  const grandTotal = subtotal

  const amountBase = useMemo(
    () => convertToBaseCurrency(grandTotal, currency, toFiniteNumber(exchangeRate), options.baseCurrency),
    [currency, exchangeRate, grandTotal, options.baseCurrency]
  )

  useEffect(() => {
    if (!open) return

    setDurationId('')
    setQuickAddClient(false)

    const resetValues = invoice
      ? {
          invoice_type: invoice.invoice_type || 'CONTRACT',
          contract_id: invoice.contract_id || '',
          client_id: invoice.client_id || '',
          amount: String(invoice.amount || ''),
          items:
            invoice.invoice_type === 'DIRECT'
              ? invoice.items.map(item => ({
                  description: item.description,
                  quantity: String(item.quantity),
                  unit_price: String(item.unit_price)
                }))
              : [],
          new_client: undefined,
          currency: invoice.currency || options.baseCurrency || 'AFN',
          exchange_rate: String(invoice.exchange_rate || options.exchangeRate || '65'),
          issued_date: toDateInputValue(invoice.issued_date),
          due_date: toDateInputValue(invoice.due_date),
          status_id: invoice.status_id || defaultStatus(options.statuses)
        }
      : emptyValues(options, resolvedInvoiceType)

    reset(resetValues)
  }, [invoice, open, options, reset, resolvedInvoiceType])

  const selectContract = contract => {
    setValue('contract_id', contract?.id || '', { shouldValidate: true })
    setValue('client_id', contract?.client_id || '', { shouldValidate: true })

    if (!contract) {
      setValue('amount', '', { shouldValidate: true })
      setValue('currency', options.baseCurrency || 'AFN', { shouldValidate: true })
      setValue('exchange_rate', String(options.exchangeRate || '65'), { shouldValidate: true })

      return
    }

    setValue('amount', String(contract.total_amount), { shouldValidate: true })
    setValue('currency', contract.currency || options.baseCurrency, { shouldValidate: true })
    setValue('exchange_rate', String(contract.exchange_rate || options.exchangeRate), { shouldValidate: true })
  }

  const toggleQuickAdd = () => {
    const nextValue = !quickAddClient

    setQuickAddClient(nextValue)
    clearErrors(['client_id', 'new_client'])
    setValue('client_id', '', { shouldDirty: true, shouldValidate: false })
    setValue('new_client', nextValue ? { ...EMPTY_CLIENT } : undefined, {
      shouldDirty: true,
      shouldValidate: false
    })
  }

  const submit = async values => {
    try {
      const payload = { ...values, invoice_type: resolvedInvoiceType, locale }
      const result = invoice ? await updateInvoice(invoice.id, payload) : await createInvoice(payload)

      if (!result?.success) {
        Object.entries(result?.fieldErrors || {}).forEach(([field, message]) => {
          setError(field, { type: 'server', message })
        })

        return toast.error(result?.error || dictionary.messages.operationFailed)
      }

      toast.success(result.message)
      onClose()
      await onSaved()
    } catch {
      toast.error(dictionary.messages.operationFailed)
    }
  }

  const showInvalidFormMessage = () =>
    toast.error(dictionary.validation.required || dictionary.messages.operationFailed)

  const field = (name, label, props = {}) => {
    const FieldComponent = props.type === 'date' ? NativeDateTimeInput : CustomTextField
    const resolvedProps = props.type === 'date' ? { ...props, type: undefined, locale } : props

    return (
      <Controller
        name={name}
        control={control}
        render={({ field: controllerField }) => (
          <FieldComponent
            {...controllerField}
            {...resolvedProps}
            required={REQUIRED_FIELDS.has(name)}
            value={controllerField.value ?? ''}
            label={label}
            error={Boolean(errors[name])}
            helperText={errors[name]?.message || resolvedProps.helperText}
          />
        )}
      />
    )
  }

  const directClientFields = [
    ['primary_contact_name', dictionary.direct.contactName, 'text'],
    ['company_name', dictionary.direct.companyName, 'text'],
    ['email', dictionary.direct.email, 'email'],
    ['phone', dictionary.direct.phone, 'tel']
  ]

  const displayedClient = quickAddClient
    ? {
        company_name: quickClientValues?.company_name,
        contact_person: quickClientValues?.primary_contact_name,
        email: quickClientValues?.email,
        phone: quickClientValues?.phone
      }
    : client

  const showClientDetails = Boolean(
    selectedClientId ||
      (quickAddClient && Object.values(displayedClient).some(value => typeof value === 'string' && value.trim()))
  )

  const submitDisabled = isSubmitting || (isDirect ? !selectedClientId && !quickAddClient : !selectedClientId)

  return (
    <FormModal size='4xl' open={open} onClose={isSubmitting ? undefined : onClose}>
      <div className='form-surface-header flex items-start justify-between gap-4 border-be border-divider p-5'>
        <div>
          <div className='mb-1 flex flex-wrap items-center gap-2'>
            <Typography variant='h5'>{invoice ? dictionary.form.editTitle : dictionary.form.createTitle}</Typography>
            <Chip
              size='small'
              variant='tonal'
              color={isDirect ? 'info' : 'primary'}
              label={isDirect ? dictionary.types.directBadge : dictionary.types.contractBadge}
            />
            {invoice && (
              <Chip
                size='small'
                variant='outlined'
                label={dictionary.fields.status + ': ' + (invoice.status?.label || invoice.status?.value || '')}
              />
            )}
          </div>
        </div>
        <IconButton onClick={onClose} disabled={isSubmitting}>
          <i className='tabler-x' />
        </IconButton>
      </div>
      <form
        onSubmit={handleSubmit(submit, showInvalidFormMessage)}
        className='form-surface-scroll flex flex-1 flex-col gap-5 p-5'
        noValidate
      >
        <FormSectionCards labels={[dictionary.tabs?.general || 'Invoice information']}>
          <FormSectionTitle>{dictionary.tabs?.general || 'Invoice & Client'}</FormSectionTitle>
          {isDirect ? (
            <>
              <div className='col-span-12 grid grid-cols-12 gap-4'>
                <div className='col-span-12 flex flex-col gap-3 md:col-span-4'>
                  <Controller
                    name='client_id'
                    control={control}
                    render={({ field: clientField }) => (
                      <SearchableSelect
                        disabled={hasPayments || quickAddClient}
                        error={Boolean(errors.client_id)}
                        getOptionLabel={option =>
                          [option.company_name, option.contact_person || option.primary_contact_name]
                            .filter(Boolean)
                            .join(' • ')
                        }
                        helperText={errors.client_id?.message}
                        label={dictionary.direct.selectClient}
                        options={clientOptions}
                        placeholder={dictionary.direct.searchClient}
                        required={!quickAddClient}
                        textFieldProps={{
                          sx: {
                            '& .MuiInputBase-input': {
                              direction: 'ltr',
                              textAlign: 'left'
                            }
                          }
                        }}
                        value={clientField.value || ''}
                        onChange={clientField.onChange}
                        filterOptions={(clientOptions, state) => {
                          const query = state.inputValue.toLowerCase().trim()

                          if (!query) return clientOptions

                          return clientOptions.filter(option =>
                            [option.company_name, option.contact_person, option.email, option.phone]
                              .filter(Boolean)
                              .some(value => value.toLowerCase().includes(query))
                          )
                        }}
                        renderOption={(props, option) => (
                          <li {...props} key={option.id} dir='ltr' className={`${props.className || ''} text-left`}>
                            <Typography variant='body2' className='truncate font-medium'>
                              {[option.company_name, option.contact_person || option.primary_contact_name]
                                .filter(Boolean)
                                .join(' • ')}
                            </Typography>
                          </li>
                        )}
                      />
                    )}
                  />
                  {!hasPayments && canQuickAddClient && (
                    <div>
                      <Button
                        size='small'
                        variant={quickAddClient ? 'contained' : 'tonal'}
                        color={quickAddClient ? 'primary' : 'secondary'}
                        startIcon={<i className={quickAddClient ? 'tabler-user-check' : 'tabler-user-plus'} />}
                        onClick={toggleQuickAdd}
                      >
                        {quickAddClient ? dictionary.direct.useExistingClient : dictionary.direct.quickAddClient}
                      </Button>
                    </div>
                  )}
                </div>
                <Controller
                  name='currency'
                  control={control}
                  render={({ field: currencyField }) => (
                    <CustomTextField
                      className='col-span-12 md:col-span-4'
                      {...currencyField}
                      select
                      required
                      disabled={hasPayments}
                      value={currencyField.value || options.baseCurrency || 'AFN'}
                      label={dictionary.fields.currency}
                      error={Boolean(errors.currency)}
                      helperText={errors.currency?.message}
                    >
                      <MenuItem value='AFN'>AFN</MenuItem>
                      <MenuItem value='USD'>USD</MenuItem>
                    </CustomTextField>
                  )}
                />
                {field('exchange_rate', dictionary.fields.exchangeRate, {
                  type: 'number',
                  disabled: hasPayments || currency === 'AFN',
                  inputProps: { min: 0, step: '0.0001' },
                  className: 'col-span-12 md:col-span-4'
                })}
              </div>
              {quickAddClient && (
                <div className='col-span-12 grid grid-cols-12 gap-3 rounded-lg border border-divider bg-actionHover p-4 [&>*]:col-span-12 sm:[&>*]:col-span-6'>
                  {directClientFields.map(([name, label, type]) => (
                    <Controller
                      key={name}
                      name={`new_client.${name}`}
                      control={control}
                      render={({ field: clientField }) => (
                        <CustomTextField
                          {...clientField}
                          required
                          type={type}
                          value={clientField.value || ''}
                          label={label}
                          error={Boolean(errors.new_client?.[name])}
                          helperText={errors.new_client?.[name]?.message}
                        />
                      )}
                    />
                  ))}
                </div>
              )}
              {showClientDetails && (
                <div className='col-span-12 rounded-lg border border-divider bg-paper p-4 shadow-sm' dir='ltr'>
                  <Typography variant='subtitle2' className='mb-3'>
                    {dictionary.direct.clientDetails}
                  </Typography>
                  <div className='grid grid-cols-1 gap-x-5 gap-y-3 sm:grid-cols-2'>
                    {[
                      [dictionary.direct.companyName, displayedClient.company_name],
                      [
                        dictionary.direct.contactName,
                        displayedClient.contact_person || displayedClient.primary_contact_name
                      ],
                      [dictionary.direct.email, displayedClient.email],
                      [dictionary.direct.phone, displayedClient.phone]
                    ].map(([label, value]) => (
                      <div key={label} className='min-is-0'>
                        <Typography variant='caption' color='text.secondary' className='block text-left'>
                          {label}
                        </Typography>
                        <Typography variant='body2' className='bidi-ltr truncate font-medium text-left'>
                          {value || '—'}
                        </Typography>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className='col-span-12 grid grid-cols-12 gap-4'>
              <Controller
                name='contract_id'
                control={control}
                render={({ field: contractField }) => (
                  <SearchableSelect
                    className='col-span-12 md:col-span-6'
                    disabled={hasPayments}
                    error={Boolean(errors.contract_id)}
                    getOptionLabel={option => `${option.contract_number} — ${option.title}`}
                    helperText={errors.contract_id?.message}
                    label={dictionary.fields.contract}
                    options={contractOptions}
                    required
                    value={contractField.value || ''}
                    onChange={(_, selected) => selectContract(selected)}
                    renderOption={(props, option) => (
                      <li {...props} key={option.id}>
                        <div>
                          <Typography variant='body2'>
                            {option.contract_number} — {option.title}
                          </Typography>
                          <Typography variant='caption' color='text.secondary'>
                            {option.client.company_name}
                          </Typography>
                        </div>
                      </li>
                    )}
                  />
                )}
              />
              <CustomTextField
                className='col-span-12 md:col-span-6'
                label={dictionary.fields.client}
                value={client?.company_name || ''}
                disabled
              />
            </div>
          )}

          {isDirect && <FormSectionTitle>{dictionary.tabs?.services || dictionary.direct.services}</FormSectionTitle>}
          {isDirect && (
            <div className='col-span-12 flex flex-col gap-3'>
              <div className='flex flex-wrap items-center justify-between gap-2'>
                <div>
                  <Typography variant='subtitle1'>{dictionary.direct.services}</Typography>
                </div>
                {!hasPayments && (
                  <Button
                    size='small'
                    variant='tonal'
                    startIcon={<i className='tabler-plus' />}
                    onClick={() => append({ ...EMPTY_ITEM })}
                  >
                    {dictionary.direct.addService}
                  </Button>
                )}
              </div>
              <div className='hidden overflow-x-auto rounded border border-divider md:block'>
                <table className='w-full table-fixed'>
                  <colgroup>
                    <col className='w-[44%]' />
                    <col className='w-[14%]' />
                    <col className='w-[18%]' />
                    <col className='w-[18%]' />
                    <col className='w-[6%]' />
                  </colgroup>
                  <thead className='bg-actionHover text-start text-sm'>
                    <tr>
                      <th className='p-3'>{dictionary.direct.serviceName}</th>
                      <th className='p-3'>{dictionary.direct.quantity}</th>
                      <th className='p-3'>{dictionary.direct.unitPrice}</th>
                      <th className='p-3 text-end'>{dictionary.direct.rowTotal}</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {itemFields.map((item, index) => {
                      const row = watchedItems[index] || EMPTY_ITEM
                      const rowTotal = toFiniteNumber(row.quantity) * toFiniteNumber(row.unit_price)

                      return (
                        <tr key={item.id} className='border-bs border-divider'>
                          <td className='p-2'>
                            <Controller
                              name={`items.${index}.description`}
                              control={control}
                              render={({ field: itemField }) => (
                                <CustomTextField
                                  {...itemField}
                                  required
                                  disabled={hasPayments}
                                  value={itemField.value || ''}
                                  label={dictionary.direct.serviceName}
                                  error={Boolean(errors.items?.[index]?.description)}
                                  helperText={errors.items?.[index]?.description?.message}
                                />
                              )}
                            />
                          </td>
                          <td className='p-2'>
                            <Controller
                              name={`items.${index}.quantity`}
                              control={control}
                              render={({ field: itemField }) => (
                                <CustomTextField
                                  {...itemField}
                                  required
                                  disabled={hasPayments}
                                  type='number'
                                  value={itemField.value || ''}
                                  label={dictionary.direct.quantity}
                                  inputProps={{ min: 0.01, step: '0.01' }}
                                  error={Boolean(errors.items?.[index]?.quantity)}
                                  helperText={errors.items?.[index]?.quantity?.message}
                                />
                              )}
                            />
                          </td>
                          <td className='p-2'>
                            <Controller
                              name={`items.${index}.unit_price`}
                              control={control}
                              render={({ field: itemField }) => (
                                <CustomTextField
                                  {...itemField}
                                  required
                                  disabled={hasPayments}
                                  type='number'
                                  value={itemField.value || ''}
                                  label={dictionary.direct.unitPrice}
                                  inputProps={{ min: 0.01, step: '0.01' }}
                                  error={Boolean(errors.items?.[index]?.unit_price)}
                                  helperText={errors.items?.[index]?.unit_price?.message}
                                />
                              )}
                            />
                          </td>
                          <td className='p-3 text-end font-semibold'>{formatCurrency(rowTotal, locale, currency)}</td>
                          <td>
                            <IconButton
                              color='error'
                              disabled={hasPayments || itemFields.length === 1}
                              aria-label={dictionary.direct.removeService}
                              onClick={() => remove(index)}
                            >
                              <i className='tabler-trash' />
                            </IconButton>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
              <div className='flex flex-col gap-3 md:hidden'>
                {itemFields.map((item, index) => {
                  const row = watchedItems[index] || EMPTY_ITEM
                  const rowTotal = toFiniteNumber(row.quantity) * toFiniteNumber(row.unit_price)

                  return (
                    <div
                      key={item.id}
                      className='grid grid-cols-12 items-start gap-3 rounded-lg border border-divider bg-actionSelected p-4 shadow-sm transition-[border-color,box-shadow,background-color] hover:border-textSecondary/30 hover:shadow-md'
                    >
                      <Controller
                        name={`items.${index}.description`}
                        control={control}
                        render={({ field: itemField }) => (
                          <CustomTextField
                            {...itemField}
                            required
                            disabled={hasPayments}
                            value={itemField.value || ''}
                            label={dictionary.direct.serviceName}
                            className='col-span-12'
                            error={Boolean(errors.items?.[index]?.description)}
                            helperText={errors.items?.[index]?.description?.message}
                          />
                        )}
                      />
                      <Controller
                        name={`items.${index}.quantity`}
                        control={control}
                        render={({ field: itemField }) => (
                          <CustomTextField
                            {...itemField}
                            required
                            disabled={hasPayments}
                            type='number'
                            value={itemField.value || ''}
                            label={dictionary.direct.quantity}
                            className='col-span-6'
                            inputProps={{ min: 0.01, step: '0.01' }}
                            error={Boolean(errors.items?.[index]?.quantity)}
                            helperText={errors.items?.[index]?.quantity?.message}
                          />
                        )}
                      />
                      <Controller
                        name={`items.${index}.unit_price`}
                        control={control}
                        render={({ field: itemField }) => (
                          <CustomTextField
                            {...itemField}
                            required
                            disabled={hasPayments}
                            type='number'
                            value={itemField.value || ''}
                            label={dictionary.direct.unitPrice}
                            className='col-span-6'
                            inputProps={{ min: 0.01, step: '0.01' }}
                            error={Boolean(errors.items?.[index]?.unit_price)}
                            helperText={errors.items?.[index]?.unit_price?.message}
                          />
                        )}
                      />
                      <div className='col-span-6 flex min-h-10 flex-col justify-center'>
                        <Typography variant='caption' color='text.secondary'>
                          {dictionary.direct.rowTotal}
                        </Typography>
                        <Typography variant='body2' className='font-semibold'>
                          {formatCurrency(rowTotal, locale, currency)}
                        </Typography>
                      </div>
                      <div className='col-span-6 flex min-h-10 items-end justify-end'>
                        <IconButton
                          color='error'
                          disabled={hasPayments || itemFields.length === 1}
                          aria-label={dictionary.direct.removeService}
                          onClick={() => remove(index)}
                        >
                          <i className='tabler-trash' />
                        </IconButton>
                      </div>
                    </div>
                  )
                })}
              </div>
              {errors.items?.message && (
                <Typography variant='caption' color='error'>
                  {errors.items.message}
                </Typography>
              )}
            </div>
          )}
          {isDirect && (
            <div className='col-span-12 w-full rounded border border-primary/20 bg-primaryLighter p-4'>
              <div className='flex justify-between gap-4 py-1'>
                <Typography color='text.secondary'>{dictionary.direct.subtotal}</Typography>
                <Typography className='font-medium'>{formatCurrency(subtotal, locale, currency)}</Typography>
              </div>
              <div className='mt-2 flex justify-between gap-4 border-bs border-primary/20 pt-3'>
                <Typography variant='subtitle1'>{dictionary.direct.grandTotal}</Typography>
                <Typography variant='h6' color='primary'>
                  {formatCurrency(grandTotal, locale, currency)}
                </Typography>
              </div>
              <div className='mt-2 flex justify-between gap-4'>
                <Typography variant='caption' color='text.secondary'>
                  {dictionary.form.baseAmount.replace('{currency}', options.baseCurrency)}
                </Typography>
                <Typography variant='caption' className='font-semibold'>
                  {formatCurrency(amountBase, locale, options.baseCurrency)}
                </Typography>
              </div>
            </div>
          )}

          {!isDirect && <FormSectionTitle>{dictionary.tabs?.financial || 'Amounts'}</FormSectionTitle>}
          {!isDirect && (
            <div className='grid grid-cols-12 gap-4 [&>*]:col-span-12 sm:[&>*]:col-span-6 md:[&>*]:col-span-4'>
              {field('amount', dictionary.fields.amount, {
                type: 'number',
                disabled: true,
                inputProps: { min: 0, step: '0.01' }
              })}
              <Controller
                name='currency'
                control={control}
                render={({ field: currencyField }) => (
                  <CustomTextField
                    {...currencyField}
                    select
                    required
                    disabled={hasPayments || Boolean(selectedContractId)}
                    value={currencyField.value || options.baseCurrency || 'AFN'}
                    label={dictionary.fields.currency}
                    error={Boolean(errors.currency)}
                    helperText={errors.currency?.message}
                  >
                    <MenuItem value='AFN'>AFN</MenuItem>
                    <MenuItem value='USD'>USD</MenuItem>
                  </CustomTextField>
                )}
              />
              {field('exchange_rate', dictionary.fields.exchangeRate, {
                type: 'number',
                disabled: hasPayments || Boolean(selectedContractId) || currency === 'AFN',
                inputProps: { min: 0, step: '0.0001' }
              })}
            </div>
          )}

          {!isDirect && (
            <div className='rounded border border-primary/20 bg-primaryLighter p-4'>
              <Typography variant='caption' color='text.secondary'>
                {dictionary.form.baseAmount.replace('{currency}', options.baseCurrency)}
              </Typography>
              <Typography variant='h6'>{formatCurrency(amountBase, locale, options.baseCurrency)}</Typography>
            </div>
          )}

          <FormSectionTitle>{dictionary.tabs?.paymentDates || 'Payment Dates'}</FormSectionTitle>
          <div className='grid grid-cols-12 gap-4 [&>*]:col-span-12 md:[&>*]:col-span-4'>
            {field('issued_date', dictionary.fields.issueDate, {
              type: 'date',
              slotProps: { inputLabel: { shrink: true } }
            })}
            <DateDurationHelper
              labels={dictionary.durationHelper}
              startDate={issuedDate}
              endDate={dueDate}
              durationId={durationId}
              durationOptions={options.durationOptions || []}
              locale={locale}
              onDurationChange={setDurationId}
              onEndDateChange={value => setValue('due_date', value, { shouldDirty: true, shouldValidate: true })}
            />
            {field('due_date', dictionary.fields.dueDate, {
              type: 'date',
              slotProps: {
                inputLabel: { shrink: true }
              },
              sx: {
                '& .MuiPickersInputBase-root': {
                  backgroundColor: 'var(--mui-palette-background-paper) !important'
                }
              }
            })}
          </div>
        </FormSectionCards>
        <div className='form-surface-actions -mx-5 -mb-5 mt-auto flex justify-end gap-3 px-5 pt-5'>
          <Button variant='tonal' color='secondary' onClick={onClose} disabled={isSubmitting}>
            {dictionary.actions.cancel}
          </Button>
          <Button type='submit' variant='contained' disabled={submitDisabled}>
            <LoadingButtonContent loading={isSubmitting} loadingLabel={dictionary.actions.saving}>
              {invoice ? dictionary.actions.save : dictionary.actions.create}
            </LoadingButtonContent>
          </Button>
        </div>
      </form>
    </FormModal>
  )
}

export default InvoiceFormDrawer
