const translations = {
  en: {
    title: 'Dashboard overview',
    subtitle: 'Welcome back, {name}. Here is the latest operational picture.',
    period: {
      label: 'Reporting period',
      THIS_MONTH: 'This Month',
      LAST_MONTH: 'Last Month',
      THIS_QUARTER: 'This Quarter',
      THIS_YEAR: 'This Year',
      ALL_TIME: 'All Time',
      CUSTOM: 'Custom Range',
      startDate: 'Start date',
      endDate: 'End date'
    },
    kpis: {
      netProfit: 'Net Profit',
      netProfitHint: 'Money left after expenses',
      revenue: 'Total Income',
      revenueHint: '{amount} Uncollected',
      expenses: 'Expenses',
      expensesHint: 'Business costs and salaries',
      operations: 'Active Projects and Open Tasks',
      operationsHint: '{projects} active projects · {tasks} pending tasks',
      workforce: 'Workforce attendance',
      workforceHint: '{rate}% of active staff checked in'
    },
    cashFlow: {
      title: 'Income and Expense Trend',
      subtitle: 'Income versus costs and salaries',
      income: 'Total income',
      expenses: 'Expenses & salaries'
    },
    distribution: {
      title: 'Money In and Out',
      subtitle: 'Where money comes from and goes',
      income: 'Income',
      expense: 'Expense',
      total: 'Total value'
    },
    urgent: {
      title: 'Urgent Tasks',
      subtitle: 'Important items that need immediate attention',
      outstanding: 'Unpaid Bills',
      outstandingHint: 'Uncollected money from customers',
      contracts: 'Expiring Contracts',
      contractsHint: 'Contracts ending within 30 days',
      due: 'Due {date}',
      noOutstanding: 'No outstanding balances need attention.',
      noContracts: 'No contracts expire within the next 30 days.'
    },
    personal: {
      openTasks: 'Open tasks',
      assigned: 'Currently assigned to you',
      overdue: 'Overdue tasks',
      needsAttention: 'Assignments needing attention',
      hours: 'Logged hours',
      thisMonth: 'Your total for this month',
      selectedPeriod: 'Your total for the selected period'
    },
    common: {
      refresh: 'Refresh dashboard',
      refreshing: 'Refreshing dashboard',
      retry: 'Try again',
      loadError: 'Dashboard could not be loaded',
      viewAll: 'View all'
    }
  },
  fa: {
    title: 'نمای کلی دشبورد',
    subtitle: 'خوش آمدید، {name}. آخرین وضعیت عملیاتی دشبورد را ببینید.',
    period: {
      label: 'دوره گزارش',
      THIS_MONTH: 'این ماه',
      LAST_MONTH: 'ماه گذشته',
      THIS_QUARTER: 'این ربع',
      THIS_YEAR: 'امسال',
      ALL_TIME: 'تمام زمان',
      CUSTOM: 'محدوده دلخواه',
      startDate: 'تاریخ شروع',
      endDate: 'تاریخ پایان'
    },
    kpis: {
      netProfit: 'مفاد خالص',
      netProfitHint: 'حاصلات منفی تمام مصارف و معاشات',
      revenue: 'کل درآمد',
      revenueHint: '{amount} باقی‌مانده',
      expenses: 'مصارف',
      expensesHint: 'مصارف روزمره و معاشات',
      operations: 'پروژه‌های فعال و کارهای باقی‌مانده',
      operationsHint: '{projects} پروژه فعال · {tasks} وظیفه در انتظار',
      workforce: 'حضور نیروی کار',
      workforceHint: '{rate}% کارمندان فعال حاضر شده‌اند'
    },
    cashFlow: {
      title: 'روند درآمد و مصارف',
      subtitle: 'مقایسه درآمد با مصارف و معاشات',
      income: 'مجموع درآمد',
      expenses: 'مصارف و معاشات'
    },
    distribution: {
      title: 'تقسیمات مالی',
      subtitle: 'منابع درآمد و مجرای مصارف',
      income: 'درآمد',
      expense: 'مصرف',
      total: 'ارزش مجموعی'
    },
    urgent: {
      title: 'کارهای فوری',
      subtitle: 'مواردی که نیاز به رسیدگی عاجل دارند',
      outstanding: 'فاکتورهای باقی‌مانده',
      outstandingHint: 'پول‌های باقی‌مانده نزد مشتریان',
      contracts: 'قراردادهای در حال ختم',
      contractsHint: 'قراردادهایی که تا ۳۰ روز دیگر ختم می‌شوند',
      due: 'موعد {date}',
      noOutstanding: 'هیچ باقی‌مانده قابل پیگیری وجود ندارد.',
      noContracts: 'در ۳۰ روز آینده قراردادی منقضی نمی‌شود.'
    },
    personal: {
      openTasks: 'وظایف باز',
      assigned: 'وظایف سپرده‌شده به شما',
      overdue: 'وظایف تأخیرشده',
      needsAttention: 'وظایف نیازمند توجه',
      hours: 'ساعات ثبت‌شده',
      thisMonth: 'مجموع شما در این ماه',
      selectedPeriod: 'مجموع شما در دوره انتخاب‌شده'
    },
    common: {
      refresh: 'تازه‌سازی دشبورد',
      refreshing: 'دشبورد در حال تازه‌سازی است',
      retry: 'دوباره کوشش کنید',
      loadError: 'دشبورد بارگیری نشد',
      viewAll: 'مشاهده همه'
    }
  },
  ps: {
    title: 'د ادارې عمومي لید',
    subtitle: 'ښه راغلاست، {name}. د ادارې وروستی عملیاتي حالت وګورئ.',
    period: {
      label: 'د راپور موده',
      THIS_MONTH: 'دا میاشت',
      LAST_MONTH: 'تېره میاشت',
      THIS_QUARTER: 'دا ربع',
      THIS_YEAR: 'دا کال',
      ALL_TIME: 'ټول وخت',
      CUSTOM: 'ځانګړې موده',
      startDate: 'د پیل نېټه',
      endDate: 'د پای نېټه'
    },
    kpis: {
      netProfit: 'سوچه ګټه',
      netProfitHint: 'وټه منفي ټول لګښتونه او معاشونه',
      revenue: 'ټوله وټه',
      revenueHint: '{amount} نا ترلاسه شوې',
      expenses: 'لګښتونه',
      expensesHint: 'د دفتر لګښتونه او معاشونه',
      operations: 'فعالې پروژې او پاتې کارونه',
      operationsHint: '{projects} فعالې پروژې · {tasks} پاتې دندې',
      workforce: 'د کارکوونکو حاضري',
      workforceHint: '{rate}% فعال کارکوونکي حاضر دي'
    },
    cashFlow: {
      title: 'د درآمد او لګښتونو بهیر',
      subtitle: 'د لګښتونو او معاشونو سره د درآمد پرتلنه',
      income: 'ټول عاید',
      expenses: 'لګښتونه او معاشونه'
    },
    distribution: {
      title: 'مالي وېش',
      subtitle: 'د پیسو سرچینې او د لګښت ځایونه',
      income: 'عاید',
      expense: 'لګښت',
      total: 'ټول ارزښت'
    },
    urgent: {
      title: 'عاجل کارونه',
      subtitle: 'هغه توکي چې عاجلې پاملرنې ته اړتیا لري',
      outstanding: 'پاتې شوې فاکتورې',
      outstandingHint: 'له پیرودونکو څخه پاتې شوې پیسې',
      contracts: 'د پای ته رسېدونکو قراردادونه',
      contractsHint: 'هغه قراردادونه چې تر ۳۰ ورځو پورې پای ته رسیږي',
      due: 'نېټه {date}',
      noOutstanding: 'د تعقیب لپاره پاتې بیلانس نشته.',
      noContracts: 'په راتلونکو ۳۰ ورځو کې قرارداد نه پای ته رسېږي.'
    },
    personal: {
      openTasks: 'پرانیستې دندې',
      assigned: 'تاسو ته سپارل شوې دندې',
      overdue: 'ځنډېدلې دندې',
      needsAttention: 'پاملرنې ته اړتیا لرونکې دندې',
      hours: 'ثبت شوي ساعتونه',
      thisMonth: 'ستاسو د دې میاشتې مجموعه',
      selectedPeriod: 'ستاسو د ټاکل شوې مودې مجموعه'
    },
    common: {
      refresh: 'ډشبورډ تازه کول',
      refreshing: 'ډشبورډ تازه کېږي',
      retry: 'بیا هڅه وکړئ',
      loadError: 'ډشبورډ پورته نه شو',
      viewAll: 'ټول کتل'
    }
  }
}

export const getDashboardDictionary = locale => translations[locale] || translations.en
