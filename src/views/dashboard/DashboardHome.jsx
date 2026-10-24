'use client'

import { useId, useMemo, useRef, useState } from 'react'

import Link from 'next/link'

import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import MenuItem from '@mui/material/MenuItem'
import Select from '@mui/material/Select'
import Skeleton from '@mui/material/Skeleton'
import Typography from '@mui/material/Typography'

import CustomTextField from '@core/components/mui/TextField'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  XAxis,
  YAxis
} from '@/libs/Recharts'
import { getDashboardData } from '@/actions/dashboard'
import UserAvatar from '@/components/common/UserAvatar'
import DualCurrencyAmount from '@/components/currency/DualCurrencyAmount'
import CustomDatePicker from '@/components/inputs/CustomDatePicker'
import DashboardSkeleton from '@/views/dashboard/DashboardSkeleton'
import { useCurrency } from '@/contexts/CurrencyContext'
import { formatAfghanDate, formatAfghanTime, getAppLocale } from '@/utils/afghanDate'
import { DASHBOARD_PERIOD_KEYS, DASHBOARD_PERIOD_OPTIONS, getDashboardPresetDates } from '@/utils/dashboardPeriod'
import { formatCurrency } from '@/utils/formatCurrency'

const COLORS = {
  primary: 'var(--mui-palette-primary-main)',
  success: 'var(--mui-palette-success-main)',
  warning: 'var(--mui-palette-warning-main)',
  error: 'var(--mui-palette-error-main)',
  info: 'var(--mui-palette-info-main)',
  secondary: 'var(--mui-palette-secondary-main)'
}

const TONE_CLASSES = {
  primary: 'bg-primaryLighter text-primary',
  success: 'bg-successLighter text-success',
  warning: 'bg-secondaryLighter text-warning',
  error: 'bg-errorLighter text-error',
  info: 'bg-infoLighter text-info',
  secondary: 'bg-secondaryLighter text-secondary'
}

const resolveColor = color => {
  if (/^#[0-9a-f]{6}$/i.test(color || '')) return color

  return COLORS[color?.toLowerCase()] || COLORS.primary
}

const replace = (text, values = {}) =>
  Object.entries(values).reduce((result, [key, value]) => result.replaceAll(`{${key}}`, value), text)

const useFormatters = locale =>
  useMemo(() => {
    const resolvedLocale = getAppLocale(locale)

    return {
      number: value => new Intl.NumberFormat(resolvedLocale, { maximumFractionDigits: 1 }).format(Number(value || 0)),
      compact: value =>
        new Intl.NumberFormat(resolvedLocale, { notation: 'compact', maximumFractionDigits: 1 }).format(
          Number(value || 0)
        ),
      date: value => formatAfghanDate(value, locale, { dateStyle: 'medium' }),
      time: value => formatAfghanTime(value, locale)
    }
  }, [locale])

const PanelHeader = ({ title, subtitle, action }) => (
  <div className='flex flex-wrap items-start justify-between gap-3 px-4 pb-2 pt-4 sm:px-5'>
    <div className='min-is-0'>
      <Typography variant='subtitle1' className='font-semibold text-textPrimary'>
        {title}
      </Typography>
      {subtitle && (
        <Typography variant='caption' color='text.secondary'>
          {subtitle}
        </Typography>
      )}
    </div>
    {action}
  </div>
)

const EmptyInline = ({ message }) => (
  <div className='mx-4 mb-4 flex h-12 items-center justify-center gap-2 rounded-lg bg-actionHover px-3 text-textSecondary'>
    <i className='tabler-circle-check text-success' aria-hidden='true' />
    <Typography variant='caption'>{message}</Typography>
  </div>
)

const MiniSparkline = ({ values, color, variant = 'area' }) => {
  const id = useId().replaceAll(':', '')
  const data = (values?.length ? values : [0, 0]).map((value, index) => ({ index, value: Number(value || 0) }))
  const stroke = resolveColor(color)

  return (
    <ResponsiveContainer width='100%' height='100%' initialDimension={{ width: 120, height: 56 }}>
      {variant === 'bar' ? (
        <BarChart data={data} margin={{ top: 8, right: 0, bottom: 0, left: 0 }}>
          <Bar dataKey='value' fill={stroke} fillOpacity={0.7} radius={[3, 3, 0, 0]} isAnimationActive={false} />
        </BarChart>
      ) : (
        <AreaChart data={data} margin={{ top: 8, right: 0, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id={`spark-${id}`} x1='0' y1='0' x2='0' y2='1'>
              <stop offset='0%' stopColor={stroke} stopOpacity={0.3} />
              <stop offset='100%' stopColor={stroke} stopOpacity={0} />
            </linearGradient>
          </defs>
          <Area
            type='monotone'
            dataKey='value'
            stroke={stroke}
            strokeWidth={2.25}
            fill={`url(#spark-${id})`}
            dot={false}
            isAnimationActive={false}
          />
        </AreaChart>
      )}
    </ResponsiveContainer>
  )
}

const KpiCard = ({ title, value, hint, trend, series, color = 'primary', icon, variant, inverseTrend = false }) => (
  <Card className='h-[154px] border border-divider/70 shadow-sm'>
    <CardContent className='flex h-full flex-col p-3'>
      <div className='flex items-start justify-between gap-3'>
        <div className='min-is-0'>
          <Typography variant='caption' color='text.secondary' className='font-semibold uppercase tracking-wide'>
            {title}
          </Typography>
          <Typography variant='h5' className='mt-1 truncate font-bold tracking-tight'>
            {value}
          </Typography>
        </div>
        <span
          className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${TONE_CLASSES[color] || TONE_CLASSES.primary}`}
        >
          <i className={`${icon} text-xl`} aria-hidden='true' />
        </span>
      </div>
      <div className='mt-auto flex items-end justify-between gap-3'>
        {typeof trend === 'number' && (
          <span
            className={`mb-1 inline-flex shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
              (inverseTrend ? trend <= 0 : trend >= 0) ? 'bg-successLighter text-success' : 'bg-errorLighter text-error'
            }`}
          >
            {trend >= 0 ? '+' : ''}
            {trend.toFixed(1)}%
          </span>
        )}
        <div className='h-12 min-is-[92px] flex-1'>
          <MiniSparkline values={series} color={color} variant={variant} />
        </div>
      </div>
      <Typography variant='caption' color='text.secondary' className='mt-1 block w-full truncate'>
        {hint}
      </Typography>
    </CardContent>
  </Card>
)

const KpiStrip = ({ items }) => (
  <div
    data-tour='stats'
    className='no-scrollbar flex w-full snap-x items-center gap-4 overflow-x-auto pb-3 md:pb-0 xl:grid xl:grid-cols-4 xl:overflow-visible'
  >
    {items.map(({ key, ...item }) => (
      <div key={key} className='min-w-[265px] snap-start md:w-full md:min-w-0'>
        <KpiCard {...item} />
      </div>
    ))}
  </div>
)

const ChartLoading = () => (
  <div className='flex h-[320px] items-end gap-3 px-5 pb-5'>
    {[55, 70, 48, 84, 60, 92, 75, 88].map((height, index) => (
      <Skeleton key={index} variant='rounded' className='flex-1' height={`${height}%`} animation='wave' />
    ))}
  </div>
)

const tooltipStyle = {
  background: 'var(--mui-palette-background-paper)',
  border: '1px solid var(--mui-palette-divider)',
  borderRadius: 12,
  boxShadow: 'var(--mui-customShadows-md)'
}

const tooltipTextStyle = { color: 'var(--mui-palette-text-primary)' }
const legendStyle = { color: 'var(--mui-palette-text-secondary)' }

const CashFlowChart = ({ data, currency, locale, dictionary, loading }) => {
  const isRtl = locale === 'fa' || locale === 'ps'
  const chartData = data?.length ? data : [{ month: '', income: 0, expense: 0 }]

  return (
    <Card data-tour='cash-flow-chart' className='h-full border border-divider/70 shadow-sm'>
      <PanelHeader title={dictionary.cashFlow.title} subtitle={dictionary.cashFlow.subtitle} />
      {loading ? (
        <ChartLoading />
      ) : (
        <div className='h-[320px] px-1 pb-4 sm:px-4'>
          <ResponsiveContainer width='100%' height='100%' initialDimension={{ width: 760, height: 320 }}>
            <AreaChart
              data={chartData}
              margin={isRtl ? { top: 12, right: -8, left: 8, bottom: 0 } : { top: 12, right: 8, left: -8, bottom: 0 }}
            >
              <defs>
                <linearGradient id='cashIncome' x1='0' y1='0' x2='0' y2='1'>
                  <stop offset='0%' stopColor={COLORS.primary} stopOpacity={0.32} />
                  <stop offset='100%' stopColor={COLORS.primary} stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid
                stroke='var(--mui-palette-divider)'
                strokeOpacity={0.55}
                strokeDasharray='3 3'
                vertical={false}
              />
              <XAxis
                dataKey='month'
                reversed={isRtl}
                axisLine={false}
                tickLine={false}
                tick={{ fill: 'var(--mui-palette-text-secondary)', fontSize: 11 }}
              />
              <YAxis
                orientation={isRtl ? 'right' : 'left'}
                axisLine={false}
                tickLine={false}
                width={58}
                tick={{ fill: 'var(--mui-palette-text-secondary)', fontSize: 11 }}
                tickFormatter={value => new Intl.NumberFormat(locale, { notation: 'compact' }).format(value)}
              />
              <ChartTooltip
                contentStyle={tooltipStyle}
                labelStyle={{ ...tooltipTextStyle, direction: isRtl ? 'rtl' : 'ltr' }}
                itemStyle={{ ...tooltipTextStyle, direction: isRtl ? 'rtl' : 'ltr' }}
                formatter={(value, name) => [
                  formatCurrency(value, locale, currency),
                  name === 'income' ? dictionary.cashFlow.income : dictionary.cashFlow.expenses
                ]}
              />
              <Legend
                wrapperStyle={{ ...legendStyle, direction: isRtl ? 'rtl' : 'ltr' }}
                formatter={name => (name === 'income' ? dictionary.cashFlow.income : dictionary.cashFlow.expenses)}
              />
              <Area
                type='monotone'
                dataKey='income'
                stroke={COLORS.primary}
                strokeWidth={2.5}
                fill='url(#cashIncome)'
              />
              <Line
                type='monotone'
                dataKey='expense'
                stroke={COLORS.error}
                strokeWidth={2.2}
                strokeDasharray='7 5'
                dot={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  )
}

const DistributionChart = ({ finance, currency, locale, dictionary }) => {
  const [view, setView] = useState('income')

  const data = view === 'income' ? finance.incomeDistribution : finance.expenseDistribution

  const chartData = data.length
    ? data
    : [{ id: 'empty', label: dictionary.distribution.total, value: 0, color: 'secondary' }]

  const total = chartData.reduce((sum, item) => sum + Number(item.value || 0), 0)

  return (
    <Card className='h-full border border-divider/70 shadow-sm'>
      <PanelHeader
        title={dictionary.distribution.title}
        subtitle={dictionary.distribution.subtitle}
        action={
          <div className='flex rounded-lg bg-actionHover p-1'>
            {['income', 'expense'].map(option => (
              <Button
                key={option}
                size='small'
                variant={view === option ? 'contained' : 'text'}
                color={view === option ? 'primary' : 'secondary'}
                className='min-is-0 px-2.5 text-xs'
                onClick={() => setView(option)}
              >
                {dictionary.distribution[option]}
              </Button>
            ))}
          </div>
        }
      />
      <div className='grid min-h-[320px] grid-cols-1 items-center gap-2 px-3 pb-4 sm:grid-cols-[minmax(190px,0.9fr)_1.1fr]'>
        <div className='relative h-[230px]'>
          {!total && (
            <div
              aria-hidden='true'
              className='pointer-events-none absolute left-1/2 top-1/2 size-[184px] -translate-x-1/2 -translate-y-1/2 rounded-full border-[24px] border-divider'
            />
          )}
          <div className='pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center pt-1'>
            <Typography variant='h6' className='font-bold'>
              {formatCurrency(total, locale, currency)}
            </Typography>
            <Typography variant='caption' color='text.secondary'>
              {dictionary.distribution.total}
            </Typography>
          </div>
          <ResponsiveContainer width='100%' height='100%' initialDimension={{ width: 240, height: 230 }}>
            <PieChart>
              <Pie
                data={chartData}
                dataKey='value'
                cx='50%'
                cy='50%'
                innerRadius={68}
                outerRadius={92}
                paddingAngle={3}
                stroke='none'
              >
                {chartData.map(item => (
                  <Cell key={item.id} fill={resolveColor(item.color)} />
                ))}
              </Pie>
              <ChartTooltip
                contentStyle={tooltipStyle}
                labelStyle={tooltipTextStyle}
                itemStyle={tooltipTextStyle}
                formatter={value => formatCurrency(value, locale, currency)}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className='flex flex-col gap-2.5'>
          {chartData.slice(0, 6).map(item => (
            <div key={item.id} className='flex items-center justify-between gap-3'>
              <div className='flex min-is-0 items-center gap-2'>
                <span
                  className='size-2.5 shrink-0 rounded-full'
                  style={{ backgroundColor: resolveColor(item.color) }}
                />
                <Typography variant='body2' className='truncate'>
                  {item.label}
                </Typography>
              </div>
              <Typography variant='caption' className='whitespace-nowrap font-semibold'>
                {total ? Math.round((item.value / total) * 100) : 0}%
              </Typography>
            </div>
          ))}
        </div>
      </div>
    </Card>
  )
}

const DenseRow = ({ icon, color = 'primary', title, subtitle, value, action }) => (
  <div className='flex min-is-0 items-center gap-3 py-2.5'>
    <span
      className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${TONE_CLASSES[color] || TONE_CLASSES.primary}`}
    >
      <i className={`${icon} text-base`} aria-hidden='true' />
    </span>
    <div className='min-is-0 flex-1'>
      <Typography variant='body2' className='truncate font-medium'>
        {title}
      </Typography>
      <Typography variant='caption' color='text.secondary' className='block truncate'>
        {subtitle}
      </Typography>
    </div>
    {value && (
      <Typography variant='caption' className='whitespace-nowrap font-bold'>
        {value}
      </Typography>
    )}
    {action}
  </div>
)

const OutstandingCard = ({ items, dictionary, locale, currency, formatters }) => (
  <Card className='border border-divider/70 shadow-sm'>
    <PanelHeader
      title={dictionary.urgent.outstanding}
      subtitle={dictionary.urgent.outstandingHint}
      action={
        <Button component={Link} href={`/${locale}/finance/income`} size='small' variant='text'>
          {dictionary.common.viewAll}
        </Button>
      }
    />
    {items.length ? (
      <div className='divide-y divide-divider px-4 pb-2'>
        {items.map(item => (
          <DenseRow
            key={item.id}
            icon='tabler-receipt-2'
            color='warning'
            title={item.title}
            subtitle={`${item.reference} · ${replace(dictionary.urgent.due, { date: formatters.date(item.dueDate) })}`}
            value={
              <DualCurrencyAmount
                amount={item.amount}
                amountBase={item.amountBase}
                currency={item.currency}
                exchangeRate={item.exchangeRate}
                locale={locale}
                className='items-end'
              />
            }
            action={
              <Button
                component={Link}
                href={`/${locale}/finance/income`}
                size='small'
                variant='tonal'
                className='min-is-0 px-2'
              >
                <i className='tabler-arrow-up-right text-base' />
              </Button>
            }
          />
        ))}
      </div>
    ) : (
      <EmptyInline message={dictionary.urgent.noOutstanding} />
    )}
  </Card>
)

const ContractExpiryCard = ({ items, dictionary, locale, formatters }) => (
  <Card className='border border-divider/70 shadow-sm'>
    <PanelHeader title={dictionary.urgent.contracts} subtitle={dictionary.urgent.contractsHint} />
    {items.length ? (
      <div className='divide-y divide-divider px-4 pb-2'>
        {items.map(item => (
          <DenseRow
            key={item.id}
            icon='tabler-file-time'
            color='error'
            title={item.clientName || item.title}
            subtitle={`${item.contract_number} · ${item.title}`}
            value={formatters.date(item.endDate)}
          />
        ))}
      </div>
    ) : (
      <EmptyInline message={dictionary.urgent.noContracts} />
    )}
  </Card>
)

const DashboardHome = ({ initialData, dictionary }) => {
  const [data, setData] = useState(initialData)
  const [isPending, setIsPending] = useState(false)
  const [periodKey, setPeriodKey] = useState(initialData.period?.key || DASHBOARD_PERIOD_KEYS.THIS_MONTH)

  const [customRange, setCustomRange] = useState({
    startDate: initialData.period?.startDate || '',
    endDate: initialData.period?.endDate || ''
  })

  const requestId = useRef(0)
  const formatters = useFormatters(data.locale)
  const { currentCurrency: currency, convertCurrency } = useCurrency()

  const finance = useMemo(() => {
    if (!data.finance) return null

    const convert = value => convertCurrency(value, 'AFN')
    const { kpis } = data.finance

    return {
      ...data.finance,
      kpis: {
        ...kpis,
        netProfit: convert(kpis.netProfit),
        revenue: convert(kpis.revenue),
        pendingRevenue: convert(kpis.pendingRevenue),
        expenses: convert(kpis.expenses),
        netSparkline: kpis.netSparkline.map(convert),
        revenueSparkline: kpis.revenueSparkline.map(convert),
        expenseSparkline: kpis.expenseSparkline.map(convert)
      },
      cashFlow: data.finance.cashFlow.map(row => ({
        ...row,
        income: convert(row.income),
        expense: convert(row.expense),
        operatingExpense: convert(row.operatingExpense),
        salary: convert(row.salary),
        net: convert(row.net)
      })),
      incomeDistribution: data.finance.incomeDistribution.map(item => ({ ...item, value: convert(item.value) })),
      expenseDistribution: data.finance.expenseDistribution.map(item => ({ ...item, value: convert(item.value) }))
    }
  }, [convertCurrency, data.finance])

  const operations = data.operations
  const workforce = data.workforce
  const personal = data.personal

  const refresh = async filter => {
    const activeRequestId = ++requestId.current

    setIsPending(true)

    try {
      const result = await getDashboardData({ locale: data.locale, ...filter })

      if (activeRequestId === requestId.current && result.success) {
        setData(result.data)

        if (result.data.period.key !== DASHBOARD_PERIOD_KEYS.CUSTOM) {
          setCustomRange({ startDate: result.data.period.startDate || '', endDate: result.data.period.endDate || '' })
        }
      }
    } finally {
      if (activeRequestId === requestId.current) setIsPending(false)
    }
  }

  const filterFor = key => {
    if (key === DASHBOARD_PERIOD_KEYS.CUSTOM) return { period: key, ...customRange }

    return { period: key, ...getDashboardPresetDates(key) }
  }

  const changePeriod = event => {
    const nextPeriod = event.target.value

    setPeriodKey(nextPeriod)

    if (nextPeriod !== DASHBOARD_PERIOD_KEYS.CUSTOM) refresh(filterFor(nextPeriod))
  }

  const changeCustomDate = field => value => {
    const nextRange = { ...customRange, [field]: value }

    setCustomRange(nextRange)

    if (nextRange.startDate && nextRange.endDate && nextRange.startDate <= nextRange.endDate) {
      refresh({ period: DASHBOARD_PERIOD_KEYS.CUSTOM, ...nextRange })
    }
  }

  if (isPending) {
    return (
      <DashboardSkeleton
        label={dictionary.common.refreshing || dictionary.common.refresh}
        showCustomRange={periodKey === DASHBOARD_PERIOD_KEYS.CUSTOM}
      />
    )
  }

  const executiveKpis = [
    finance && {
      key: 'net',
      title: dictionary.kpis.netProfit,
      value: formatCurrency(finance.kpis.netProfit, data.locale, currency),
      hint: dictionary.kpis.netProfitHint,
      trend: finance.kpis.netGrowth,
      series: finance.kpis.netSparkline,
      color: 'success',
      icon: 'tabler-chart-line'
    },
    finance && {
      key: 'revenue',
      title: dictionary.kpis.revenue,
      value: formatCurrency(finance.kpis.revenue, data.locale, currency),
      hint: replace(dictionary.kpis.revenueHint, {
        amount: formatCurrency(finance.kpis.pendingRevenue, data.locale, currency)
      }),
      trend: finance.kpis.revenueGrowth,
      series: finance.kpis.revenueSparkline,
      color: 'primary',
      icon: 'tabler-cash-banknote',
      variant: 'bar'
    },
    finance && {
      key: 'expenses',
      title: dictionary.kpis.expenses,
      value: formatCurrency(finance.kpis.expenses, data.locale, currency),
      hint: dictionary.kpis.expensesHint,
      trend: finance.kpis.expenseGrowth,
      series: finance.kpis.expenseSparkline,
      color: 'error',
      icon: 'tabler-receipt-2',
      variant: 'bar',
      inverseTrend: true
    },
    operations && {
      key: 'operations',
      title: dictionary.kpis.operations,
      value: operations.ratio,
      hint: replace(dictionary.kpis.operationsHint, {
        projects: operations.activeProjects,
        tasks: operations.pendingTasks
      }),
      series: operations.sparkline,
      color: 'warning',
      icon: 'tabler-briefcase-2'
    },
    workforce &&
      !operations && {
        key: 'workforce',
        title: dictionary.kpis.workforce,
        value: `${workforce.checkedIn} / ${workforce.active}`,
        hint: replace(dictionary.kpis.workforceHint, { rate: workforce.attendanceRate }),
        series: workforce.sparkline,
        color: 'success',
        icon: 'tabler-users-group'
      }
  ].filter(Boolean)

  const personalKpis = personal
    ? [
        {
          key: 'tasks',
          title: dictionary.personal.openTasks,
          value: personal.openTasks,
          hint: dictionary.personal.assigned,
          series: [0, personal.openTasks],
          color: 'primary',
          icon: 'tabler-list-check'
        },
        {
          key: 'overdue',
          title: dictionary.personal.overdue,
          value: personal.overdueTasks,
          hint: dictionary.personal.needsAttention,
          series: [0, personal.overdueTasks],
          color: 'error',
          icon: 'tabler-alert-triangle'
        },
        {
          key: 'hours',
          title: dictionary.personal.hours,
          value: `${formatters.number(personal.periodHours)}h`,
          hint: dictionary.personal.selectedPeriod,
          series: [0, personal.periodHours],
          color: 'info',
          icon: 'tabler-clock-hour-4'
        }
      ]
    : []

  const kpis = personalKpis.length ? personalKpis : executiveKpis

  const urgentVisible =
    data.urgent.outstanding.length ||
    data.urgent.contracts.length ||
    data.capabilities.finance ||
    data.capabilities.contracts

  return (
    <div className='flex flex-col gap-5'>
      <header data-tour='page-header' className='flex flex-wrap items-center justify-between gap-4'>
        <div className='flex min-is-0 items-center gap-3'>
          <UserAvatar user={data.user} size={44} />
          <div className='min-is-0'>
            <Typography variant='h5' className='truncate font-bold'>
              {dictionary.title}
            </Typography>
            <Typography variant='body2' color='text.secondary' className='truncate'>
              {replace(dictionary.subtitle, { name: data.user.name })}
            </Typography>
          </div>
        </div>
        <div data-tour='date-range-filters' className='flex flex-wrap items-center justify-end gap-2'>
          <Select
            size='small'
            value={periodKey}
            onChange={changePeriod}
            disabled={isPending}
            className='h-8 min-is-[148px] text-xs'
            aria-label={dictionary.period.label}
          >
            {DASHBOARD_PERIOD_OPTIONS.map(option => (
              <MenuItem key={option} value={option}>
                {dictionary.period[option]}
              </MenuItem>
            ))}
          </Select>
          {periodKey === DASHBOARD_PERIOD_KEYS.CUSTOM && (
            <>
              <CustomDatePicker
                size='small'
                locale={data.locale}
                value={customRange.startDate}
                onChange={changeCustomDate('startDate')}
                aria-label={dictionary.period.startDate}
                className='is-[142px] [&_.MuiInputBase-root]:h-8 [&_input]:text-xs'
              />
              <CustomDatePicker
                size='small'
                locale={data.locale}
                value={customRange.endDate}
                onChange={changeCustomDate('endDate')}
                minDate={customRange.startDate || undefined}
                aria-label={dictionary.period.endDate}
                className='is-[142px] [&_.MuiInputBase-root]:h-8 [&_input]:text-xs'
              />
            </>
          )}
          <Button
            variant='tonal'
            size='small'
            disabled={isPending}
            className='h-8 whitespace-nowrap'
            startIcon={<i className={`tabler-refresh ${isPending ? 'animate-spin' : ''}`} />}
            onClick={() => refresh(filterFor(periodKey))}
          >
            {dictionary.common.refresh}
          </Button>
        </div>
      </header>

      {kpis.length ? <KpiStrip items={kpis} /> : null}

      {finance && (
        <section className='grid grid-cols-1 gap-4 lg:grid-cols-2'>
          <CashFlowChart
            data={finance.cashFlow}
            currency={currency}
            locale={data.locale}
            dictionary={dictionary}
            loading={isPending}
          />
          <DistributionChart finance={finance} currency={currency} locale={data.locale} dictionary={dictionary} />
        </section>
      )}

      {urgentVisible ? (
        <section data-tour='recent-activity'>
          <div className='mb-3'>
            <Typography variant='h6' className='font-semibold'>
              {dictionary.urgent.title}
            </Typography>
            <Typography variant='body2' color='text.secondary'>
              {dictionary.urgent.subtitle}
            </Typography>
          </div>
          <div className='grid grid-cols-1 gap-4 lg:grid-cols-2'>
            {(data.capabilities.finance || data.capabilities.contracts) && (
              <OutstandingCard
                items={data.urgent.outstanding}
                dictionary={dictionary}
                locale={data.locale}
                currency={currency}
                formatters={formatters}
              />
            )}
            {data.capabilities.contracts && (
              <ContractExpiryCard
                items={data.urgent.contracts}
                dictionary={dictionary}
                locale={data.locale}
                formatters={formatters}
              />
            )}
          </div>
        </section>
      ) : null}
    </div>
  )
}

export default DashboardHome
