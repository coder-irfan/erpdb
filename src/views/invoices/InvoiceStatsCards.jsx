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
    <div data-tour='stats' className='no-scrollbar flex w-full snap-x items-stretch gap-4 overflow-x-auto'>
      {cards.map(card => (
        <Card key={card.label} className='min-is-[220px] flex-1 snap-start sm:min-is-[250px]'>
          <CardContent className='flex items-center justify-between gap-4'>
            <div className='min-is-0'>
              <Typography color='text.secondary' className='text-sm font-semibold truncate'>
                {card.label}
              </Typography>
              <Typography variant='h5' className='mt-1 truncate'>
                {formatCurrency(toFiniteNumber(card.value), locale, currency)}
              </Typography>
            </div>
            <span className={`flex size-12 shrink-0 items-center justify-center rounded ${STYLES[card.tone]}`}>
              <i className={`${card.icon} text-xl lg:text-2xl`} />
            </span>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

export default InvoiceStatsCards
