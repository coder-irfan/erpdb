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

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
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

const ICON_CLASSES = {
  primary: 'text-primary',
  success: 'text-success',
  warning: 'text-warning',
  error: 'text-error',
  info: 'text-info',
  secondary: 'text-secondary'
}

const TONE_STYLES = {
  primary: {
    accent: 'var(--mui-palette-primary-main)',
    surface: 'var(--mui-palette-primary-lighterOpacity)'
  },
  secondary: {
    accent: 'var(--mui-palette-secondary-main)',
    surface: 'var(--mui-palette-secondary-lighterOpacity)'
  },
  success: {
    accent: 'var(--mui-palette-success-main)',
    surface: 'var(--mui-palette-success-lighterOpacity)'
  },
  warning: {
    accent: 'var(--mui-palette-warning-main)',
    surface: 'var(--mui-palette-secondary-lighterOpacity)'
  },
  error: {
    accent: 'var(--mui-palette-error-main)',
    surface: 'var(--mui-palette-error-lighterOpacity)'
  },
  info: {
    accent: 'var(--mui-palette-info-main)',
    surface: 'var(--mui-palette-info-lighterOpacity)'
  }
}

const resolveColor = color => {
  if (/^#[0-9a-f]{6}$/i.test(color || '')) return color

  return COLORS[color?.toLowerCase()] || COLORS.primary
}

const replace = (text, values = {}) =>
  Object.entries(values).reduce((result, [key, value]) => result.replaceAll(`{${key}}`, value), text)

const isWithinSevenDays = date => {
  const target = new Date(date).getTime()

  return Number.isFinite(target) && target <= Date.now() + 7 * 24 * 60 * 60 * 1000
}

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

const PanelHeader = ({ title, subtitle, action, icon }) => (
  <div className='relative z-10 flex flex-wrap items-start justify-between gap-3 px-5 pb-3 pt-5 sm:px-6'>
    <div className='flex min-is-0 items-start gap-3'>
      {icon && (
        <span className='mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-primaryLighter text-primary'>
          <i className={`${icon} text-xl`} aria-hidden='true' />
        </span>
      )}
      <div className='min-is-0'>
        <Typography variant='subtitle1' className='font-bold tracking-[-0.01em] text-textPrimary'>
          {title}
        </Typography>
        {subtitle && (
          <Typography variant='caption' color='text.secondary' className='mt-0.5 block'>
            {subtitle}
          </Typography>
        )}
      </div>
    </div>
    {action}
  </div>
)

const EmptyInline = ({ message, icon = 'tabler-circle-check' }) => {
  return (
    <div className='flex min-h-0 flex-1 items-center justify-center px-6 py-5 text-center'>
      <div className='flex max-w-xs flex-col items-center'>
        <span className='flex size-12 items-center justify-center rounded-2xl border border-divider bg-backgroundPaper text-textSecondary shadow-sm'>
          <i className={`${icon} text-2xl`} aria-hidden='true' />
        </span>
        <Typography variant='body2' className='mt-3 font-semibold leading-6 text-textPrimary'>
          {message}
        </Typography>
      </div>
    </div>
  )
}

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

const KpiCard = ({ title, value, trend, series, color = 'primary', icon, variant, inverseTrend = false }) => {
  const tone = TONE_STYLES[color] || TONE_STYLES.primary
  const isFavorable = inverseTrend ? trend <= 0 : trend >= 0

  return (
    <Card
      className='relative h-[174px] overflow-hidden rounded-2xl border border-divider/80 bg-backgroundPaper'
      style={{ boxShadow: '0 12px 26px rgb(var(--mui-palette-text-primaryChannel) / 0.045)' }}
    >
      <span
        aria-hidden='true'
        className='absolute -right-7 -top-8 size-28 rounded-full opacity-70'
        style={{ backgroundColor: tone.surface }}
      />
      <CardContent className='relative flex h-full flex-col p-4 sm:p-5'>
        <div className='flex items-start justify-between gap-3'>
          <div className='min-is-0'>
            <Typography variant='caption' color='text.secondary' className='font-bold uppercase tracking-[0.075em]'>
              {title}
            </Typography>
            <Typography className='mt-2 break-words text-[clamp(1.4rem,1.9vw,1.85rem)] font-extrabold leading-tight tracking-[-0.04em] text-textPrimary'>
              {value}
            </Typography>
          </div>
          <span
            className={`flex size-10 shrink-0 items-center justify-center ${ICON_CLASSES[color] || ICON_CLASSES.primary}`}
          >
            <i className={`${icon} text-[1.6rem]`} aria-hidden='true' />
          </span>
        </div>
        <div className='mt-auto'>
          <div className='flex items-end gap-3'>
            <div className='min-is-[78px] shrink-0'>
              {typeof trend === 'number' && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-extrabold leading-none ${
                    isFavorable ? 'bg-successLighter text-success' : 'bg-errorLighter text-error'
                  }`}
                >
                  <i className={`tabler-trending-${trend >= 0 ? 'up' : 'down'} text-sm`} aria-hidden='true' />
                  {trend >= 0 ? '+' : ''}
                  {trend.toFixed(1)}%
                </span>
              )}
            </div>
            <div className='h-14 min-is-[94px] flex-1'>
              <MiniSparkline values={series} color={color} variant={variant} />
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

const KpiStrip = ({ items }) => (
  <div
    data-tour='stats'
    className='no-scrollbar flex w-full snap-x items-center gap-4 overflow-x-auto pb-3 xl:grid xl:grid-cols-4 xl:overflow-visible xl:pb-0'
  >
    {items.map(({ key, ...item }) => (
      <div key={key} className='min-w-[300px] snap-start xl:min-w-0'>
        <KpiCard {...item} />
      </div>
    ))}
  </div>
)

const ChartLoading = () => (
  <div className='flex h-[308px] items-end gap-3 px-5 pb-5'>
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

const CashFlowChart = ({ data, currency, locale, dictionary, loading }) => {
  const isRtl = locale === 'fa' || locale === 'ps'
  const chartData = data?.length ? data : [{ month: '', income: 0, expense: 0 }]

  return (
    <Card
      data-tour='cash-flow-chart'
      className='h-full overflow-hidden rounded-2xl border border-divider/80 bg-backgroundPaper'
      style={{ boxShadow: '0 12px 26px rgb(var(--mui-palette-text-primaryChannel) / 0.045)' }}
    >
      <PanelHeader
        icon='tabler-chart-bar'
        title={dictionary.cashFlow.title}
        subtitle={dictionary.cashFlow.subtitle}
        action={
          <div
            className='flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-[11px] font-semibold text-textSecondary'
            dir={isRtl ? 'rtl' : 'ltr'}
          >
            <span className='inline-flex items-center gap-1.5'>
              <span className='size-2.5 rounded-full bg-primary' />
              {dictionary.cashFlow.income}
            </span>
            <span className='inline-flex items-center gap-1.5'>
              <span className='size-2.5 rounded-full bg-error' />
              {dictionary.cashFlow.expenses}
            </span>
          </div>
        }
      />
      {loading ? (
        <ChartLoading />
      ) : (
        <div className='h-[308px] px-2 pb-4 sm:px-5'>
          <ResponsiveContainer width='100%' height='100%' initialDimension={{ width: 760, height: 308 }}>
            <BarChart
              data={chartData}
              barCategoryGap='24%'
              barGap={6}
              margin={isRtl ? { top: 14, right: -6, left: 10, bottom: 0 } : { top: 14, right: 10, left: -6, bottom: 0 }}
            >
              <CartesianGrid
                stroke='var(--mui-palette-divider)'
                strokeOpacity={0.72}
                strokeDasharray='4 5'
                vertical={false}
              />
              <XAxis
                dataKey='month'
                reversed={isRtl}
                axisLine={false}
                tickLine={false}
                minTickGap={18}
                tick={{ fill: 'var(--mui-palette-text-secondary)', fontSize: 11, fontWeight: 600 }}
              />
              <YAxis
                orientation={isRtl ? 'right' : 'left'}
                axisLine={false}
                tickLine={false}
                width={58}
                tick={{ fill: 'var(--mui-palette-text-secondary)', fontSize: 11, fontWeight: 600 }}
                tickFormatter={value =>
                  new Intl.NumberFormat(getAppLocale(locale), { notation: 'compact', maximumFractionDigits: 1 }).format(
                    value
                  )
                }
              />
              <ChartTooltip
                contentStyle={tooltipStyle}
                labelStyle={{ ...tooltipTextStyle, direction: isRtl ? 'rtl' : 'ltr' }}
                itemStyle={{ ...tooltipTextStyle, direction: isRtl ? 'rtl' : 'ltr' }}
                cursor={{ fill: 'var(--mui-palette-action-hover)', fillOpacity: 0.75 }}
                formatter={(value, name) => [
                  formatCurrency(value, locale, currency),
                  name === 'income' ? dictionary.cashFlow.income : dictionary.cashFlow.expenses
                ]}
              />
              <Bar
                name='income'
                dataKey='income'
                fill={COLORS.primary}
                maxBarSize={24}
                radius={[7, 7, 2, 2]}
                activeBar={{ fill: COLORS.primary, fillOpacity: 0.78, radius: [7, 7, 2, 2] }}
              />
              <Bar
                name='expense'
                dataKey='expense'
                fill={COLORS.error}
                maxBarSize={24}
                radius={[7, 7, 2, 2]}
                activeBar={{ fill: COLORS.error, fillOpacity: 0.78, radius: [7, 7, 2, 2] }}
              />
            </BarChart>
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
    <Card
      className='h-full overflow-hidden rounded-2xl border border-divider/80 bg-backgroundPaper'
      style={{ boxShadow: '0 12px 26px rgb(var(--mui-palette-text-primaryChannel) / 0.045)' }}
    >
      <PanelHeader
        icon='tabler-chart-donut'
        title={dictionary.distribution.title}
        subtitle={dictionary.distribution.subtitle}
        action={
          <div className='flex rounded-xl border border-divider/70 bg-actionHover p-0.5'>
            {['income', 'expense'].map(option => (
              <Button
                key={option}
                size='small'
                variant={view === option ? 'contained' : 'text'}
                color={view === option ? 'primary' : 'secondary'}
                className='min-is-0 rounded-lg px-2.5 text-xs shadow-none'
                onClick={() => setView(option)}
              >
                {dictionary.distribution[option]}
              </Button>
            ))}
          </div>
        }
      />
      <div className='grid min-h-[308px] grid-cols-1 items-center gap-3 px-5 pb-5 sm:grid-cols-[minmax(205px,0.9fr)_1.1fr] sm:px-6'>
        <div className='relative h-[222px]'>
          {!total && (
            <div
              aria-hidden='true'
              className='pointer-events-none absolute left-1/2 top-1/2 size-[178px] -translate-x-1/2 -translate-y-1/2 rounded-full border-[22px] border-divider'
            />
          )}
          <div className='pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center pt-1 text-center'>
            <Typography className='max-w-[134px] truncate text-xl font-extrabold tracking-[-0.035em] text-textPrimary'>
              {formatCurrency(total, locale, currency)}
            </Typography>
            <Typography variant='caption' color='text.secondary' className='mt-1'>
              {dictionary.distribution.total}
            </Typography>
          </div>
          <ResponsiveContainer width='100%' height='100%' initialDimension={{ width: 240, height: 222 }}>
            <PieChart>
              <Pie
                data={chartData}
                dataKey='value'
                cx='50%'
                cy='50%'
                startAngle={90}
                endAngle={-270}
                innerRadius={65}
                outerRadius={89}
                paddingAngle={4}
                cornerRadius={7}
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
        <div className='flex flex-col gap-2'>
          {chartData.slice(0, 6).map(item => (
            <div
              key={item.id}
              className='flex items-center justify-between gap-3 rounded-lg px-2 py-1.5 hover:bg-actionHover'
            >
              <div className='flex min-is-0 items-center gap-2'>
                <span
                  className='size-2.5 shrink-0 rounded-full'
                  style={{ backgroundColor: resolveColor(item.color) }}
                />
                <Typography variant='body2' className='truncate text-[13px] font-medium'>
                  {item.label}
                </Typography>
              </div>
              <div className='flex shrink-0 flex-col items-end'>
                <Typography variant='caption' className='bidi-isolate whitespace-nowrap font-bold text-textPrimary'>
                  {formatCurrency(item.value, locale, currency)}
                </Typography>
                <Typography variant='caption' color='text.secondary' className='text-[10px] font-semibold'>
                  {total ? Math.round((item.value / total) * 100) : 0}%
                </Typography>
              </div>
            </div>
          ))}
        </div>
      </div>
    </Card>
  )
}

const DenseRow = ({ icon, color = 'primary', title, subtitle, value, valueColor = 'text-textPrimary', action }) => (
  <div className='flex min-is-0 items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-actionHover'>
    <span
      className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${TONE_CLASSES[color] || TONE_CLASSES.primary}`}
    >
      <i className={`${icon} text-xl`} aria-hidden='true' />
    </span>
    <div className='min-is-0 flex-1'>
      <Typography variant='body2' className='truncate font-semibold'>
        {title}
      </Typography>
      <Typography variant='caption' color='text.secondary' className='mt-0.5 block truncate'>
        {subtitle}
      </Typography>
    </div>
    {value && (
      <Typography variant='caption' className={`bidi-isolate whitespace-nowrap font-bold ${valueColor}`}>
        {value}
      </Typography>
    )}
    {action}
  </div>
)

const OutstandingCard = ({ items, dictionary, locale, currency, formatters }) => (
  <Card
    className='flex h-[320px] flex-col overflow-hidden rounded-2xl border border-divider/80 bg-backgroundPaper'
    style={{ boxShadow: '0 12px 26px rgb(var(--mui-palette-text-primaryChannel) / 0.04)' }}
  >
    <PanelHeader
      icon='tabler-receipt-2'
      title={dictionary.urgent.outstanding}
      subtitle={dictionary.urgent.outstandingHint}
      action={
        <Button
          component={Link}
          href={`/${locale}/finance/income`}
          size='small'
          variant='text'
          className='rounded-lg font-semibold'
          endIcon={<i className='tabler-arrow-up-right text-base' />}
        >
          {dictionary.common.viewAll}
        </Button>
      }
    />
    {items.length ? (
      <div className='no-scrollbar min-h-0 flex-1 space-y-1 overflow-y-auto px-4 pb-4 sm:px-5'>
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
                className='min-is-0 rounded-lg px-2'
                aria-label={dictionary.common.viewAll}
              >
                <i className='tabler-arrow-up-right text-base' />
              </Button>
            }
          />
        ))}
      </div>
    ) : (
      <EmptyInline message={dictionary.urgent.noOutstanding} icon='tabler-receipt-off' />
    )}
  </Card>
)

const ContractExpiryCard = ({ items, dictionary, locale, formatters }) => (
  <Card
    className='flex h-[320px] flex-col overflow-hidden rounded-2xl border border-divider/80 bg-backgroundPaper'
    style={{ boxShadow: '0 12px 26px rgb(var(--mui-palette-text-primaryChannel) / 0.04)' }}
  >
    <PanelHeader
      icon='tabler-file-time'
      title={dictionary.urgent.contracts}
      subtitle={dictionary.urgent.contractsHint}
      action={
        <Button
          component={Link}
          href={`/${locale}/contracts`}
          size='small'
          variant='text'
          className='rounded-lg font-semibold'
          endIcon={<i className='tabler-arrow-up-right text-base' />}
        >
          {dictionary.common.viewAll}
        </Button>
      }
    />
    {items.length ? (
      <div className='no-scrollbar min-h-0 flex-1 space-y-1 overflow-y-auto px-4 pb-4 sm:px-5'>
        {items.map(item => (
          <DenseRow
            key={item.id}
            icon='tabler-file-time'
            color={isWithinSevenDays(item.endDate) ? 'error' : 'primary'}
            title={item.clientName || item.title}
            subtitle={`${item.contractNumber} · ${item.title}`}
            value={formatters.date(item.endDate)}
            valueColor={isWithinSevenDays(item.endDate) ? 'text-error' : 'text-textPrimary'}
          />
        ))}
      </div>
    ) : (
      <EmptyInline message={dictionary.urgent.noContracts} icon='tabler-file-check' />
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
    <div className='flex flex-col gap-6'>
      <header data-tour='page-header' className='flex flex-wrap items-center justify-between gap-5'>
        <div className='flex min-is-0 items-center gap-3'>
          <span className='rounded-2xl border border-divider/80 p-0.5 shadow-sm'>
            <UserAvatar user={data.user} size={44} />
          </span>
          <div className='min-is-0'>
            <Typography variant='h5' className='truncate font-extrabold tracking-[-0.03em]'>
              {dictionary.title}
            </Typography>
            <Typography variant='body2' color='text.secondary' className='mt-1 truncate'>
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
            className='h-9 min-is-[148px] rounded-xl bg-backgroundPaper text-xs font-semibold shadow-sm'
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
                className='is-[142px] [&_.MuiInputBase-root]:h-9 [&_input]:text-xs'
              />
              <CustomDatePicker
                size='small'
                locale={data.locale}
                value={customRange.endDate}
                onChange={changeCustomDate('endDate')}
                minDate={customRange.startDate || undefined}
                aria-label={dictionary.period.endDate}
                className='is-[142px] [&_.MuiInputBase-root]:h-9 [&_input]:text-xs'
              />
            </>
          )}
          <Button
            variant='tonal'
            size='small'
            disabled={isPending}
            className='h-9 whitespace-nowrap rounded-xl px-3 font-semibold'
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
          <div className='mb-4 flex items-start gap-3'>
            <span className='mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-secondaryLighter text-secondary'>
              <i className='tabler-bolt text-xl' aria-hidden='true' />
            </span>
            <div>
              <Typography variant='h6' className='font-extrabold tracking-[-0.02em]'>
                {dictionary.urgent.title}
              </Typography>
              <Typography variant='body2' color='text.secondary' className='mt-0.5'>
                {dictionary.urgent.subtitle}
              </Typography>
            </div>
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
