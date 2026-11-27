'use client'

import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Typography from '@mui/material/Typography'

import { toFiniteNumber } from '@/utils/formatCurrency'
import { useCurrency } from '@/contexts/CurrencyContext'

const ContractStatsCards = ({
  summary,
  locale,
  currency,
  dictionary,
  variant = 'default',
  websiteDictionary = {},
  hostingDictionary = {},
  databaseDictionary = {},
  graphicDictionary = {},
  expiringDictionary = {}
}) => {
  const { formatCurrency } = useCurrency()

  const toneClasses = {
    success: 'bg-successLighter text-success',
    warning: 'bg-secondaryLighter text-secondary',
    primary: 'bg-primaryLighter text-primary',
    info: 'bg-infoLighter text-info',
    error: 'bg-errorLighter text-error'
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
      label: dictionary.kpis.total,
      value: summary.totalCount || 0,
      icon: 'tabler-files',
      tone: 'primary'
    },
    {
      label: dictionary.tabs.active,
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
      label: dictionary.kpis.totalValue,
      value: formatCurrency(toFiniteNumber(summary.totalValue), locale, currency),
      icon: 'tabler-cash',
      tone: 'info'
    }
  ]

  const overviewCards = [
    { label: dictionary.kpis.active, value: summary.activeCount, icon: 'tabler-file-check', tone: 'success' },
    {
      label: dictionary.kpis.totalValue,
      value: formatCurrency(toFiniteNumber(summary.totalValue), locale, currency),
      icon: 'tabler-cash',
      tone: 'primary'
    },
    {
      label: dictionary.kpis.expiring,
      value: summary.expiringCount,
      icon: 'tabler-clock-exclamation',
      tone: 'warning'
    },
    {
      label: dictionary.kpis.pendingApprovals,
      value: summary.draftCount,
      icon: 'tabler-file-description',
      tone: 'info'
    }
  ]

  const websiteCards = [
    {
      label: websiteDictionary.activeContracts || 'Active Web Contracts',
      value: summary.activeCount || 0,
      icon: 'tabler-world-code',
      tone: 'primary'
    },
    {
      label: websiteDictionary.totalValue || 'Total Web Value',
      value: formatCurrency(toFiniteNumber(summary.totalValue), locale, currency),
      icon: 'tabler-cash',
      tone: 'primary'
    },
    {
      label: websiteDictionary.inDevelopment || 'In Development',
      value: summary.draftCount || 0,
      icon: 'tabler-code',
      tone: 'info'
    },
    {
      label: websiteDictionary.activeWarranty || 'Active Warranty',
      value: summary.activeCount || 0,
      icon: 'tabler-shield-check',
      tone: 'success'
    }
  ]

  const hostingCards = [
    {
      label: hostingDictionary.activeContracts,
      value: summary.activeCount || 0,
      icon: 'tabler-server',
      tone: 'success'
    },
    {
      label: hostingDictionary.revenue,
      value: formatCurrency(toFiniteNumber(summary.totalValue), locale, currency),
      icon: 'tabler-cash',
      tone: 'primary'
    },
    {
      label: hostingDictionary.expiringSoon,
      value: summary.expiringCount || 0,
      icon: 'tabler-clock-exclamation',
      tone: 'warning'
    },
    {
      label: hostingDictionary.activeSubscriptions,
      value: summary.activeCount || 0,
      icon: 'tabler-world-check',
      tone: 'info'
    }
  ]

  const databaseCards = [
    {
      label: databaseDictionary.activeContracts,
      value: summary.activeCount || 0,
      icon: 'tabler-database',
      tone: 'success'
    },
    {
      label: databaseDictionary.totalPipeline,
      value: formatCurrency(toFiniteNumber(summary.totalValue), locale, currency),
      icon: 'tabler-cash',
      tone: 'primary'
    },
    { label: databaseDictionary.inDevelopment, value: summary.draftCount || 0, icon: 'tabler-code', tone: 'info' },
    {
      label: databaseDictionary.activeSupport,
      value: summary.activeCount || 0,
      icon: 'tabler-shield-check',
      tone: 'success'
    }
  ]

  const graphicCards = [
    {
      label: graphicDictionary.activeContracts,
      value: summary.activeCount || 0,
      icon: 'tabler-palette',
      tone: 'success'
    },
    {
      label: graphicDictionary.totalPipeline,
      value: formatCurrency(toFiniteNumber(summary.totalValue), locale, currency),
      icon: 'tabler-cash',
      tone: 'primary'
    },
    { label: graphicDictionary.inProduction, value: summary.draftCount || 0, icon: 'tabler-brush', tone: 'info' },
    {
      label: graphicDictionary.retainerValue,
      value: formatCurrency(toFiniteNumber(summary.activeValue), locale, currency),
      icon: 'tabler-repeat',
      tone: 'warning'
    }
  ]

  const expiringCards = [
    {
      label: expiringDictionary.totalExpiring,
      value: summary.totalExpiring || 0,
      icon: 'tabler-calendar-time',
      tone: 'warning'
    },
    {
      label: expiringDictionary.hostingExpiring,
      value: summary.hostingExpiring || 0,
      icon: 'tabler-server',
      tone: 'info'
    },
    {
      label: expiringDictionary.overdueExpired,
      value: summary.overdueCount || 0,
      icon: 'tabler-alert-triangle',
      tone: 'error'
    },
    {
      label: expiringDictionary.expiringValue,
      value: formatCurrency(toFiniteNumber(summary.expiringValue), locale, currency),
      icon: 'tabler-cash',
      tone: 'primary'
    }
  ]

  const cards =
    variant === 'others'
      ? otherCards
      : variant === 'overview'
        ? overviewCards
        : variant === 'website'
          ? websiteCards
          : variant === 'hosting'
            ? hostingCards
            : variant === 'database'
              ? databaseCards
              : variant === 'graphic'
                ? graphicCards
                : variant === 'expiring'
                  ? expiringCards
                  : standardCards

  return (
    <div
      data-tour='stats'
      className='no-scrollbar flex w-full snap-x items-center gap-4 overflow-x-auto pb-3 xl:grid xl:grid-cols-4 xl:overflow-visible xl:pb-0'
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
                {card.value}
              </Typography>
            </div>
            <div className={`flex size-12 shrink-0 items-center justify-center rounded-xl ${toneClasses[card.tone]}`}>
              <i className={`${card.icon} text-xl lg:text-2xl`} />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

export default ContractStatsCards
