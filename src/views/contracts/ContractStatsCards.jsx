'use client'

import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Typography from '@mui/material/Typography'

import { toFiniteNumber } from '@/utils/formatCurrency'
import { useCurrency } from '@/contexts/CurrencyContext'

const ContractStatsCards = ({ summary, locale, currency, dictionary, variant = 'default' }) => {
  const { formatCurrency } = useCurrency()

  const toneClasses = {
    success: 'bg-successLighter text-success',
    warning: 'bg-secondaryLighter text-secondary',
    primary: 'bg-primaryLighter text-primary',
    info: 'bg-infoLighter text-info'
  }

  const standardCards = [
    {
      label: dictionary.kpis.active,
      value: summary.activeCount,
      icon: 'tabler-file-check',
      tone: 'success'
    },
    {
      label: dictionary.kpis.expiring,
      value: summary.expiringCount,
      icon: 'tabler-clock-exclamation',
      tone: 'warning'
    },
    {
      label: dictionary.kpis.monthlyRevenue,
      value: formatCurrency(toFiniteNumber(summary.monthlyActiveRevenue), locale, currency),
      icon: 'tabler-cash',
      tone: 'primary'
    },
    {
      label: dictionary.kpis.drafts,
      value: summary.draftCount,
      icon: 'tabler-signature',
      tone: 'info'
    }
  ]

  const otherCards = [
    {
      label: 'Total Contracts',
      value: summary.totalCount || 0,
      icon: 'tabler-files',
      tone: 'primary'
    },
    {
      label: 'Active',
      value: summary.activeCount,
      icon: 'tabler-file-check',
      tone: 'success'
    },
    {
      label: 'Expiring Soon',
      value: summary.expiringCount,
      icon: 'tabler-clock-exclamation',
      tone: 'warning'
    },
    {
      label: 'Total Value',
      value: formatCurrency(toFiniteNumber(summary.totalValue), locale, currency),
      icon: 'tabler-cash',
      tone: 'info'
    }
  ]

  const overviewCards = [
    { label: 'Total Active Contracts', value: summary.activeCount, icon: 'tabler-file-check', tone: 'success' },
    {
      label: 'Total Contract Value',
      value: formatCurrency(toFiniteNumber(summary.totalValue), locale, currency),
      icon: 'tabler-cash',
      tone: 'primary'
    },
    { label: 'Expiring Soon', value: summary.expiringCount, icon: 'tabler-clock-exclamation', tone: 'warning' },
    { label: 'Pending Approvals', value: summary.draftCount, icon: 'tabler-file-description', tone: 'info' }
  ]

  const cards = variant === 'others' ? otherCards : variant === 'overview' ? overviewCards : standardCards

  return (
    <div
      data-tour='stats'
      className='no-scrollbar flex w-full snap-x items-center gap-4 overflow-x-auto xl:grid xl:grid-cols-4 xl:overflow-visible pb-3 md:pb-0'
    >
      {cards.map(card => (
        <Card
          key={card.label}
          className='min-w-[265px] snap-start md:w-full md:min-w-0 border border-divider/70 shadow-sm'
        >
          <CardContent className='flex items-center justify-between gap-4'>
            <div className='min-is-0'>
              <Typography color='text.secondary' className='text-sm font-semibold truncate'>
                {card.label}
              </Typography>
              <Typography variant='h5' className='mt-1 truncate'>
                {card.value}
              </Typography>
            </div>
            <div className={`flex size-12 shrink-0 items-center justify-center rounded ${toneClasses[card.tone]}`}>
              <i className={`${card.icon} text-xl lg:text-2xl`} />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

export default ContractStatsCards
