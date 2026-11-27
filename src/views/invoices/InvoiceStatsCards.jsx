'use client'

import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Typography from '@mui/material/Typography'

import { toFiniteNumber } from '@/utils/formatCurrency'
import { useCurrency } from '@/contexts/CurrencyContext'

const STYLES = {
  primary: 'bg-primaryLighter text-primary',
  success: 'bg-successLighter text-success',
  error: 'bg-errorLighter text-error',
  warning: 'bg-secondaryLighter text-secondary'
}

const InvoiceStatsCards = ({ summary, locale, currency, dictionary }) => {
  const { formatCurrency } = useCurrency()

  const cards = [
    {
      label: dictionary.kpis.totalInvoiced,
      value: summary.totalInvoiced,
      icon: 'tabler-receipt-2',
      tone: 'primary'
    },
    {
      label: dictionary.kpis.paidRevenue,
      value: summary.paidRevenue,
      icon: 'tabler-cash-banknote',
      tone: 'success'
    },
    {
      label: dictionary.kpis.overdueInvoices,
      value: summary.overdueAmount,
      icon: 'tabler-alert-circle',
      tone: 'error'
    },
    {
      label: dictionary.kpis.outstanding,
      value: summary.outstandingBalance,
      icon: 'tabler-hourglass',
      tone: 'warning'
    }
  ]

  return (
    <div
      data-tour='stats'
      className='no-scrollbar flex w-full snap-x items-stretch gap-4 overflow-x-auto pb-3 xl:grid xl:grid-cols-4 xl:overflow-visible xl:pb-0'
    >
      {cards.map(card => (
        <Card
          key={card.label}
          className='min-w-[300px] snap-start rounded-2xl border border-divider/80 shadow-sm xl:min-w-0'
        >
          <CardContent className='flex min-h-[124px] items-center justify-between gap-4 p-5'>
            <div className='min-is-0'>
              <Typography color='text.secondary' className='text-sm font-semibold leading-5'>
                {card.label}
              </Typography>
              <Typography className='mt-1 truncate text-[clamp(1.65rem,2vw,2rem)] font-bold leading-tight'>
                {formatCurrency(toFiniteNumber(card.value), locale, currency)}
              </Typography>
            </div>
            <span className={`flex size-12 shrink-0 items-center justify-center rounded-xl ${STYLES[card.tone]}`}>
              <i className={`${card.icon} text-xl lg:text-2xl`} />
            </span>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

export default InvoiceStatsCards
