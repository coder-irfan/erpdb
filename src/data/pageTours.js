const selector = name => `[data-tour="${name}"]`

export const tourUi = {
  en: {
    guide: 'Guide',
    next: 'Next',
    previous: 'Prev',
    done: 'Done',
    progress: 'Step {{current}} of {{total}}',
    ariaLabel: 'Start a guide for this page'
  },
  fa: {
    guide: 'راهنما',
    next: 'بعدی',
    previous: 'قبلی',
    done: 'تکمیل',
    progress: 'گام {{current}} از {{total}}',
    ariaLabel: 'شروع راهنمای این صفحه'
  },
  ps: {
    guide: 'لارښود',
    next: 'بل',
    previous: 'پخوانی',
    done: 'پای ته ورسېد',
    progress: 'ګام {{current}} له {{total}} څخه',
    ariaLabel: 'د دې پاڼې لارښود پیل کړئ'
  }
}

const copy = {
  en: {
    pageHeader: ['Page location', 'This heading shows where you are in the dashboard.'],
    search: ['Global search', 'Quickly find and open any page you have permission to access.'],
    main: ['Page workspace', 'The main tools and information for this page appear here.'],
    dashboardHeader: ['Dashboard overview', 'Welcome to your live overview of finance, work, and operations.'],
    dateFilters: ['Reporting period', 'Change the date range or refresh the dashboard data.'],
    stats: ['Overview metrics', 'These cards summarize the most important figures for the selected period.'],
    cashFlow: ['Cash flow', 'Compare income and expenses over time and inspect values on the chart.'],
    activity: ['Items needing attention', 'Review outstanding payments, expiring contracts, loans, and stock alerts.'],
    filters: ['Search and filters', 'Narrow this page by keyword, status, owner, date, or other available filters.'],
    primaryAction: ['Create a record', 'Use this primary action to add a new record when your role permits it.'],
    table: ['Records and actions', 'Browse records here. Row menus provide the actions available to your role.'],
    crmStats: ['CRM summary', 'Track clients, leads, visitors, activity, and pipeline health at a glance.'],
    financeStats: ['Finance summary', 'Review totals, paid amounts, balances, and other financial indicators.'],
    hrmStats: ['Workforce summary', 'Review staff, attendance, payroll, leave, and contract indicators.'],
    setupTabs: ['Setup sections', 'Move between company, localization, branding, signatory, and theme settings.'],
    setupForm: ['Configuration form', 'Update organization-wide settings in the active section.'],
    roles: ['Roles', 'Each role groups access rules and shows its assigned users and permissions.'],
    permissions: ['Permission matrix', 'Expand modules and choose the actions allowed for this role.'],
    supportIntro: [
      'Support & Feedback',
      'Use this page to send a structured support request with useful system context.'
    ],
    supportRequest: [
      'Classify the request',
      'Choose the inquiry category, affected page, urgency, and a clear subject. Select Other to enter a custom category.'
    ],
    supportDescription: [
      'Describe the issue',
      'Explain what happened and what you expected. The editor supports lists, code blocks, links, and clear formatting.'
    ],
    supportAttachment: [
      'Add supporting evidence',
      'Optionally attach one screenshot or supported document up to 4 MB. Do not include passwords or sensitive credentials.'
    ],
    supportSubmit: [
      'Submit the ticket',
      'Send the formatted request and optional attachment securely through the configured system SMTP account.'
    ],
    projectStats: ['Project summary', 'Use these metrics to understand project status and delivery at a glance.'],
    taskStats: ['Task summary', 'Use these metrics to understand workload, progress, and due dates.']
  },
  fa: {
    pageHeader: ['موقعیت صفحه', 'این عنوان نشان می‌دهد در کدام بخش دشبورد قرار دارید.'],
    search: ['جستجوی عمومی', 'هر صفحه‌ای را که اجازه دسترسی دارید، سریع پیدا و باز کنید.'],
    main: ['محیط کاری صفحه', 'ابزارها و اطلاعات اصلی این صفحه در این بخش نمایش داده می‌شود.'],
    dashboardHeader: ['نمای کلی دشبورد', 'نمای زنده امور مالی، کارها و عملیات را اینجا ببینید.'],
    dateFilters: ['دوره گزارش', 'بازه زمانی را تغییر دهید یا اطلاعات دشبورد را تازه‌سازی کنید.'],
    stats: ['شاخص‌های کلی', 'این کارت‌ها مهم‌ترین ارقام دوره انتخاب‌شده را خلاصه می‌کنند.'],
    cashFlow: ['جریان نقدی', 'درآمد و مصارف را در طول زمان مقایسه و جزئیات نمودار را بررسی کنید.'],
    activity: ['موارد نیازمند توجه', 'پرداخت‌ها، قراردادهای رو به انقضا، قرضه‌ها و هشدارهای موجودی را بررسی کنید.'],
    filters: ['جستجو و فیلترها', 'فهرست را بر اساس کلیدواژه، وضعیت، مسئول، تاریخ یا گزینه‌های موجود محدود کنید.'],
    primaryAction: ['ایجاد رکورد', 'اگر نقش شما اجازه می‌دهد، با این دکمه یک رکورد جدید بسازید.'],
    table: ['رکوردها و عملیات', 'رکوردها را اینجا ببینید؛ منوی هر ردیف عملیات مجاز را نشان می‌دهد.'],
    crmStats: ['خلاصه ارتباط با مشتری', 'مشتریان، سرنخ‌ها، بازدیدکنندگان و وضعیت روند فروش را مرور کنید.'],
    financeStats: ['خلاصه مالی', 'مجموع، مبالغ پرداخت‌شده، مانده‌ها و شاخص‌های مالی را بررسی کنید.'],
    hrmStats: ['خلاصه نیروی انسانی', 'کارمندان، حاضری، معاشات، رخصتی و قراردادها را مرور کنید.'],
    setupTabs: ['بخش‌های تنظیمات', 'بین تنظیمات شرکت، محلی‌سازی، برند، امضاکنندگان و ظاهر جابه‌جا شوید.'],
    setupForm: ['فرم تنظیمات', 'تنظیمات عمومی سازمان را در بخش فعال ویرایش کنید.'],
    roles: ['نقش‌ها', 'هر نقش دسترسی‌ها، کاربران و مجوزهای مربوط را نمایش می‌دهد.'],
    permissions: ['ماتریس مجوزها', 'بخش‌ها را باز کنید و عملیات مجاز این نقش را انتخاب نمایید.'],
    supportIntro: [
      'پشتیبانی و بازخورد',
      'از این صفحه برای ارسال درخواست منظم پشتیبانی همراه با اطلاعات مفید سیستم استفاده کنید.'
    ],
    supportRequest: [
      'دسته‌بندی درخواست',
      'دسته درخواست، صفحه تحت تأثیر، فوریت و موضوع روشن را انتخاب کنید. برای دسته دلخواه گزینه سایر را برگزینید.'
    ],
    supportDescription: [
      'شرح مشکل',
      'آنچه رخ داده و نتیجه مورد انتظار را توضیح دهید. ویرایشگر از فهرست، بلوک کد، پیوند و پاک‌کردن قالب‌بندی پشتیبانی می‌کند.'
    ],
    supportAttachment: [
      'افزودن مدرک کمکی',
      'در صورت نیاز یک تصویر یا سند پشتیبانی‌شده تا ۴ مگابایت پیوست کنید. رمز عبور یا اطلاعات حساس را اضافه نکنید.'
    ],
    supportSubmit: [
      'ارسال درخواست',
      'درخواست قالب‌بندی‌شده و پیوست اختیاری را از طریق حساب SMTP تنظیم‌شده سیستم ارسال کنید.'
    ],
    projectStats: ['خلاصه پروژه‌ها', 'وضعیت و پیشرفت پروژه‌ها را با این شاخص‌ها مرور کنید.'],
    taskStats: ['خلاصه وظایف', 'حجم کار، پیشرفت و موعد وظایف را با این شاخص‌ها مرور کنید.']
  },
  ps: {
    pageHeader: ['د پاڼې ځای', 'دا سرلیک ښيي چې تاسو د ډشبورډ په کومه برخه کې یاست.'],
    search: ['عمومي لټون', 'هره هغه پاڼه ژر پیدا او خلاصه کړئ چې د لاسرسي اجازه ورته لرئ.'],
    main: ['د پاڼې کاري ساحه', 'د دې پاڼې اصلي وسایل او معلومات دلته ښکاري.'],
    dashboardHeader: ['د ډشبورډ لنډیز', 'د مالي چارو، کارونو او عملیاتو ژوندی لنډیز دلته وګورئ.'],
    dateFilters: ['د راپور موده', 'د نېټې موده بدله کړئ یا د ډشبورډ معلومات تازه کړئ.'],
    stats: ['عمومي شمېرې', 'دا کارتونه د ټاکلې مودې تر ټولو مهمې شمېرې لنډوي.'],
    cashFlow: ['نغدي جریان', 'عاید او لګښتونه د وخت په اوږدو کې پرتله او د چارټ جزیات وګورئ.'],
    activity: ['د پاملرنې وړ توکي', 'پاتې تادیات، ختمېدونکي قراردادونه، پورونه او د زېرمتون خبرتیاوې وګورئ.'],
    filters: ['لټون او چاڼګرونه', 'لړ د کلیمې، حالت، مسؤل، نېټې یا شته انتخابونو له مخې محدود کړئ.'],
    primaryAction: ['نوی ریکارډ', 'که ستاسو رول اجازه لري، په دې تڼۍ نوی ریکارډ جوړ کړئ.'],
    table: ['ریکارډونه او کړنې', 'ریکارډونه دلته وګورئ؛ د هر کتار مېنو مجازې کړنې ښيي.'],
    crmStats: ['د پېرېدونکو لنډیز', 'پېرېدونکي، احتمالي پېرېدونکي، لیدونکي او د پلور بهیر وارزوئ.'],
    financeStats: ['مالي لنډیز', 'ټولیزې شمېرې، ورکړې، پاتې پیسې او مالي شاخصونه وګورئ.'],
    hrmStats: ['د بشري سرچینو لنډیز', 'کارکوونکي، حاضري، معاشونه، رخصتۍ او قراردادونه وګورئ.'],
    setupTabs: ['د امستنو برخې', 'د شرکت، ځایي‌کولو، نښې، لاسلیک او بڼې امستنو ترمنځ وګرځئ.'],
    setupForm: ['د امستنو فورمه', 'په فعاله برخه کې د ادارې عمومي امستنې بدلې کړئ.'],
    roles: ['رولونه', 'هر رول خپل کاروونکي او د لاسرسي اجازې ښيي.'],
    permissions: ['د اجازو جدول', 'برخې پرانیزئ او د دې رول لپاره مجازې کړنې وټاکئ.'],
    supportIntro: ['پاملرنه او فیډبیک', 'له دې پاڼې څخه د ګټورو سیسټمي معلوماتو سره منظم ملاتړ غوښتنه ولېږئ.'],
    supportRequest: [
      'غوښتنه ډلبندي کړئ',
      'د پوښتنې کټګوري، اغېزمنه پاڼه، بیړنی‌والی او روښانه موضوع وټاکئ. د خپلې کټګورۍ لپاره نور وټاکئ.'
    ],
    supportDescription: [
      'ستونزه تشریح کړئ',
      'څه پېښ شول او څه مو تمه لرله، ولیکئ. سمونګر د لېستونو، کوډ برخو، لینکونو او بڼې پاکولو ملاتړ کوي.'
    ],
    supportAttachment: [
      'مرستندویه ثبوت ورزیات کړئ',
      'که اړتیا وي یو سکرین‌شاټ یا منل شوی سند تر ۴ MB پورې ضمیمه کړئ. پټنومونه یا حساس معلومات مه ورزیاتوئ.'
    ],
    supportSubmit: ['غوښتنه ولېږئ', 'بڼه شوې غوښتنه او اختیاري ضمیمه د سیسټم د تنظیم شوي SMTP حساب له لارې ولېږئ.'],
    projectStats: ['د پروژو لنډیز', 'د پروژو حالت او پرمختګ په دې شمېرو وارزوئ.'],
    taskStats: ['د دندو لنډیز', 'کاري بار، پرمختګ او نېټې په دې شمېرو وارزوئ.']
  }
}

const step = (locale, target, copyKey, side = 'bottom', align = 'center') => {
  const [title, description] = copy[locale]?.[copyKey] || copy.en[copyKey]

  return {
    element: selector(target),
    popover: { title, description, side, align }
  }
}

const commonTour = locale => [
  step(locale, 'page-header', 'pageHeader', 'bottom', 'start'),
  step(locale, 'global-search', 'search', 'bottom', 'end'),
  step(locale, 'main-content', 'main', 'top')
]

const entityTour = (locale, summaryKey = 'stats') => [
  step(locale, 'page-header', 'pageHeader', 'bottom', 'start'),
  step(locale, 'stats', summaryKey),
  step(locale, 'filter-controls', 'filters'),
  step(locale, 'primary-action-btn', 'primaryAction'),
  step(locale, 'data-table', 'table', 'top'),
  step(locale, 'main-content', 'main', 'top')
]

const dashboardTour = locale => [
  step(locale, 'page-header', 'dashboardHeader', 'bottom', 'start'),
  step(locale, 'date-range-filters', 'dateFilters', 'bottom', 'end'),
  step(locale, 'stats', 'stats'),
  step(locale, 'cash-flow-chart', 'cashFlow'),
  step(locale, 'recent-activity', 'activity', 'top'),
  step(locale, 'global-search', 'search', 'bottom', 'end')
]

const setupTour = locale => [
  step(locale, 'page-header', 'pageHeader', 'bottom', 'start'),
  step(locale, 'setup-tabs', 'setupTabs'),
  step(locale, 'setup-form', 'setupForm'),
  step(locale, 'primary-action-btn', 'primaryAction'),
  step(locale, 'main-content', 'main', 'top')
]

const rolesTour = locale => [
  step(locale, 'page-header', 'pageHeader', 'bottom', 'start'),
  step(locale, 'primary-action-btn', 'primaryAction'),
  step(locale, 'role-management', 'roles'),
  step(locale, 'permission-matrix', 'permissions'),
  step(locale, 'main-content', 'main', 'top')
]

const supportTour = locale => [
  step(locale, 'page-header', 'pageHeader', 'bottom', 'start'),
  step(locale, 'support-header', 'supportIntro', 'bottom', 'start'),
  step(locale, 'support-request', 'supportRequest'),
  step(locale, 'support-description', 'supportDescription'),
  step(locale, 'support-attachment', 'supportAttachment'),
  step(locale, 'support-submit', 'supportSubmit', 'top', 'end')
]

export const pageTours = {
  '/dashboard': dashboardTour,
  '/dashboards/*': dashboardTour,
  '/setup/roles': rolesTour,
  '/settings/roles': rolesTour,
  '/setup/support': supportTour,
  '/setup/*': setupTour,
  '/crm/*': locale => entityTour(locale, 'crmStats'),
  '/finance/*': locale => entityTour(locale, 'financeStats'),
  '/hrm/*': locale => entityTour(locale, 'hrmStats'),
  '/projects': locale => entityTour(locale, 'projectStats'),
  '/tasks': locale => entityTour(locale, 'taskStats'),
  '/contracts/*': entityTour,
  '/contract/*': entityTour,
  '/options/*': entityTour,
  '/apps/*': entityTour,
  '/settings/*': commonTour,
  '/forms/*': commonTour,
  '/charts/*': commonTour,
  '/pages/*': commonTour,
  '/react-table': commonTour,
  '/notifications': commonTour
}

export const defaultTour = {
  en: commonTour('en'),
  fa: commonTour('fa'),
  ps: commonTour('ps')
}

export const normalizeTourPath = pathname => {
  const parts = (pathname || '/').split('/').filter(Boolean)

  if (['en', 'fa', 'ps'].includes(parts[0])) parts.shift()

  return `/${parts.join('/')}`.replace(/\/$/, '') || '/'
}

export const getPageTour = (pathname, locale = 'en') => {
  const resolvedLocale = tourUi[locale] ? locale : 'en'
  const normalizedPath = normalizeTourPath(pathname)
  const exactTour = pageTours[normalizedPath]

  if (exactTour) return exactTour(resolvedLocale)

  const wildcard = Object.entries(pageTours).find(([route]) => {
    if (!route.endsWith('/*')) return false

    const prefix = route.slice(0, -2)

    return normalizedPath === prefix || normalizedPath.startsWith(`${prefix}/`)
  })

  return wildcard ? wildcard[1](resolvedLocale) : defaultTour[resolvedLocale]
}
