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
      selectedPeriod: 'Your total for the selected period',
      attendance: 'Today’s attendance',
      onLeave: 'On leave',
      checkedIn: 'Checked in',
      noCheckIn: 'No check-in',
      checkedInAt: 'Checked in at {time}',
      today: 'Today’s status',
      leave: 'Pending leave',
      pendingLeave: 'Requests awaiting review',
      noPendingLeave: 'No pending leave requests'
    },
    workforce: {
      title: 'Workforce snapshot',
      subtitle: 'Attendance and leave status without private employee details',
      checkedIn: 'Checked in today',
      checkedInHint: 'Active staff with a recorded check-in',
      attendanceRate: 'Attendance rate',
      attendanceRateHint: 'Checked-in staff as a share of active staff',
      pendingLeave: 'Pending leave',
      pendingLeaveHint: 'Leave requests awaiting review',
      onLeave: 'Currently on leave',
      onLeaveHint: 'Approved leave covering today'
    },
    sales: {
      title: 'Sales pipeline',
      subtitle: 'Lead progress and follow-up workload',
      activeLeads: 'Active leads',
      followUpsHint: '{count} follow-ups due',
      followUpsDue: 'Follow-ups due',
      followUpsDueHint: 'Open leads with a due or overdue follow-up',
      won: 'Won in this period',
      winRateHint: '{rate}% win rate for closed leads',
      pipeline: 'Estimated pipeline',
      pipelineHint: 'Shown only with lead-value access',
      pipelineStage: 'Active pipeline stage'
    },
    payroll: {
      title: 'Payroll lifecycle',
      subtitle: 'Run status only; no employee salary amounts',
      total: 'Payroll records',
      finalizedHint: '{count} finalized and ready for payment',
      draft: 'Draft',
      draftHint: 'Records still being prepared',
      finalized: 'Finalized',
      finalizedHint: 'Ready for payment',
      paid: 'Paid',
      paidHint: 'Payment completed',
      needsRecalculation: 'Needs recalculation',
      needsRecalculationHint: 'Requires payroll review'
    },
    inventory: {
      title: 'Inventory control',
      subtitle: 'Stock position, handovers, and movement activity',
      availableUnits: 'Available units',
      lowStockTotalHint: '{count} items need stock attention',
      stockItems: 'Stock items',
      stockItemsHint: 'Items tracked in inventory',
      lowStock: 'Low or out of stock',
      lowStockHint: 'Items at or below their reorder level',
      pendingHandovers: 'Pending handovers',
      pendingHandoversHint: 'Asset handovers awaiting completion',
      movements: 'Stock movements',
      movementsHint: 'Recorded in the selected period',
      value: 'Stock value',
      valueHint: 'Shown only with inventory-valuation access'
    },
    profitability: {
      title: 'Project profitability',
      subtitle: 'Cash received less paid project costs for the selected period',
      margin: 'Project margin',
      cashBasis: 'Cash basis for the selected period',
      noProjects: 'No project financial activity in this period.'
    },
    common: {
      refresh: 'Refresh dashboard',
      refreshing: 'Refreshing dashboard',
      retry: 'Try again',
      loadError: 'Dashboard could not be loaded',
      viewAll: 'View all',
      noData: 'No data is available for this period.'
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

const dashboardAdditions = {
  fa: {
    personal: {
      attendance: 'حضور امروز',
      onLeave: 'در رخصتی',
      checkedIn: 'حاضر شده',
      noCheckIn: 'ثبت حضور ندارد',
      checkedInAt: 'ثبت حضور در {time}',
      today: 'وضعیت امروز',
      leave: 'رخصتی‌های در انتظار',
      pendingLeave: 'درخواست‌های در انتظار بررسی',
      noPendingLeave: 'درخواست رخصتی در انتظار وجود ندارد'
    },
    workforce: {
      title: 'نمای نیروی کار',
      subtitle: 'وضعیت حضور و رخصتی بدون جزئیات خصوصی کارمندان',
      checkedIn: 'حاضر شده امروز',
      checkedInHint: 'کارمندان فعال با ثبت حضور',
      attendanceRate: 'نرخ حضور',
      attendanceRateHint: 'سهم کارمندان حاضر از کارمندان فعال',
      pendingLeave: 'رخصتی‌های در انتظار',
      pendingLeaveHint: 'درخواست‌های رخصتی در انتظار بررسی',
      onLeave: 'اکنون در رخصتی',
      onLeaveHint: 'رخصتی‌های تأییدشده شامل امروز'
    },
    sales: {
      title: 'مسیر فروش',
      subtitle: 'پیشرفت سرنخ‌ها و کار پیگیری',
      activeLeads: 'سرنخ‌های فعال',
      followUpsHint: '{count} پیگیری سررسید شده',
      followUpsDue: 'پیگیری‌های سررسید شده',
      followUpsDueHint: 'سرنخ‌های باز با پیگیری سررسید یا تأخیرشده',
      won: 'برنده در این دوره',
      winRateHint: 'نرخ موفقیت {rate}% برای سرنخ‌های بسته‌شده',
      pipeline: 'ارزش برآوردی مسیر',
      pipelineHint: 'فقط با دسترسی ارزش سرنخ نمایش داده می‌شود',
      pipelineStage: 'مرحله فعال مسیر'
    },
    payroll: {
      title: 'چرخه معاشات',
      subtitle: 'فقط وضعیت دوره؛ بدون مبلغ معاش کارمندان',
      total: 'رکوردهای معاشات',
      finalizedHint: '{count} نهایی و آماده پرداخت',
      draft: 'پیش‌نویس',
      draftHint: 'رکوردهای در حال آماده‌سازی',
      finalized: 'نهایی‌شده',
      finalizedHint: 'آماده پرداخت',
      paid: 'پرداخت‌شده',
      paidHint: 'پرداخت تکمیل شده است',
      needsRecalculation: 'نیازمند محاسبه دوباره',
      needsRecalculationHint: 'نیازمند بررسی معاشات'
    },
    inventory: {
      title: 'کنترول موجودی',
      subtitle: 'وضعیت موجودی، تحویل‌دهی و فعالیت جابه‌جایی',
      availableUnits: 'واحدهای موجود',
      lowStockTotalHint: '{count} قلم نیازمند توجه موجودی است',
      stockItems: 'اقلام موجودی',
      stockItemsHint: 'اقلام ثبت‌شده در موجودی',
      lowStock: 'موجودی کم یا تمام‌شده',
      lowStockHint: 'اقلام در سطح یا پایین‌تر از حد سفارش',
      pendingHandovers: 'تحویل‌دهی‌های در انتظار',
      pendingHandoversHint: 'تحویل‌دهی دارایی‌ها در انتظار تکمیل',
      movements: 'جابه‌جایی موجودی',
      movementsHint: 'ثبت‌شده در دوره انتخاب‌شده',
      value: 'ارزش موجودی',
      valueHint: 'فقط با دسترسی ارزش‌گذاری موجودی نمایش داده می‌شود'
    },
    profitability: {
      title: 'سودآوری پروژه',
      subtitle: 'دریافت نقدی منهای هزینه‌های پرداخت‌شده پروژه در دوره انتخاب‌شده',
      margin: 'حاشیه پروژه',
      cashBasis: 'بر مبنای نقدی در دوره انتخاب‌شده',
      noProjects: 'در این دوره فعالیت مالی پروژه‌ای وجود ندارد.'
    },
    common: { noData: 'برای این دوره اطلاعاتی در دسترس نیست.' }
  },
  ps: {
    personal: {
      attendance: 'د نن حاضرۍ',
      onLeave: 'په رخصتۍ کې',
      checkedIn: 'حاضر شوی',
      noCheckIn: 'حاضري نه ده ثبت شوې',
      checkedInAt: 'په {time} حاضر شوی',
      today: 'د نن حالت',
      leave: 'د رخصتۍ پاتې غوښتنې',
      pendingLeave: 'د ارزونې په تمه غوښتنې',
      noPendingLeave: 'د رخصتۍ کومه پاتې غوښتنه نشته'
    },
    workforce: {
      title: 'د کارکوونکو لنډیز',
      subtitle: 'د حاضرۍ او رخصتۍ حالت، پرته له شخصي معلوماتو',
      checkedIn: 'نن حاضر شوي',
      checkedInHint: 'فعال کارکوونکي چې حاضري یې ثبت شوې',
      attendanceRate: 'د حاضرۍ کچه',
      attendanceRateHint: 'د فعالو کارکوونکو له ډلې د حاضر شویو ونډه',
      pendingLeave: 'پاتې رخصتۍ',
      pendingLeaveHint: 'د ارزونې په تمه د رخصتۍ غوښتنې',
      onLeave: 'اوس په رخصتۍ کې',
      onLeaveHint: 'تایید شوې رخصتۍ چې نن پکې شامله ده'
    },
    sales: {
      title: 'د پلور بهیر',
      subtitle: 'د سرنخونو پرمختګ او د تعقیب کار',
      activeLeads: 'فعال سرنخونه',
      followUpsHint: '{count} تعقیبونه د ترسره کېدو وخت لري',
      followUpsDue: 'د تعقیب وخت رسېدلی',
      followUpsDueHint: 'پرانیستي سرنخونه چې تعقیب یې پاتې یا ځنډېدلی دی',
      won: 'په دې موده کې ګټل شوي',
      winRateHint: 'د تړل شویو سرنخونو لپاره د ګټلو کچه {rate}%',
      pipeline: 'اټکلی د پلور بهیر',
      pipelineHint: 'یوازې د سرنخ د ارزښت په لاسرسي ښکاري',
      pipelineStage: 'د بهیر فعاله مرحله'
    },
    payroll: {
      title: 'د معاشاتو پړاو',
      subtitle: 'یوازې د پړاو حالت؛ د کارکوونکو معاش مبلغونه نه ښيي',
      total: 'د معاشاتو ریکارډونه',
      finalizedHint: '{count} نهایي او د ورکړې لپاره چمتو دي',
      draft: 'مسوده',
      draftHint: 'ریکارډونه لا چمتو کېږي',
      finalized: 'نهایي شوي',
      finalizedHint: 'د ورکړې لپاره چمتو',
      paid: 'ورکړل شوي',
      paidHint: 'ورکړه بشپړه شوې',
      needsRecalculation: 'بیا محاسبې ته اړتیا لري',
      needsRecalculationHint: 'د معاشاتو بیاکتنې ته اړتیا لري'
    },
    inventory: {
      title: 'د موجودۍ کنټرول',
      subtitle: 'د موجودۍ حالت، سپارنې او د لېږد فعالیت',
      availableUnits: 'شته واحدونه',
      lowStockTotalHint: '{count} توکي د موجودۍ پاملرنې ته اړتیا لري',
      stockItems: 'د موجودۍ توکي',
      stockItemsHint: 'هغه توکي چې په موجودۍ کې ثبت دي',
      lowStock: 'کم یا ختمه موجودي',
      lowStockHint: 'توکي چې د بیا فرمایش له کچې سره یا تر هغې کم دي',
      pendingHandovers: 'پاتې سپارنې',
      pendingHandoversHint: 'د شتمنیو سپارنې چې بشپړېدو ته په تمه دي',
      movements: 'د موجودۍ لېږدونه',
      movementsHint: 'په ټاکلې موده کې ثبت شوي',
      value: 'د موجودۍ ارزښت',
      valueHint: 'یوازې د موجودۍ د ارزونې په لاسرسي ښکاري'
    },
    profitability: {
      title: 'د پروژې ګټورتیا',
      subtitle: 'ترلاسه شوې نغدې منفي د پروژې ورکړل شوي لګښتونه په ټاکلې موده کې',
      margin: 'د پروژې حاشیه',
      cashBasis: 'په ټاکلې موده کې د نغدو پر بنسټ',
      noProjects: 'په دې موده کې د پروژې مالي فعالیت نشته.'
    },
    common: { noData: 'د دې مودې لپاره معلومات نشته.' }
  }
}

export const getDashboardDictionary = locale => {
  const base = translations[locale] || translations.en
  const additions = dashboardAdditions[locale] || {}

  return {
    ...base,
    ...additions,
    personal: { ...base.personal, ...additions.personal },
    common: { ...base.common, ...additions.common }
  }
}
