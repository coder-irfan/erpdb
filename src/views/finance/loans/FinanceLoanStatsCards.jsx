'use client'

import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Skeleton from '@mui/material/Skeleton'
import Typography from '@mui/material/Typography'

import { useCurrency } from '@/contexts/CurrencyContext'

const STAFF_CARDS = [
  {
    labelKey: 'staffReceivables',
    key: 'staffReceivables',
    icon: 'tabler-user-dollar',
    tone: 'bg-primaryLighter text-primary'
  },
  {
    labelKey: 'payrollRecovery',
    key: 'payrollRecovery',
    icon: 'tabler-calendar-dollar',
    tone: 'bg-infoLighter text-info'
  },
  {
    labelKey: 'activeStaffBorrowers',
    key: 'activeStaffBorrowers',
    icon: 'tabler-users',
    tone: 'bg-successLighter text-success',
    count: true
  },
  {
    labelKey: 'staffRecoveredThisMonth',
    key: 'staffRecoveredThisMonth',
    icon: 'tabler-cash-banknote',
    tone: 'bg-successLighter text-success'
  }
]

const CORPORATE_CARDS = [
  {
    labelKey: 'corporatePrincipalOutstanding',
    key: 'corporatePrincipalOutstanding',
    icon: 'tabler-building-bank',
    tone: 'bg-secondaryLighter text-warning'
  },
  {
    labelKey: 'corporateFutureInterest',
    key: 'corporateFutureInterest',
    icon: 'tabler-chart-line',
    tone: 'bg-secondaryLighter text-warning'
  },
  {
    labelKey: 'monthlyDebtObligation',
    key: 'monthlyDebtObligation',
    icon: 'tabler-calendar-dollar',
    tone: 'bg-errorLighter text-error'
  },
  {
    labelKey: 'corporatePaidThisMonth',
    key: 'corporatePaidThisMonth',
    icon: 'tabler-transfer-out',
    tone: 'bg-primaryLighter text-primary'
  }
]

const FinanceLoanStatsCards = ({ summary, loanType, locale, loading, dictionary }) => {
  const { currentCurrency, formatCurrency, getHistoricalAggregate } = useCurrency()
  const cards = loanType === 'CORPORATE' ? CORPORATE_CARDS : STAFF_CARDS

  return (
    <div
      data-tour='stats'
      className='no-scrollbar flex w-full snap-x items-center gap-4 overflow-x-auto pb-3 xl:grid xl:grid-cols-4 xl:overflow-visible xl:pb-0'
    >
      {cards.map(card => (
        <Card
          key={card.key}
          className='min-w-[300px] snap-start rounded-2xl border border-divider/80 shadow-sm xl:min-w-0'
        >
          <CardContent className='flex min-h-[124px] items-center justify-between gap-4 p-5'>
            <div className='min-is-0'>
              <Typography color='text.secondary' className='text-sm font-semibold truncate'>
                {dictionary.metrics[card.labelKey]}
              </Typography>
              {loading ? (
                <Skeleton variant='rounded' width={120} height={29} className='mt-1' animation='wave' />
              ) : (
                <Typography className='kpi-value mt-1 truncate font-bold leading-tight'>
                  {card.count
                    ? Number(summary[card.key] || 0).toLocaleString(locale)
                    : formatCurrency(getHistoricalAggregate(summary, card.key), locale, currentCurrency)}
                </Typography>
              )}
            </div>
            <span className={`flex size-12 shrink-0 items-center justify-center rounded-xl ${card.tone}`}>
              <i className={`${card.icon} text-xl lg:text-2xl`} />
            </span>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

export default FinanceLoanStatsCards
