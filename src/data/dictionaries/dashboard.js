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
      pipeline: 'Potential Deal Value',
      pipelineHint: '{count} Active Deals and Contracts',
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
    funnel: {
      title: 'Customer Pipeline',
      subtitle: 'How customers move through sales steps',
      empty: 'No lead pipeline records are available.'
    },
    projects: {
      title: 'Important Projects',
      subtitle: 'Project progress, worked hours, and deadlines',
      tasks: '{completed} of {total} tasks complete',
      hours: '{actual}h logged / {estimated}h estimated',
      due: 'Due {date}',
      overdue: 'Overdue {date}',
      empty: 'No active projects require tracking.'
    },
    urgent: {
      title: 'Urgent Tasks',
      subtitle: 'Important items that need immediate attention',
      outstanding: 'Unpaid Bills',
      outstandingHint: 'Uncollected money from customers',
      contracts: 'Expiring Contracts',
      contractsHint: 'Contracts ending within 30 days',
      loans: 'Staff Loans',
      loanSummary: '{count} active loans · {amount} base balance',
      inventory: 'Low Stock Warning',
      inventoryHint: 'Products running out of stock',
      due: 'Due {date}',
      monthly: '{amount} monthly deduction',
      noOutstanding: 'No outstanding balances need attention.',
      noContracts: 'No contracts expire within the next 30 days.',
      noLoans: 'No active loan balances are pending.',
      noInventory: 'Inventory levels are above all reorder thresholds.'
    },
    personal: {
      openTasks: 'Open tasks',
      assigned: 'Currently assigned to you',
      overdue: 'Overdue tasks',
      needsAttention: 'Assignments needing attention',
      hours: 'Logged hours',
      thisMonth: 'Your total for this month',
      selectedPeriod: 'Your total for the selected period',
      loan: 'Loan balance',
      loanHint: '{count} active loans',
      noStaff: 'Your user account is not connected to a staff profile.'
    },
    statusLabels: {
      staff: 'Staff loans',
      corporate: 'Company debts',
      low: 'Low stock',
      out: 'Out of stock'
    },
    common: {
      refresh: 'Refresh dashboard',
      refreshing: 'Refreshing dashboard',
      retry: 'Try again',
      loadError: 'Dashboard could not be loaded',
      viewAll: 'View all',
      noData: 'No data is available for the selected period.'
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
      pipeline: 'ارزش معامله‌های در جریان',
      pipelineHint: '{count} مشتریان احتمالی و قراردادهای فعال',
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
    funnel: {
      title: 'مراحل مشتریان احتمالی',
      subtitle: 'پیشرفت مشتریان در مراحل فروش',
      empty: 'هیچ سرنخی در پایپ‌لاین موجود نیست.'
    },
    projects: {
      title: 'پروژه‌های مهم',
      subtitle: 'پیشرفت کارها، ساعات کاری و ضرب‌الاجل‌ها',
      tasks: '{completed} از {total} وظیفه تکمیل',
      hours: '{actual} ساعت ثبت / {estimated} ساعت تخمین',
      due: 'موعد {date}',
      overdue: 'گذشته از موعد {date}',
      empty: 'پروژه فعالی برای پیگیری وجود ندارد.'
    },
    urgent: {
      title: 'کارهای فوری',
      subtitle: 'مواردی که نیاز به رسیدگی عاجل دارند',
      outstanding: 'فاکتورهای باقی‌مانده',
      outstandingHint: 'پول‌های باقی‌مانده نزد مشتریان',
      contracts: 'قراردادهای در حال ختم',
      contractsHint: 'قراردادهایی که تا ۳۰ روز دیگر ختم می‌شوند',
      loans: 'قرضه‌های کارمندان',
      loanSummary: '{count} قرضه فعال · {amount} باقی‌مانده پایه',
      inventory: 'هشدار کمبود اجناس',
      inventoryHint: 'اجناسی که مقدارشان کم شده است',
      due: 'موعد {date}',
      monthly: 'کسر ماهانه {amount}',
      noOutstanding: 'هیچ باقی‌مانده قابل پیگیری وجود ندارد.',
      noContracts: 'در ۳۰ روز آینده قراردادی منقضی نمی‌شود.',
      noLoans: 'هیچ قرضه فعال باقی نمانده است.',
      noInventory: 'تمام موجودی‌ها بالاتر از حد سفارش است.'
    },
    personal: {
      openTasks: 'وظایف باز',
      assigned: 'وظایف سپرده‌شده به شما',
      overdue: 'وظایف تأخیرشده',
      needsAttention: 'وظایف نیازمند توجه',
      hours: 'ساعات ثبت‌شده',
      thisMonth: 'مجموع شما در این ماه',
      selectedPeriod: 'مجموع شما در دوره انتخاب‌شده',
      loan: 'باقی‌مانده قرضه',
      loanHint: '{count} قرضه فعال',
      noStaff: 'حساب کاربری شما به پروفایل کارمند وصل نیست.'
    },
    statusLabels: {
      staff: 'طلبات از کارمندان',
      corporate: 'دیون شرکت',
      low: 'موجودی کم',
      out: 'ناموجود'
    },
    common: {
      refresh: 'تازه‌سازی دشبورد',
      refreshing: 'دشبورد در حال تازه‌سازی است',
      retry: 'دوباره کوشش کنید',
      loadError: 'دشبورد بارگیری نشد',
      viewAll: 'مشاهده همه',
      noData: 'برای دوره انتخاب‌شده داده‌ای موجود نیست.'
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
      pipeline: 'د روانو معاملو ارزښت',
      pipelineHint: '{count} فعال پیرودونکي او قراردادونه',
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
    funnel: {
      title: 'د احتمالي پیرودونکو پړاوونه',
      subtitle: 'د پلور په پړاوونو کې د پیرودونکو پرمختګ',
      empty: 'په پایپ‌لاین کې لیډونه نشته.'
    },
    projects: {
      title: 'مهمې پروژې',
      subtitle: 'د کارونو پرمختګ، کاري ساعتونه او ټاکل شوې نېټې',
      tasks: 'له {total} څخه {completed} دندې بشپړې',
      hours: '{actual} ساعته ثبت / {estimated} ساعته اټکل',
      due: 'نېټه {date}',
      overdue: 'له نېټې اوښتی {date}',
      empty: 'د څارنې لپاره فعاله پروژه نشته.'
    },
    urgent: {
      title: 'عاجل کارونه',
      subtitle: 'هغه توکي چې عاجلې پاملرنې ته اړتیا لري',
      outstanding: 'پاتې شوې فاکتورې',
      outstandingHint: 'له پیرودونکو څخه پاتې شوې پیسې',
      contracts: 'د پای ته رسېدونکو قراردادونه',
      contractsHint: 'هغه قراردادونه چې تر ۳۰ ورځو پورې پای ته رسیږي',
      loans: 'د کارکوونکو پورونه',
      loanSummary: '{count} فعال پورونه · {amount} پاتې بیلانس',
      inventory: 'د جنسونو د کمښت خبرتیا',
      inventoryHint: 'هغه جنسونه چې په ختمېدو دي',
      due: 'نېټه {date}',
      monthly: 'میاشتنی کسر {amount}',
      noOutstanding: 'د تعقیب لپاره پاتې بیلانس نشته.',
      noContracts: 'په راتلونکو ۳۰ ورځو کې قرارداد نه پای ته رسېږي.',
      noLoans: 'فعال پاتې پور نشته.',
      noInventory: 'ټوله ذخیره د بیا فرمایش له کچې لوړه ده.'
    },
    personal: {
      openTasks: 'پرانیستې دندې',
      assigned: 'تاسو ته سپارل شوې دندې',
      overdue: 'ځنډېدلې دندې',
      needsAttention: 'پاملرنې ته اړتیا لرونکې دندې',
      hours: 'ثبت شوي ساعتونه',
      thisMonth: 'ستاسو د دې میاشتې مجموعه',
      selectedPeriod: 'ستاسو د ټاکل شوې مودې مجموعه',
      loan: 'د پور بیلانس',
      loanHint: '{count} فعال پورونه',
      noStaff: 'ستاسو حساب د کارکوونکي له پروفایل سره نه دی تړلی.'
    },
    statusLabels: {
      staff: 'له کارکوونکو څخه غوښتنې',
      corporate: 'د شرکت پورونه',
      low: 'کمه زېرمه',
      out: 'له زېرمې وتلی'
    },
    common: {
      refresh: 'ډشبورډ تازه کول',
      refreshing: 'ډشبورډ تازه کېږي',
      retry: 'بیا هڅه وکړئ',
      loadError: 'ډشبورډ پورته نه شو',
      viewAll: 'ټول کتل',
      noData: 'د ټاکلې مودې لپاره معلومات نشته.'
    }
  }
}

export const getDashboardDictionary = locale => translations[locale] || translations.en
