import en from '@/data/dictionaries/en.json'
import fa from '@/data/dictionaries/fa.json'
import ps from '@/data/dictionaries/ps.json'

const forecastTranslations = {
  en: en.financeSalary.forecast,
  fa: {
    action: 'پیش‌بینی',
    title: 'پیش‌بینی',
    description: 'برآورد معاش ماه جاری است و هیچ تغییری در معاش یا حاضری ایجاد نمی‌کند.',
    accrued: 'ثبت‌شده',
    estimated: 'برآوردی',
    staff: 'کارمند',
    updated: 'به‌روزرسانی {date}',
    empty: 'کارمند واجد شرایط پیدا نشد.',
    close: 'بستن',
    month: 'ماه',
    generate: 'ایجاد',
    finalize: 'نهایی‌سازی'
  },
  ps: {
    action: 'اټکل',
    title: 'اټکل',
    description: 'د روانې میاشتې اټکلي معاش دی او په معاش یا حاضري کې بدلون نه راولي.',
    accrued: 'تر اوسه',
    estimated: 'اټکلي',
    staff: 'کارکوونکی',
    updated: 'تازه شوی {date}',
    empty: 'وړ کارکوونکی ونه موندل شو.',
    close: 'تړل',
    month: 'میاشت',
    generate: 'جوړول',
    finalize: 'نهایي کول'
  }
}

const withForecastLabels = (dictionary, locale) => {
  const forecast = forecastTranslations[locale]

  return {
    ...dictionary,
    filters: { ...dictionary.filters, month: forecast.month || dictionary.filters.month },
    actions: {
      ...dictionary.actions,
      generate: forecast.generate || dictionary.actions.generate,
      finalize: forecast.finalize || dictionary.actions.finalize,
      forecast: forecast.action
    },
    forecast
  }
}

const translations = {
  en: withForecastLabels(en.financeSalary, 'en'),
  fa: withForecastLabels(fa.financeSalary, 'fa'),
  ps: withForecastLabels(ps.financeSalary, 'ps')
}

export const getFinanceSalaryDictionary = locale => translations[locale] || translations.en

