const translations = {
  en: {
    optionLabels: {
      status: {
        PLANNING: 'Planning',
        IN_PROGRESS: 'In Progress',
        ON_HOLD: 'On Hold',
        COMPLETED: 'Completed',
        CANCELLED: 'Cancelled'
      },
      priority: { LOW: 'Low', MEDIUM: 'Medium', HIGH: 'High', URGENT: 'Urgent' }
    },
    metrics: {
      active: 'Active Projects',
      budget: 'Active Portfolio Budget',
      hours: 'Active Portfolio Hours',
      overdue: 'Overdue Projects'
    },
    filters: {
      search: 'Search projects',
      searchPlaceholder: 'Code, title, or sponsor...',
      client: 'Client',
      manager: 'Project manager',
      status: 'Status',
      priority: 'Priority',
      allClients: 'All clients',
      allManagers: 'All managers',
      allStatuses: 'All statuses',
      allPriorities: 'All priorities',
      clear: 'Clear filters'
    },
    table: {
      project: 'Code & Title',
      client: 'Client',
      team: 'Manager & Team',
      timeline: 'Timeline',
      hours: 'Hours Progress',
      budget: 'Budget',
      status: 'Status',
      priority: 'Priority',
      actions: 'Actions'
    },
    actions: {
      add: 'New Project',
      view: 'View Details',
      edit: 'Edit Project',
      manageMembers: 'Manage Members',
      delete: 'Delete Project',
      cancel: 'Cancel',
      create: 'Create Project',
      save: 'Save Changes',
      saving: 'Saving...',
      assign: 'Assign Member',
      remove: 'Remove',
      link: 'Update Contract',
      unlink: 'Unlink Contract',
      changeStatus: 'Change Status',
      cancelProject: 'Cancel Project',
      reopenProject: 'Reopen Project',
      close: 'Close'
    },
    form: {
      addTitle: 'Create Project',
      editTitle: 'Edit Project',
      basePreview: 'Base amount — {currency}',
      optional: 'Optional',
      teamHelp: 'Team members are added to the project automatically.'
    },
    tabs: {
      general: 'Project information',
      planning: 'Planning and ownership',
      financial: 'Financial terms'
    },
    fields: {
      title: 'Title',
      description: 'Description',
      client: 'Client',
      contract: 'Contract',
      manager: 'Project Manager',
      teams: 'Teams',
      status: 'Status',
      priority: 'Priority',
      country: 'Country',
      area: 'Project Area',
      sponsor: 'Project Sponsor',
      estimatedHours: 'Estimated Hours',
      actualHours: 'Actual Hours',
      budget: 'Budget',
      currency: 'Currency',
      exchangeRate: 'USD / AFN Exchange Rate',
      startDate: 'Start Date',
      endDate: 'End Date',
      actualEndDate: 'Actual End Date',
      member: 'Staff Member',
      role: 'Project Role'
    },
    placeholders: {
      client: 'Select client',
      contract: 'No linked contract',
      manager: 'Select manager',
      status: 'Select status',
      priority: 'Select priority',
      member: 'Select staff',
      role: 'e.g. Lead Developer',
      task: 'Select task'
    },
    detail: {
      overview: 'Overview & Info',
      team: 'Team Members',
      contract: 'Contract',
      timesheets: 'Hours & Timesheets',
      tasks: 'Tasks',
      finances: 'Finances',
      scope: 'Project Scope',
      financial: 'Financial Breakdown',
      timeline: 'Timeline & Progress',
      noMembers: 'No team members assigned.',
      noContract: 'No contract is linked to this project.',
      noTimesheets: 'No project timesheets have been logged.',
      noFinances: 'No project financial records are available.',
      revenue: 'Total Revenue',
      expenses: 'Total Expenses',
      profit: 'Net Profitability',
      income: 'Income',
      cashReceived: 'Cash Received',
      cashExpenses: 'Paid Expenses',
      netCashProfit: 'Net Cash Profit',
      pendingCollection: 'Pending Collection',
      transactionAmount: 'Transaction Budget',
      baseAmount: 'Base Budget',
      rate: 'Locked Exchange Rate',
      assigned: 'Assigned',
      staff: 'Staff',
      date: 'Date',
      hours: 'Hours',
      note: 'Description',
      type: 'Type',
      amount: 'Amount',
      task: 'Task'
    },
    common: {
      notAvailable: '—',
      overdue: 'Overdue',
      daysRemaining: '{days} day(s) remaining',
      daysOverdue: '{days} day(s) overdue',
      completed: 'Completed',
      unassigned: 'Unassigned',
      noTeam: 'No team',
      noEstimate: 'No estimate',
      noActiveOptions: 'No active options available',
      loading: 'Loading...',
      of: 'of',
      rowsPerPage: 'Rows per page:'
    },
    empty: { title: 'No projects found', description: 'Create a project or adjust the current search and filters.' },
    delete: { title: 'Delete project', description: 'Delete {name}? This cannot be undone.' },
    validation: {
      required: 'This field is required.',
      titleTooLong: 'Title must not exceed 191 characters.',
      numberInvalid: 'Enter a valid non-negative number.',
      positiveInvalid: 'Enter a value greater than zero.',
      dateInvalid: 'Enter a valid date.',
      dateRangeInvalid: 'End date must be on or after start date.',
      activeContractRequired: 'Choose an active contract.',
      activeClientRequired: 'Choose an active client.',
      contractDateRange: 'Project dates must be within the contract dates.',
      invalidRelation: 'One or more selected records are invalid.',
      duplicateMember: 'This staff member is already assigned to the project.',
      planningStatusUnavailable: 'The Planning project status is unavailable.',
      inProgressStatusUnavailable: 'The In Progress project status is unavailable.',
      invalidStatusTransition: 'This project status change is not allowed.',
      cancellationReasonRequired: 'Enter a reason for cancelling the project.',
      reopenReasonRequired: 'Enter a reason for reopening the project.',
      reasonTooLong: 'The reason must not exceed 1,000 characters.',
      openTasksMustBeClosed: 'Complete or cancel all project tasks before completing the project.'
    },
    messages: {
      unauthenticated: 'Authentication is required.',
      forbidden: 'You do not have permission for this action.',
      loadFailed: 'Projects could not be loaded.',
      optionsLoadFailed: 'Project form options could not be loaded.',
      detailLoadFailed: 'Project details could not be loaded.',
      notFound: 'Project was not found.',
      created: 'Project created successfully.',
      updated: 'Project updated successfully.',
      statusUpdated: 'Project status updated successfully.',
      deleted: 'Project deleted successfully.',
      memberAssigned: 'Team member assigned successfully.',
      memberRemoved: 'Team member removed successfully.',
      contractUpdated: 'Linked contract updated successfully.',
      operationFailed: 'The operation could not be completed.',
      duplicate: 'A conflicting project record already exists.',
      inUse: 'Only an untouched Planning project with no linked contract or operational history can be deleted.',
      reopened: 'Project reopened successfully.'
    },
    cancellation: {
      title: 'Cancel Project',
      description: 'Enter a reason for cancelling {project}.',
      thisProject: 'this project',
      reasonLabel: 'Cancellation reason',
      reasonPlaceholder: 'Explain why this project is being cancelled.',
      reasonHelp: 'The reason is saved in the audit trail.',
      reasonRequired: 'Enter a cancellation reason.',
      processing: 'Cancelling...',
      confirm: 'Cancel Project'
    },
    reopen: {
      title: 'Reopen Project',
      description: 'Enter a reason for reopening {project}.',
      thisProject: 'this project',
      reasonLabel: 'Reopen reason',
      reasonPlaceholder: 'Explain why this project needs to be reopened.',
      reasonHelp: 'The reason is saved in the audit trail.',
      reasonRequired: 'Enter a reopen reason.',
      processing: 'Reopening...',
      confirm: 'Reopen Project'
    }
  }
}

const fa = {
  optionLabels: {
    status: {
      PLANNING: 'برنامه‌ریزی',
      IN_PROGRESS: 'در حال اجرا',
      ON_HOLD: 'در انتظار',
      COMPLETED: 'تکمیل‌شده',
      CANCELLED: 'لغو‌شده'
    },
    priority: { LOW: 'پایین', MEDIUM: 'متوسط', HIGH: 'بالا', URGENT: 'فوری' }
  },
  metrics: {
    active: 'پروژه‌های فعال',
    budget: 'بودجه مجموعی',
    hours: 'نمای کلی ساعت‌ها',
    overdue: 'پروژه‌های تأخیرشده'
  },
  filters: {
    search: 'جستجوی پروژه‌ها',
    searchPlaceholder: 'کد، عنوان یا حامی...',
    client: 'مشتری',
    manager: 'مدیر پروژه',
    status: 'وضعیت',
    priority: 'اولویت',
    allClients: 'همه مشتریان',
    allManagers: 'همه مدیران',
    allStatuses: 'همه وضعیت‌ها',
    allPriorities: 'همه اولویت‌ها',
    clear: 'پاک‌کردن فلترها'
  },
  table: {
    project: 'کد و عنوان',
    client: 'مشتری',
    team: 'مدیر و تیم',
    timeline: 'زمان‌بندی',
    hours: 'پیشرفت ساعت‌ها',
    budget: 'بودجه',
    status: 'وضعیت',
    priority: 'اولویت',
    actions: 'عملیات'
  },
  actions: {
    add: 'پروژه جدید',
    view: 'مشاهده جزئیات',
    edit: 'ویرایش پروژه',
    manageMembers: 'مدیریت اعضا',
    delete: 'حذف پروژه',
    cancel: 'لغو',
    create: 'ایجاد پروژه',
    save: 'ذخیره تغییرات',
    saving: 'در حال ذخیره...',
    assign: 'تعیین عضو',
    remove: 'حذف',
    link: 'به‌روزرسانی قرارداد',
    unlink: 'لغو پیوند قرارداد',
    changeStatus: 'تغییر وضعیت',
    close: 'بستن'
  },
  form: {
    addTitle: 'ایجاد پروژه',
    editTitle: 'ویرایش پروژه',
    description: 'محدوده، مسئولیت، زمان‌بندی و ارزش‌های مالی تثبیت‌شده پروژه را تعیین کنید.',
    basePreview: 'مبلغ پایه — {currency}',
    optional: 'اختیاری'
  },
  tabs: {
    general: 'معلومات پروژه',
    planning: 'برنامه‌ریزی و مسئولیت',
    financial: 'شرایط مالی'
  },
  fields: {
    title: 'عنوان',
    description: 'توضیحات',
    client: 'مشتری',
    contract: 'قرارداد',
    manager: 'مدیر پروژه',
    status: 'وضعیت',
    priority: 'اولویت',
    country: 'کشور / حوزه قضایی',
    area: 'حوزه پروژه',
    sponsor: 'حامی پروژه',
    estimatedHours: 'ساعت‌های تخمینی',
    actualHours: 'ساعت‌های واقعی',
    budget: 'بودجه',
    currency: 'واحد پول',
    exchangeRate: 'نرخ تبدیل دالر / افغانی',
    startDate: 'تاریخ آغاز',
    endDate: 'تاریخ پایان',
    actualEndDate: 'تاریخ پایان واقعی',
    member: 'عضو کارکنان',
    role: 'نقش در پروژه'
  },
  placeholders: {
    client: 'مشتری را انتخاب کنید',
    contract: 'قراردادی پیوند نشده است',
    manager: 'مدیر را انتخاب کنید',
    status: 'وضعیت را انتخاب کنید',
    priority: 'اولویت را انتخاب کنید',
    member: 'کارمند را انتخاب کنید',
    role: 'مثلاً توسعه‌دهنده ارشد',
    task: 'وظیفه را انتخاب کنید'
  },
  detail: {
    overview: 'نمای کلی و اطلاعات',
    team: 'اعضای تیم',
    contract: 'قرارداد',
    timesheets: 'ساعت‌ها و حاضری‌ها',
    tasks: 'وظایف',
    finances: 'مالی',
    scope: 'محدوده پروژه',
    financial: 'جزئیات مالی',
    timeline: 'زمان‌بندی و پیشرفت',
    noMembers: 'هیچ عضو تیمی تعیین نشده است.',
    noContract: 'هیچ قراردادی به این پروژه پیوند نشده است.',
    noTimesheets: 'هیچ حاضریی برای پروژه ثبت نشده است.',
    noFinances: 'هیچ رکورد مالی برای پروژه موجود نیست.',
    revenue: 'مجموع درآمد',
    expenses: 'مجموع مصارف',
    profit: 'سود خالص',
    income: 'درآمد',
    cashReceived: 'دریافتی نقدی',
    cashExpenses: 'مصارف پرداخت‌شده',
    netCashProfit: 'سود نقدی خالص',
    pendingCollection: 'در انتظار دریافت',
    transactionAmount: 'بودجه معامله',
    baseAmount: 'بودجه پایه',
    rate: 'نرخ تبدیل تثبیت‌شده',
    assigned: 'تعیین‌شده',
    staff: 'کارکنان',
    date: 'تاریخ',
    hours: 'ساعت‌ها',
    note: 'توضیحات',
    type: 'نوع',
    amount: 'مبلغ',
    task: 'وظیفه'
  },
  common: {
    notAvailable: '—',
    overdue: 'تأخیرشده',
    daysRemaining: '{days} روز باقی مانده',
    daysOverdue: '{days} روز تأخیر',
    completed: 'تکمیل‌شده',
    unassigned: 'تعیین‌نشده',
    noTeam: 'بدون تیم',
    noActiveOptions: 'گزینه فعالی موجود نیست',
    loading: 'در حال بارگذاری...',
    of: 'از',
    rowsPerPage: 'ردیف در هر صفحه:'
  },
  empty: { title: 'پروژه‌ای یافت نشد', description: 'یک پروژه ایجاد کنید یا جستجو و فلترهای فعلی را تغییر دهید.' },
  delete: { title: 'حذف پروژه', description: 'پروژه {name} حذف شود؟ این عمل قابل بازگشت نیست.' },
  validation: {
    required: 'این فیلد الزامی است.',
    titleTooLong: 'عنوان نباید بیشتر از ۱۹۱ نویسه باشد.',
    numberInvalid: 'یک عدد معتبر و غیرمنفی وارد کنید.',
    positiveInvalid: 'مقداری بزرگ‌تر از صفر وارد کنید.',
    dateInvalid: 'یک تاریخ معتبر وارد کنید.',
    dateRangeInvalid: 'تاریخ پایان باید برابر یا بعد از تاریخ آغاز باشد.',
    activeContractRequired: 'یک قرارداد فعال انتخاب کنید.',
      activeClientRequired: 'یک مشتری فعال انتخاب کنید.',
    contractDateRange: 'تاریخ‌های پروژه باید داخل تاریخ قرارداد باشد.',
    invalidRelation: 'یک یا چند رکورد انتخاب‌شده معتبر نیست.',
    duplicateMember: 'این کارمند قبلاً به پروژه تعیین شده است.'
  },
  messages: {
    unauthenticated: 'ورود به سیستم الزامی است.',
    forbidden: 'اجازه انجام این عمل را ندارید.',
    loadFailed: 'پروژه‌ها بارگذاری نشدند.',
    optionsLoadFailed: 'گزینه‌های فرم پروژه بارگذاری نشدند.',
    detailLoadFailed: 'جزئیات پروژه بارگذاری نشد.',
    notFound: 'پروژه یافت نشد.',
    created: 'پروژه با موفقیت ایجاد شد.',
    updated: 'پروژه با موفقیت به‌روزرسانی شد.',
    statusUpdated: 'وضعیت پروژه با موفقیت به‌روزرسانی شد.',
    deleted: 'پروژه با موفقیت حذف شد.',
    memberAssigned: 'عضو تیم با موفقیت تعیین شد.',
    memberRemoved: 'عضو تیم با موفقیت حذف شد.',
    contractUpdated: 'قرارداد پیوندشده با موفقیت به‌روزرسانی شد.',
    operationFailed: 'عملیات تکمیل نشد.',
    duplicate: 'یک رکورد پروژه متضاد از قبل وجود دارد.',
    inUse: 'این پروژه رکوردهای عملیاتی یا مالی پیوندشده دارد و حذف نمی‌شود.'
  }
}

const ps = {
  optionLabels: {
    status: {
      PLANNING: 'پلان جوړونه',
      IN_PROGRESS: 'د ترسره کېدو په حال کې',
      ON_HOLD: 'ځنډول شوی',
      COMPLETED: 'بشپړ شوی',
      CANCELLED: 'لغوه شوی'
    },
    priority: { LOW: 'ټیټ', MEDIUM: 'منځنی', HIGH: 'لوړ', URGENT: 'عاجل' }
  },
  metrics: {
    active: 'فعالې پروژې',
    budget: 'ټوله بودیجه',
    hours: 'د ساعتونو لنډیز',
    overdue: 'ځنډېدلې پروژې'
  },
  filters: {
    search: 'پروژې ولټوئ',
    searchPlaceholder: 'کوډ، سرلیک یا ملاتړکوونکی...',
    client: 'پېرودونکی',
    manager: 'د پروژې مدیر',
    status: 'حالت',
    priority: 'لومړیتوب',
    allClients: 'ټول پېرودونکي',
    allManagers: 'ټول مدیران',
    allStatuses: 'ټول حالتونه',
    allPriorities: 'ټول لومړیتوبونه',
    clear: 'فلټرونه پاک کړئ'
  },
  table: {
    project: 'کوډ او سرلیک',
    client: 'پېرودونکی',
    team: 'مدیر او ټیم',
    timeline: 'مهالوېش',
    hours: 'د ساعتونو پرمختګ',
    budget: 'بودیجه',
    status: 'حالت',
    priority: 'لومړیتوب',
    actions: 'کړنې'
  },
  actions: {
    add: 'نوې پروژه',
    view: 'جزییات کتل',
    edit: 'پروژه سمول',
    manageMembers: 'د غړو اداره',
    delete: 'پروژه ړنګول',
    cancel: 'لغوه',
    create: 'پروژه جوړول',
    save: 'بدلونونه ساتل',
    saving: 'ساتل کېږي...',
    assign: 'غړی ټاکل',
    remove: 'لرې کول',
    link: 'قرارداد تازه کول',
    unlink: 'د قرارداد تړاو لرې کول',
    changeStatus: 'حالت بدلول',
    close: 'بندول'
  },
  form: {
    addTitle: 'پروژه جوړول',
    editTitle: 'پروژه سمول',
    description: 'د پروژې حدود، مسئولیت، مهالوېش او تثبیت شوي مالي ارزښتونه وټاکئ.',
    basePreview: 'بنسټیزه اندازه — {currency}',
    optional: 'اختیاري'
  },
  tabs: {
    general: 'د پروژې معلومات',
    planning: 'پلان او مسئولیت',
    financial: 'مالي شرایط'
  },
  fields: {
    title: 'سرلیک',
    description: 'تشریح',
    client: 'پېرودونکی',
    contract: 'قرارداد',
    manager: 'د پروژې مدیر',
    status: 'حالت',
    priority: 'لومړیتوب',
    country: 'هېواد / قضایي حوزه',
    area: 'د پروژې ساحه',
    sponsor: 'د پروژې ملاتړکوونکی',
    estimatedHours: 'اټکل شوي ساعتونه',
    actualHours: 'اصلي ساعتونه',
    budget: 'بودیجه',
    currency: 'پیسه',
    exchangeRate: 'د ډالر / افغانیو د تبادلې نرخ',
    startDate: 'د پیل نېټه',
    endDate: 'د پای نېټه',
    actualEndDate: 'د پای اصلي نېټه',
    member: 'د کارکوونکي غړی',
    role: 'د پروژې رول'
  },
  placeholders: {
    client: 'پېرودونکی وټاکئ',
    contract: 'هیڅ تړلی قرارداد نشته',
    manager: 'مدیر وټاکئ',
    status: 'حالت وټاکئ',
    priority: 'لومړیتوب وټاکئ',
    member: 'کارکوونکی وټاکئ',
    role: 'لکه مخکښ پراختیاکوونکی',
    task: 'دنده وټاکئ'
  },
  detail: {
    overview: 'لنډیز او معلومات',
    team: 'د ټیم غړي',
    contract: 'قرارداد',
    timesheets: 'ساعتونه او تایم‌شېټونه',
    tasks: 'دندې',
    finances: 'مالي چارې',
    scope: 'د پروژې حدود',
    financial: 'مالي جزییات',
    timeline: 'مهالوېش او پرمختګ',
    noMembers: 'د ټیم کوم غړی نه دی ټاکل شوی.',
    noContract: 'له دې پروژې سره کوم قرارداد نه دی تړل شوی.',
    noTimesheets: 'د پروژې لپاره تایم‌شېټ نه دی ثبت شوی.',
    noFinances: 'د پروژې هیڅ مالي ریکارډ نشته.',
    revenue: 'ټول عاید',
    expenses: 'ټول لګښتونه',
    profit: 'خالصه ګټه',
    income: 'عاید',
    cashReceived: 'ترلاسه شوې پیسې',
    cashExpenses: 'تادیه شوي لګښتونه',
    netCashProfit: 'خالصه نغدي ګټه',
    pendingCollection: 'د ترلاسه کېدو په تمه',
    transactionAmount: 'د معاملې بودیجه',
    baseAmount: 'بنسټیزه بودیجه',
    rate: 'تثبیت شوی د تبادلې نرخ',
    assigned: 'ټاکل شوی',
    staff: 'کارکوونکي',
    date: 'نېټه',
    hours: 'ساعتونه',
    note: 'تشریح',
    type: 'ډول',
    amount: 'اندازه',
    task: 'دنده'
  },
  common: {
    notAvailable: '—',
    overdue: 'ځنډېدلی',
    daysRemaining: '{days} ورځې پاتې',
    daysOverdue: '{days} ورځې ځنډېدلی',
    completed: 'بشپړ شوی',
    unassigned: 'نه دی ټاکل شوی',
    noTeam: 'بې ټیمه',
    noActiveOptions: 'فعال انتخابونه نشته',
    loading: 'پورته کېږي...',
    of: 'له',
    rowsPerPage: 'په هر مخ کې ردیفونه:'
  },
  empty: { title: 'پروژه ونه موندل شوه', description: 'یوه پروژه جوړه کړئ یا اوسنۍ لټون او فلټرونه بدل کړئ.' },
  delete: { title: 'پروژه ړنګول', description: 'پروژه {name} ړنګه شي؟ دا کړنه بېرته نه راګرځي.' },
  validation: {
    required: 'دا ډګر اړین دی.',
    titleTooLong: 'سرلیک باید له ۱۹۱ تورو زیات نه وي.',
    numberInvalid: 'یو سم غیرمنفي شمېر ولیکئ.',
    positiveInvalid: 'له صفر لوی ارزښت ولیکئ.',
    dateInvalid: 'یوه سمه نېټه ولیکئ.',
    dateRangeInvalid: 'د پای نېټه باید د پیل له نېټې سره برابره یا وروسته وي.',
    activeContractRequired: 'فعال قرارداد وټاکئ.',
      activeClientRequired: 'فعال پېرودونکی وټاکئ.',
    contractDateRange: 'د پروژې نېټې باید د قرارداد دننه وي.',
    invalidRelation: 'یو یا څو ټاکل شوي ریکارډونه سم نه دي.',
    duplicateMember: 'دا کارکوونکی مخکې پروژې ته ټاکل شوی دی.'
  },
  messages: {
    unauthenticated: 'ننوتل اړین دي.',
    forbidden: 'تاسو د دې کړنې اجازه نه لرئ.',
    loadFailed: 'پروژې پورته نه شوې.',
    optionsLoadFailed: 'د پروژې د فورم ټاکنې پورته نه شوې.',
    detailLoadFailed: 'د پروژې جزییات پورته نه شول.',
    notFound: 'پروژه ونه موندل شوه.',
    created: 'پروژه په بریالیتوب جوړه شوه.',
    updated: 'پروژه په بریالیتوب تازه شوه.',
    statusUpdated: 'د پروژې حالت په بریالیتوب تازه شو.',
    deleted: 'پروژه په بریالیتوب ړنګه شوه.',
    memberAssigned: 'د ټیم غړی په بریالیتوب وټاکل شو.',
    memberRemoved: 'د ټیم غړی په بریالیتوب لرې شو.',
    contractUpdated: 'تړلی قرارداد په بریالیتوب تازه شو.',
    operationFailed: 'کړنه بشپړه نه شوه.',
    duplicate: 'د پروژې متضاد ریکارډ مخکې شته.',
    inUse: 'دا پروژه تړلي عملیاتي یا مالي ریکارډونه لري او نه شي ړنګېدای.'
  }
}


Object.assign(fa.actions, {
  cancelProject: '\u0644\u063a\u0648 \u067e\u0631\u0648\u0698\u0647',
  reopenProject: '\u0628\u0627\u0632\u06af\u0634\u0627\u06cc\u06cc \u067e\u0631\u0648\u0698\u0647'
})
Object.assign(fa.metrics, { budget: '\u0628\u0648\u062f\u062c\u0647 \u067e\u0631\u0648\u0698\u0647\u200c\u0647\u0627\u06cc \u0641\u0639\u0627\u0644', hours: '\u0633\u0627\u0639\u0627\u062a \u067e\u0631\u0648\u0698\u0647\u200c\u0647\u0627\u06cc \u0641\u0639\u0627\u0644' })
Object.assign(fa.common, { noEstimate: '\u0628\u062f\u0648\u0646 \u0628\u0631\u0622\u0648\u0631\u062f' })
Object.assign(fa.validation, {
  planningStatusUnavailable: '\u0648\u0636\u0639\u06cc\u062a \u00ab\u0628\u0631\u0646\u0627\u0645\u0647\u200c\u0631\u06cc\u0632\u06cc\u00bb \u067e\u0631\u0648\u0698\u0647 \u062f\u0631 \u062f\u0633\u062a\u0631\u0633 \u0646\u06cc\u0633\u062a.',
  inProgressStatusUnavailable: '\u0648\u0636\u0639\u06cc\u062a \u00ab\u062f\u0631 \u062d\u0627\u0644 \u0627\u0646\u062c\u0627\u0645\u00bb \u067e\u0631\u0648\u0698\u0647 \u062f\u0631 \u062f\u0633\u062a\u0631\u0633 \u0646\u06cc\u0633\u062a.',
  invalidStatusTransition: '\u0627\u06cc\u0646 \u062a\u063a\u06cc\u06cc\u0631 \u0648\u0636\u0639\u06cc\u062a \u067e\u0631\u0648\u0698\u0647 \u0645\u062c\u0627\u0632 \u0646\u06cc\u0633\u062a.',
  cancellationReasonRequired: '\u062f\u0644\u06cc\u0644 \u0644\u063a\u0648 \u067e\u0631\u0648\u0698\u0647 \u0631\u0627 \u0648\u0627\u0631\u062f \u06a9\u0646\u06cc\u062f.',
  reopenReasonRequired: '\u062f\u0644\u06cc\u0644 \u0628\u0627\u0632\u06af\u0634\u0627\u06cc\u06cc \u067e\u0631\u0648\u0698\u0647 \u0631\u0627 \u0648\u0627\u0631\u062f \u06a9\u0646\u06cc\u062f.',
  reasonTooLong: '\u062f\u0644\u06cc\u0644 \u0646\u0628\u0627\u06cc\u062f \u0628\u06cc\u0634\u062a\u0631 \u0627\u0632 \u06f1\u060c\u06f0\u06f0\u06f0 \u0646\u0648\u06cc\u0633\u0647 \u0628\u0627\u0634\u062f.',
  openTasksMustBeClosed: '\u067e\u06cc\u0634 \u0627\u0632 \u062a\u06a9\u0645\u06cc\u0644 \u067e\u0631\u0648\u0698\u0647\u060c \u062a\u0645\u0627\u0645 \u0648\u0638\u0627\u06cc\u0641 \u0631\u0627 \u062a\u06a9\u0645\u06cc\u0644 \u06cc\u0627 \u0644\u063a\u0648 \u06a9\u0646\u06cc\u062f.'
})
fa.messages.reopened = '\u067e\u0631\u0648\u0698\u0647 \u0628\u0627 \u0645\u0648\u0641\u0642\u06cc\u062a \u0628\u0627\u0632\u06af\u0634\u0627\u06cc\u06cc \u0634\u062f.'
fa.messages.inUse = '\u062a\u0646\u0647\u0627 \u067e\u0631\u0648\u0698\u0647 \u0628\u0631\u0646\u0627\u0645\u0647\u200c\u0631\u06cc\u0632\u06cc\u200c\u0634\u062f\u0647\u0654 \u0628\u062f\u0648\u0646 \u0642\u0631\u0627\u0631\u062f\u0627\u062f \u06cc\u0627 \u0633\u0648\u0627\u0628\u0642 \u0639\u0645\u0644\u06cc\u0627\u062a\u06cc \u0642\u0627\u0628\u0644 \u062d\u0630\u0641 \u0627\u0633\u062a.'
fa.cancellation = {
  title: '\u0644\u063a\u0648 \u067e\u0631\u0648\u0698\u0647', description: '\u0628\u0631\u0627\u06cc \u0644\u063a\u0648 {project}\u060c \u062f\u0644\u06cc\u0644 \u0631\u0627 \u0648\u0627\u0631\u062f \u06a9\u0646\u06cc\u062f.', thisProject: '\u0627\u06cc\u0646 \u067e\u0631\u0648\u0698\u0647', reasonLabel: '\u062f\u0644\u06cc\u0644 \u0644\u063a\u0648', reasonPlaceholder: '\u062f\u0644\u06cc\u0644 \u0644\u063a\u0648 \u067e\u0631\u0648\u0698\u0647 \u0631\u0627 \u0628\u0646\u0648\u06cc\u0633\u06cc\u062f.', reasonHelp: '\u062f\u0644\u06cc\u0644 \u062f\u0631 \u0633\u0648\u0627\u0628\u0642 \u0645\u0645\u06cc\u0632\u06cc \u0630\u062e\u06cc\u0631\u0647 \u0645\u06cc\u200c\u0634\u0648\u062f.', reasonRequired: '\u062f\u0644\u06cc\u0644 \u0644\u063a\u0648 \u0631\u0627 \u0648\u0627\u0631\u062f \u06a9\u0646\u06cc\u062f.', processing: '\u062f\u0631 \u062d\u0627\u0644 \u0644\u063a\u0648...', confirm: '\u0644\u063a\u0648 \u067e\u0631\u0648\u0698\u0647'
}
fa.reopen = {
  title: '\u0628\u0627\u0632\u06af\u0634\u0627\u06cc\u06cc \u067e\u0631\u0648\u0698\u0647', description: '\u0628\u0631\u0627\u06cc \u0628\u0627\u0632\u06af\u0634\u0627\u06cc\u06cc {project}\u060c \u062f\u0644\u06cc\u0644 \u0631\u0627 \u0648\u0627\u0631\u062f \u06a9\u0646\u06cc\u062f.', thisProject: '\u0627\u06cc\u0646 \u067e\u0631\u0648\u0698\u0647', reasonLabel: '\u062f\u0644\u06cc\u0644 \u0628\u0627\u0632\u06af\u0634\u0627\u06cc\u06cc', reasonPlaceholder: '\u062f\u0644\u06cc\u0644 \u0628\u0627\u0632\u06af\u0634\u0627\u06cc\u06cc \u067e\u0631\u0648\u0698\u0647 \u0631\u0627 \u0628\u0646\u0648\u06cc\u0633\u06cc\u062f.', reasonHelp: '\u062f\u0644\u06cc\u0644 \u062f\u0631 \u0633\u0648\u0627\u0628\u0642 \u0645\u0645\u06cc\u0632\u06cc \u0630\u062e\u06cc\u0631\u0647 \u0645\u06cc\u200c\u0634\u0648\u062f.', reasonRequired: '\u062f\u0644\u06cc\u0644 \u0628\u0627\u0632\u06af\u0634\u0627\u06cc\u06cc \u0631\u0627 \u0648\u0627\u0631\u062f \u06a9\u0646\u06cc\u062f.', processing: '\u062f\u0631 \u062d\u0627\u0644 \u0628\u0627\u0632\u06af\u0634\u0627\u06cc\u06cc...', confirm: '\u0628\u0627\u0632\u06af\u0634\u0627\u06cc\u06cc \u067e\u0631\u0648\u0698\u0647'
}

Object.assign(ps.actions, {
  cancelProject: '\u067e\u0631\u0648\u0698\u0647 \u0644\u063a\u0648\u0647 \u06a9\u0693\u0626',
  reopenProject: '\u067e\u0631\u0648\u0698\u0647 \u0628\u06cc\u0627 \u067e\u0631\u0627\u0646\u06cc\u0632\u0626'
})
Object.assign(ps.metrics, { budget: '\u062f \u0641\u0639\u0627\u0644\u0648 \u067e\u0631\u0648\u0698\u0648 \u0628\u0648\u062f\u06cc\u062c\u0647', hours: '\u062f \u0641\u0639\u0627\u0644\u0648 \u067e\u0631\u0648\u0698\u0648 \u0633\u0627\u0639\u062a\u0648\u0646\u0647' })
Object.assign(ps.common, { noEstimate: '\u0627\u067c\u06a9\u0644 \u0646\u0634\u062a\u0647' })
Object.assign(ps.validation, {
  planningStatusUnavailable: '\u062f \u067e\u0631\u0648\u0698\u06d0 \u062f \u067e\u0644\u0627\u0646 \u062d\u0627\u0644\u062a \u0634\u062a\u0648\u0646 \u0646\u0647 \u0644\u0631\u064a.',
  inProgressStatusUnavailable: '\u062f \u067e\u0631\u0648\u0698\u06d0 \u062f \u062f \u062a\u0631\u0633\u0631\u0647 \u06a9\u06d0\u062f\u0648 \u067e\u0647 \u062d\u0627\u0644 \u06a9\u06d0 \u062d\u0627\u0644\u062a \u0634\u062a\u0648\u0646 \u0646\u0647 \u0644\u0631\u064a.',
  invalidStatusTransition: '\u062f \u067e\u0631\u0648\u0698\u06d0 \u062f \u062d\u0627\u0644\u062a \u062f\u0627 \u0628\u062f\u0644\u0648\u0646 \u0627\u062c\u0627\u0632\u0647 \u0646\u0647 \u0644\u0631\u064a.',
  cancellationReasonRequired: '\u062f \u067e\u0631\u0648\u0698\u06d0 \u062f \u0644\u063a\u0648\u0647 \u06a9\u0648\u0644\u0648 \u062f\u0644\u06cc\u0644 \u0648\u0644\u06cc\u06a9\u0626.',
  reopenReasonRequired: '\u062f \u067e\u0631\u0648\u0698\u06d0 \u062f \u0628\u06cc\u0627 \u067e\u0631\u0627\u0646\u06cc\u0633\u062a\u0644\u0648 \u062f\u0644\u06cc\u0644 \u0648\u0644\u06cc\u06a9\u0626.',
  reasonTooLong: '\u062f\u0644\u06cc\u0644 \u0628\u0627\u06cc\u062f \u0644\u0647 \u06f1\u060c\u06f0\u06f0\u06f0 \u062a\u0648\u0631\u0648 \u0685\u062e\u0647 \u0689\u06cc\u0631 \u0646\u0647 \u0648\u064a.',
  openTasksMustBeClosed: '\u062f \u067e\u0631\u0648\u0698\u06d0 \u0644\u0647 \u0628\u0634\u067e\u0693\u0648\u0644\u0648 \u0645\u062e\u06a9\u06d0 \u067c\u0648\u0644\u06d0 \u062f\u0646\u062f\u06d0 \u0628\u0634\u067e\u0693\u06d0 \u06cc\u0627 \u0644\u063a\u0648\u0647 \u06a9\u0693\u0626.'
})
ps.messages.reopened = '\u067e\u0631\u0648\u0698\u0647 \u067e\u0647 \u0628\u0631\u06cc\u0627 \u0628\u06cc\u0627 \u067e\u0631\u0627\u0646\u06cc\u0633\u062a\u0644 \u0634\u0648\u0647.'
ps.messages.inUse = '\u06cc\u0648\u0627\u0632\u06d0 \u0647\u063a\u0647 \u067e\u0644\u0627\u0646 \u0634\u0648\u06cc \u067e\u0631\u0648\u0698\u0647 \u0685\u0646\u06ab\u0647\u062f\u0644\u0627\u06cc \u0634\u064a \u0686\u06d0 \u0642\u0631\u0627\u0631\u062f\u0627\u062f \u0627\u0648 \u0639\u0645\u0644\u06cc\u0627\u062a\u064a \u0633\u0627\u0628\u0642\u0647 \u0648 \u0646\u0647 \u0644\u0631\u064a.'
ps.cancellation = {
  title: '\u067e\u0631\u0648\u0698\u0647 \u0644\u063a\u0648\u0647 \u06a9\u0693\u0626', description: '\u062f {project} \u062f \u0644\u063a\u0648\u0647 \u06a9\u0648\u0644\u0648 \u062f\u0644\u06cc\u0644 \u0648\u0644\u06cc\u06a9\u0626.', thisProject: '\u062f\u06d0 \u067e\u0631\u0648\u0698\u0647', reasonLabel: '\u062f \u0644\u063a\u0648\u0647 \u06a9\u0648\u0644\u0648 \u062f\u0644\u06cc\u0644', reasonPlaceholder: '\u062f \u067e\u0631\u0648\u0698\u06d0 \u062f \u0644\u063a\u0648\u0647 \u06a9\u0648\u0644\u0648 \u062f\u0644\u06cc\u0644 \u0648\u0644\u06cc\u06a9\u0626.', reasonHelp: '\u062f\u0644\u06cc\u0644 \u062f \u0627\u0648\u0689\u06cc\u067c \u067e\u0647 \u0633\u0627\u0628\u0642\u0647 \u06a9\u06d0 \u0633\u0627\u062a\u0644 \u06a9\u06d0\u0696\u064a.', reasonRequired: '\u062f \u0644\u063a\u0648\u0647 \u06a9\u0648\u0644\u0648 \u062f\u0644\u06cc\u0644 \u0648\u0644\u06cc\u06a9\u0626.', processing: '\u062f \u0644\u063a\u0648\u0647 \u06a9\u0648\u0644\u0648 \u067e\u0647 \u062d\u0627\u0644 \u06a9\u06d0...', confirm: '\u067e\u0631\u0648\u0698\u0647 \u0644\u063a\u0648\u0647 \u06a9\u0693\u0626'
}
ps.reopen = {
  title: '\u067e\u0631\u0648\u0698\u0647 \u0628\u06cc\u0627 \u067e\u0631\u0627\u0646\u06cc\u0632\u0626', description: '\u062f {project} \u062f \u0628\u06cc\u0627 \u067e\u0631\u0627\u0646\u06cc\u0633\u062a\u0644\u0648 \u062f\u0644\u06cc\u0644 \u0648\u0644\u06cc\u06a9\u0626.', thisProject: '\u062f\u06d0 \u067e\u0631\u0648\u0698\u0647', reasonLabel: '\u062f \u0628\u06cc\u0627 \u067e\u0631\u0627\u0646\u06cc\u0633\u062a\u0644\u0648 \u062f\u0644\u06cc\u0644', reasonPlaceholder: '\u062f \u067e\u0631\u0648\u0698\u06d0 \u062f \u0628\u06cc\u0627 \u067e\u0631\u0627\u0646\u06cc\u0633\u062a\u0644\u0648 \u062f\u0644\u06cc\u0644 \u0648\u0644\u06cc\u06a9\u0626.', reasonHelp: '\u062f\u0644\u06cc\u0644 \u062f \u0627\u0648\u0689\u06cc\u067c \u067e\u0647 \u0633\u0627\u0628\u0642\u0647 \u06a9\u06d0 \u0633\u0627\u062a\u0644 \u06a9\u06d0\u0696\u064a.', reasonRequired: '\u062f \u0628\u06cc\u0627 \u067e\u0631\u0627\u0646\u06cc\u0633\u062a\u0644\u0648 \u062f\u0644\u06cc\u0644 \u0648\u0644\u06cc\u06a9\u0626.', processing: '\u062f \u0628\u06cc\u0627 \u067e\u0631\u0627\u0646\u06cc\u0633\u062a\u0644\u0648 \u067e\u0647 \u062d\u0627\u0644 \u06a9\u06d0...', confirm: '\u067e\u0631\u0648\u0698\u0647 \u0628\u06cc\u0627 \u067e\u0631\u0627\u0646\u06cc\u0632\u0626'
}

const commissionTranslations = {
  en: {
    title: 'Commissions',
    description: 'Project earnings created from active staff contract rules.',
    empty: 'No commission records for this project.',
    generate: 'Check Eligibility',
    generateCompletion: 'Project Completed',
    generatePayment: 'Payment Collected',
    payment: 'Client Payment',
    staff: 'Staff',
    contract: 'Contract',
    rule: 'Rule',
    source: 'Calculation Base',
    amount: 'Commission',
    earned: 'Earned Date',
    payroll: 'Payroll Month',
    status: 'Status',
    actions: 'Actions',
    approve: 'Approve',
    cancel: 'Cancel',
    cancelDescription: 'Cancel this draft commission and keep the reason in its history.',
    reason: 'Reason',
    fixed: 'Fixed amount',
    percentage: 'Percentage',
    triggers: { PROJECT_APPROVED: 'Project approved', PAYMENT_COLLECTED: 'Payment collected' },
    statuses: {
      DRAFT: 'Draft',
      APPROVED: 'Approved',
      INCLUDED: 'In payroll',
      PAID: 'Paid',
      CANCELLED: 'Cancelled',
      REVERSED: 'Reversed'
    },
    messages: {
      loadFailed: 'Commission records could not be loaded.',
      invalidTrigger: 'Choose a valid commission trigger.',
      projectNotCompleted: 'Complete the project before creating completion commissions.',
      generated: 'Eligible commission drafts were created.',
      nothingGenerated: 'No new eligible commissions were found.',
      notFound: 'Commission was not found.',
      notApprovable: 'Only draft commissions can be approved.',
      payrollLocked: 'The related payroll month is already finalized or paid.',
      approvedAndIncluded: 'Commission approved and added to draft payroll.',
      approved: 'Commission approved for payroll.',
      reasonRequired: 'Enter a reason.',
      includedLocked: 'Included or paid commissions must be reversed through payroll.',
      cancelled: 'Commission cancelled.'
    }
  },
  fa: {
    title: '\u06a9\u0645\u06cc\u0634\u0646\u200c\u0647\u0627',
    description: '\u0639\u0627\u06cc\u062f \u067e\u0631\u0648\u0698\u0647 \u0628\u0631 \u0627\u0633\u0627\u0633 \u0642\u0631\u0627\u0631\u062f\u0627\u062f \u0641\u0639\u0627\u0644 \u06a9\u0627\u0631\u0645\u0646\u062f.',
    empty: '\u0628\u0631\u0627\u06cc \u0627\u06cc\u0646 \u067e\u0631\u0648\u0698\u0647 \u06a9\u0645\u06cc\u0634\u0646\u06cc \u062b\u0628\u062a \u0646\u0634\u062f\u0647 \u0627\u0633\u062a.',
    generate: '\u0628\u0631\u0631\u0633\u06cc \u0634\u0631\u0627\u06cc\u0637',
    generateCompletion: '\u067e\u0631\u0648\u0698\u0647 \u062a\u06a9\u0645\u06cc\u0644 \u0634\u062f',
    generatePayment: '\u067e\u0631\u062f\u0627\u062e\u062a \u062f\u0631\u06cc\u0627\u0641\u062a \u0634\u062f',
    payment: '\u067e\u0631\u062f\u0627\u062e\u062a \u0645\u0634\u062a\u0631\u06cc',
    staff: '\u06a9\u0627\u0631\u0645\u0646\u062f', contract: '\u0642\u0631\u0627\u0631\u062f\u0627\u062f', rule: '\u0642\u0627\u0639\u062f\u0647',
    source: '\u0645\u0628\u0646\u0627\u06cc \u0645\u062d\u0627\u0633\u0628\u0647', amount: '\u06a9\u0645\u06cc\u0634\u0646', earned: '\u062a\u0627\u0631\u06cc\u062e \u0627\u06cc\u062c\u0627\u062f',
    payroll: '\u0645\u0627\u0647 \u0645\u0639\u0627\u0634', status: '\u0648\u0636\u0639\u06cc\u062a', actions: '\u0639\u0645\u0644\u06cc\u0627\u062a',
    approve: '\u062a\u0623\u06cc\u06cc\u062f', cancel: '\u0644\u063a\u0648', cancelDescription: '\u0627\u06cc\u0646 \u06a9\u0645\u06cc\u0634\u0646 \u067e\u06cc\u0634\u200c\u0646\u0648\u06cc\u0633 \u0631\u0627 \u0644\u063a\u0648 \u06a9\u0646\u06cc\u062f \u062a\u0627 \u062f\u0644\u06cc\u0644 \u0622\u0646 \u062f\u0631 \u0633\u0648\u0627\u0628\u0642 \u0628\u0645\u0627\u0646\u062f.', reason: '\u062f\u0644\u06cc\u0644',
    fixed: '\u0645\u0628\u0644\u063a \u062b\u0627\u0628\u062a', percentage: '\u0641\u06cc\u0635\u062f\u06cc',
    triggers: { PROJECT_APPROVED: '\u062a\u0623\u06cc\u06cc\u062f \u067e\u0631\u0648\u0698\u0647', PAYMENT_COLLECTED: '\u062f\u0631\u06cc\u0627\u0641\u062a \u067e\u0631\u062f\u0627\u062e\u062a' },
    statuses: { DRAFT: '\u067e\u06cc\u0634\u200c\u0646\u0648\u06cc\u0633', APPROVED: '\u062a\u0623\u06cc\u06cc\u062f\u0634\u062f\u0647', INCLUDED: '\u062f\u0631 \u0645\u0639\u0627\u0634', PAID: '\u067e\u0631\u062f\u0627\u062e\u062a\u200c\u0634\u062f\u0647', CANCELLED: '\u0644\u063a\u0648\u0634\u062f\u0647', REVERSED: '\u0628\u0631\u06af\u0634\u062a\u200c\u0634\u062f\u0647' },
    messages: {
      loadFailed: '\u06a9\u0645\u06cc\u0634\u0646\u200c\u0647\u0627 \u0628\u0627\u0631\u06af\u0630\u0627\u0631\u06cc \u0646\u0634\u062f.',
      invalidTrigger: '\u0631\u0648\u06cc\u062f\u0627\u062f \u0645\u0639\u062a\u0628\u0631 \u0631\u0627 \u0627\u0646\u062a\u062e\u0627\u0628 \u06a9\u0646\u06cc\u062f.',
      projectNotCompleted: '\u0627\u0628\u062a\u062f\u0627 \u067e\u0631\u0648\u0698\u0647 \u0631\u0627 \u062a\u06a9\u0645\u06cc\u0644 \u06a9\u0646\u06cc\u062f.',
      generated: '\u067e\u06cc\u0634\u200c\u0646\u0648\u06cc\u0633 \u06a9\u0645\u06cc\u0634\u0646 \u0627\u06cc\u062c\u0627\u062f \u0634\u062f.',
      nothingGenerated: '\u06a9\u0645\u06cc\u0634\u0646 \u062c\u062f\u06cc\u062f\u06cc \u06cc\u0627\u0641\u062a \u0646\u0634\u062f.',
      notFound: '\u06a9\u0645\u06cc\u0634\u0646 \u06cc\u0627\u0641\u062a \u0646\u0634\u062f.', notApprovable: '\u0641\u0642\u0637 \u067e\u06cc\u0634\u200c\u0646\u0648\u06cc\u0633 \u0642\u0627\u0628\u0644 \u062a\u0623\u06cc\u06cc\u062f \u0627\u0633\u062a.',
      payrollLocked: '\u0645\u0639\u0627\u0634 \u0627\u06cc\u0646 \u0645\u0627\u0647 \u0642\u0641\u0644 \u0634\u062f\u0647 \u0627\u0633\u062a.',
      approvedAndIncluded: '\u06a9\u0645\u06cc\u0634\u0646 \u062a\u0623\u06cc\u06cc\u062f \u0648 \u0628\u0647 \u0645\u0639\u0627\u0634 \u0627\u0641\u0632\u0648\u062f\u0647 \u0634\u062f.',
      approved: '\u06a9\u0645\u06cc\u0634\u0646 \u0628\u0631\u0627\u06cc \u0645\u0639\u0627\u0634 \u062a\u0623\u06cc\u06cc\u062f \u0634\u062f.',
      reasonRequired: '\u062f\u0644\u06cc\u0644 \u0631\u0627 \u0648\u0627\u0631\u062f \u06a9\u0646\u06cc\u062f.',
      includedLocked: '\u06a9\u0645\u06cc\u0634\u0646 \u0645\u0639\u0627\u0634\u200c\u0634\u062f\u0647 \u0627\u0632 \u0637\u0631\u06cc\u0642 \u0645\u0639\u0627\u0634 \u0628\u0631\u06af\u0634\u062a \u062f\u0627\u062f\u0647 \u0634\u0648\u062f.',
      cancelled: '\u06a9\u0645\u06cc\u0634\u0646 \u0644\u063a\u0648 \u0634\u062f.'
    }
  },
  ps: {
    title: '\u06a9\u0645\u06cc\u0634\u0646\u0648\u0646\u0647', description: '\u062f \u0641\u0639\u0627\u0644 \u06a9\u0627\u0631\u06a9\u0648\u0648\u0646\u06a9\u064a \u0644\u0647 \u0642\u0631\u0627\u0631\u062f\u0627\u062f \u0685\u062e\u0647 \u062f \u067e\u0631\u0648\u0698\u06d0 \u0639\u0627\u06cc\u062f.',
    empty: '\u062f\u06d0 \u067e\u0631\u0648\u0698\u06d0 \u06a9\u0645\u06cc\u0634\u0646 \u0646\u0647 \u0644\u0631\u064a.', generate: '\u0634\u0631\u0627\u06cc\u0637 \u0648\u06ab\u0648\u0631\u0626',
    generateCompletion: '\u067e\u0631\u0648\u0698\u0647 \u0628\u0634\u067e\u0693\u0647 \u0634\u0648\u0647', generatePayment: '\u067e\u06cc\u0633\u06d0 \u062a\u0631\u0644\u0627\u0633\u0647 \u0634\u0648\u06d0', payment: '\u062f \u067e\u06d0\u0631\u0648\u062f\u0648\u0646\u06a9\u064a \u067e\u06cc\u0633\u06d0',
    staff: '\u06a9\u0627\u0631\u06a9\u0648\u0648\u0646\u06a9\u06cc', contract: '\u0642\u0631\u0627\u0631\u062f\u0627\u062f', rule: '\u0642\u0627\u0639\u062f\u0647', source: '\u062f \u0645\u062d\u0627\u0633\u0628\u06d0 \u0628\u0646\u0633\u067c',
    amount: '\u06a9\u0645\u06cc\u0634\u0646', earned: '\u062f \u062a\u0631\u0644\u0627\u0633\u0647 \u0646\u06d0\u067c\u0647', payroll: '\u062f \u0645\u0639\u0627\u0634 \u0645\u06cc\u0627\u0634\u062a', status: '\u062d\u0627\u0644\u062a', actions: '\u06a9\u0693\u0646\u06d0',
    approve: '\u062a\u0627\u06cc\u06cc\u062f', cancel: '\u0644\u063a\u0648\u0647', cancelDescription: '\u062f \u06a9\u0645\u06cc\u0634\u0646 \u062f\u0627 \u0645\u0633\u0648\u062f\u0647 \u0644\u063a\u0648\u0647 \u06a9\u0693\u0626 \u0627\u0648 \u062f\u0644\u06cc\u0644 \u06cc\u06d0 \u067e\u0647 \u0633\u0627\u0628\u0642\u0647 \u06a9\u06d0 \u0648\u0633\u0627\u062a\u0626.', reason: '\u062f\u0644\u06cc\u0644', fixed: '\u067c\u0627\u06a9\u0644\u06cc \u0645\u0628\u0644\u063a', percentage: '\u0633\u0644\u0646\u0647',
    triggers: { PROJECT_APPROVED: '\u067e\u0631\u0648\u0698\u0647 \u062a\u0627\u06cc\u06cc\u062f \u0634\u0648\u0647', PAYMENT_COLLECTED: '\u067e\u06cc\u0633\u06d0 \u062a\u0631\u0644\u0627\u0633\u0647 \u0634\u0648\u06d0' },
    statuses: { DRAFT: '\u0645\u0633\u0648\u062f\u0647', APPROVED: '\u062a\u0627\u06cc\u06cc\u062f \u0634\u0648\u06cc', INCLUDED: '\u067e\u0647 \u0645\u0639\u0627\u0634 \u06a9\u06d0', PAID: '\u0648\u0631\u06a9\u0693\u0644 \u0634\u0648\u06cc', CANCELLED: '\u0644\u063a\u0648\u0647 \u0634\u0648\u06cc', REVERSED: '\u0628\u06d0\u0631\u062a\u0647 \u06ab\u0631\u0681\u06d0\u062f\u0644\u06cc' },
    messages: {
      loadFailed: '\u06a9\u0645\u06cc\u0634\u0646\u0648\u0646\u0647 \u067e\u0648\u0631\u062a\u0647 \u0646\u0647 \u0634\u0648\u0644.', invalidTrigger: '\u0633\u0645 \u067e\u06d0\u069a\u0647 \u0648\u067c\u0627\u06a9\u0626.',
      projectNotCompleted: '\u0644\u0648\u0645\u0693\u06cc \u067e\u0631\u0648\u0698\u0647 \u0628\u0634\u067e\u0693\u0647 \u06a9\u0693\u0626.', generated: '\u062f \u06a9\u0645\u06cc\u0634\u0646 \u0645\u0633\u0648\u062f\u06d0 \u062c\u0648\u0693\u06d0 \u0634\u0648\u06d0.',
      nothingGenerated: '\u0646\u0648\u06cc \u0648\u0693 \u06a9\u0645\u06cc\u0634\u0646 \u0648\u0646\u0647 \u0645\u0648\u0646\u062f\u0644 \u0634\u0648.', notFound: '\u06a9\u0645\u06cc\u0634\u0646 \u0648\u0646\u0647 \u0645\u0648\u0646\u062f\u0644 \u0634\u0648.',
      notApprovable: '\u06cc\u0648\u0627\u0632\u06d0 \u0645\u0633\u0648\u062f\u0647 \u062a\u0627\u06cc\u06cc\u062f\u06d0\u062f\u0644\u06cc \u0634\u064a.', payrollLocked: '\u062f\u06d0 \u0645\u06cc\u0627\u0634\u062a\u06d0 \u0645\u0639\u0627\u0634 \u0642\u0641\u0644 \u062f\u06cc.',
      approvedAndIncluded: '\u06a9\u0645\u06cc\u0634\u0646 \u062a\u0627\u06cc\u06cc\u062f \u0627\u0648 \u0645\u0639\u0627\u0634 \u062a\u0647 \u0648\u0631\u0632\u06cc\u0627\u062a \u0634\u0648.', approved: '\u06a9\u0645\u06cc\u0634\u0646 \u062a\u0627\u06cc\u06cc\u062f \u0634\u0648.',
      reasonRequired: '\u062f\u0644\u06cc\u0644 \u0648\u0644\u06cc\u06a9\u0626.', includedLocked: '\u062f \u0645\u0639\u0627\u0634 \u06a9\u0645\u06cc\u0634\u0646 \u062f \u0645\u0639\u0627\u0634 \u0644\u0647 \u0644\u0627\u0631\u06d0 \u0628\u06d0\u0631\u062a\u0647 \u06a9\u0693\u0626.', cancelled: '\u06a9\u0645\u06cc\u0634\u0646 \u0644\u063a\u0648\u0647 \u0634\u0648.'
    }
  }
}

translations.en.commissions = commissionTranslations.en
fa.commissions = commissionTranslations.fa
ps.commissions = commissionTranslations.ps

translations.fa = fa
translations.ps = ps

const mergeDictionary = (base, localized) =>
  Object.fromEntries(
    Object.entries(base).map(([key, value]) => [
      key,
      value && typeof value === 'object' && !Array.isArray(value)
        ? mergeDictionary(value, localized?.[key] || {})
        : localized?.[key] ?? value
    ])
  )

export const getProjectsDictionary = locale =>
  locale === 'en' ? translations.en : mergeDictionary(translations.en, translations[locale] || {})
