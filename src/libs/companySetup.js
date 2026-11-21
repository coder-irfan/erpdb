import 'server-only'

import { prisma } from '@/libs/prisma'
import { getBrandingSettings } from '@/libs/systemSettings'

export const DEFAULT_COMPANY_SETUP = {
  id: null,
  app_name: 'ERP System',
  company_name: 'Company',
  company_logo: null,
  letterhead_url: null,
  letterhead_margin_top_mm: 40,
  letterhead_margin_right_mm: 10,
  letterhead_margin_bottom_mm: 20,
  letterhead_margin_left_mm: 10,
  company_email: null,
  company_phone: null,
  company_address: null,
  company_tax_id: null,
  signatory_name: null,
  signatory_title: null,
  signatory_stamp: null,
  currency_code: 'AFN',
  usd_afn_exchange_rate: '65.0000',
  currency_symbol: '؋',
  date_format: 'YYYY-MM-DD',
  fiscal_year_start: '01-01',
  default_work_start: '08:30',
  default_work_end: '17:30',
  weekend_days: '5'
}

export const normalizeCompanySetup = setup =>
  setup
    ? {
        ...setup,
        usd_afn_exchange_rate: setup.usd_afn_exchange_rate.toFixed(4),
        created_at: setup.created_at.toISOString(),
        updated_at: setup.updated_at.toISOString()
      }
    : DEFAULT_COMPANY_SETUP

export const getCompanySetupRecord = async () => {
  const [setup, branding] = await Promise.all([
    prisma.setup.findUnique({ where: { scope: 'GLOBAL' } }),
    getBrandingSettings()
  ])

  const company = normalizeCompanySetup(setup)

  return {
    ...company,
    ...branding,
    company_logo: company.company_logo || branding.lightLogoUrl || null
  }
}
