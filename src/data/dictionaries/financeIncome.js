const translations = {
  en: {
    metrics: {
      totalIncome: 'Net Income Recorded',
      totalCollected: 'Net Collected Income',
      pendingReceivables: 'Pending Receivables',
      overdueReceivables: 'Overdue Receivables',
      refundTotal: 'Total Refunded',
      refundCount: 'Refund Records',
      refundMonth: 'Refunded This Month',
      refundAverage: 'Average Refund'
    },
    filters: {
      search: 'Search income',
      searchPlaceholder: 'Name, payment details, client, or project...',
      client: 'Client',
      project: 'Project',
      type: 'Income Type',
      status: 'Status',
      allClients: 'All clients',
      allProjects: 'All projects',
      allTypes: 'All income types',
      allStatuses: 'All statuses',
      startDate: 'Start Date',
      endDate: 'End Date',
      clear: 'Clear filters'
    },
    table: {
      income: 'Income Name & Source',
      incomeTitleAndClient: 'Income Title & Client',
      type: 'Type',
      amounts: 'Amounts & Currency',
      receiver: 'Receiver',
      reminder: 'Reminder Date',
      status: 'Status',
      actions: 'Actions',
      paid: 'Paid',
      due: 'Due',
      date: 'Date'
    },
    actions: {
      add: 'Add Income',
      view: 'View Details',
      edit: 'Edit Income',
      printReceipt: 'Print Receipt',
      markPaid: 'Mark Fully Paid',
      reverse: 'Refund / Reverse',
      delete: 'Delete Record',
      cancel: 'Cancel',
      create: 'Create Income',
      save: 'Save Changes',
      saving: 'Saving...',
      close: 'Close'
    },
    form: {
      addTitle: 'Add Income',
      editTitle: 'Edit Income',
      description: 'Record the source, linked records, and locked transaction values.',
      paymentPreview: 'Payment Summary',
      basePreview: 'Base amount — {currency}',
      usdPreview: 'USD equivalent',
      derivedStatus: 'Calculated status'
    },
    tabs: { general: 'Income information', source: 'Source and allocation' },
    listTabs: { incomes: 'Income', refunds: 'Refunds' },
    fields: {
      name: 'Income Name',
      client: 'Client',
      project: 'Project',
      contract: 'Contract',
      invoice: 'Invoice',
      incomeType: 'Income Type',
      totalAmount: 'Total Amount',
      paidAmount: 'Paid Amount',
      remainingAmount: 'Remaining Amount',
      currency: 'Currency',
      exchangeRate: 'USD / AFN Exchange Rate',
      receivedBy: 'Received By',
      paymentMethod: 'Payment Method',
      paymentDate: 'Payment Date',
      notes: 'Notes',
      paymentDetails: 'Payment Details',
      reminderDate: 'Reminder Date',
      reversalReason: 'Reason for refund',
      refundDate: 'Refund Date',
      systemReference: 'System Reference',
      baseAmount: 'Base Amount',
      totalUsd: 'USD Equivalent',
      status: 'Status'
    },
    placeholders: {
      client: 'No linked client',
      project: 'No linked project',
      contract: 'No linked contract',
      invoice: 'No linked invoice',
      incomeType: 'Select income type',
      receivedBy: 'Select receiving staff',
      paymentMethod: 'Select payment method',
      notes: 'Optional receipt note',
      paymentDetails: 'Payment method, reference, or internal note'
    },
    detail: {
      title: 'Income Details',
      financial: 'Financial Breakdown',
      linkedRecords: 'Linked Records',
      processing: 'Payment & Processing',
      client: 'Client',
      project: 'Project',
      contract: 'Contract',
      invoice: 'Invoice',
      receiver: 'Processing Officer',
      receiptVoucher: 'Receipt Voucher',
      refundReceipt: 'Refund Receipt',
      originalReceipt: 'Original Receipt',
      paymentDetails: 'Payment Details',
      exchangeRate: 'Locked Exchange Rate',
      createdAt: 'Created',
      updatedAt: 'Last Updated'
    },
    status: { PAID: 'Paid', PARTIAL: 'Partial', PENDING: 'Pending', REVERSED: 'Reversed' },
    common: {
      notAvailable: '—',
      unassigned: 'Unassigned',
      overdue: 'Overdue',
      loading: 'Loading...',
      rowsPerPage: 'Rows per page:',
      of: 'of'
    },
    empty: {
      title: 'No income records found',
      description: 'Add an income record or adjust the current search and filters.'
    },
    delete: {
      title: 'Delete income record',
      description: 'Delete {name}? This financial record cannot be recovered.'
    },
    reversal: {
      description: 'Create a refund while keeping the original receipt in the history.',
      reasonHint: 'A short reason is required.',
      receipt: 'Original receipt'
    },
    validation: {
      required: 'This field is required.',
      nameTooLong: 'Name must not exceed 191 characters.',
      numberInvalid: 'Enter a valid non-negative number.',
      positiveInvalid: 'Enter a value greater than zero.',
      dateInvalid: 'Enter a valid reminder date.',
      dateRangeInvalid: 'Enter a valid date range.',
      detailsTooLong: 'Payment details must not exceed 2,000 characters.',
      invalidRelation: 'One or more selected linked records are invalid or inconsistent.',
      invoiceRequired: 'Select an invoice for this income category.',
      invoiceRelationsRequired: 'The selected invoice must be linked to a client, contract, and project.',
      paidExceedsTotal: 'Paid amount cannot exceed total amount.',
      paidExceedsInvoiceBalance: 'Paid amount cannot exceed the remaining invoice balance.'
    },
    messages: {
      unauthenticated: 'Authentication is required.',
      forbidden: 'You do not have permission for this action.',
      loadFailed: 'Income records could not be loaded.',
      optionsLoadFailed: 'Income form options could not be loaded.',
      detailLoadFailed: 'Income details could not be loaded.',
      notFound: 'Income record was not found.',
      created: 'Income record created successfully.',
      updated: 'Income record updated successfully.',
      deleted: 'Income record deleted successfully.',
      markedPaid: 'Income marked as fully paid.',
      formInvalid: 'Please fix the highlighted fields.',
      reversed: 'Income receipt was reversed.',
      alreadyReversed: 'This receipt cannot be reversed again.',
      postedLocked: 'Posted income cannot be changed or deleted. Use Refund / Reverse instead.',
      operationFailed: 'The income operation could not be completed.',
      invoiceInUse: 'The selected invoice is already linked to another income record.'
    },
    print: {
      title: 'OFFICIAL PAYMENT RECEIPT',
      receiptNumber: 'Receipt Number',
      invoiceReference: 'Invoice Reference',
      systemReference: 'System Reference',
      companyInformation: 'Company Information',
      payerSignature: 'Payer Signature / Stamp',
      receivedByCashier: 'Received By / Cashier',
      cashierSignature: 'Received By Signature & Cashier Stamp',
      payerDetails: 'Payer & Collection Details',
      receivedFrom: 'Received From',
      incomeCategory: 'Category / Income Type',
      associatedProject: 'Associated Project',
      contractRef: 'Contract Ref',
      collectedBy: 'Collected / Received By',
      paymentBreakdown: 'Payment Breakdown',
      descriptionReason: 'Description / Reason',
      totalReceived: 'Total Received Amount',
      baseEquivalent: 'Base Equivalent',
      remainingBalance: 'Remaining Balance',
      nextPaymentDue: 'Next Payment Due',
      transactionDetails: 'Transaction Details',
      paymentMethod: 'Payment Method',
      paymentDate: 'Payment Date',
      receiptMessage: 'Keep this receipt as proof of payment.',
      page: 'Page',
      of: 'of',
      preparingPdf: 'Preparing PDF…',
      downloadPdf: 'Download PDF'
    }
  }
}

const mergeDictionary = (base, localized) => {
  if (!localized) return base

  return Object.fromEntries(
    Object.keys({ ...base, ...localized }).map(key => {
      const baseValue = base[key]
      const localizedValue = localized[key]

      if (baseValue && localizedValue && typeof baseValue === 'object' && typeof localizedValue === 'object') {
        return [key, mergeDictionary(baseValue, localizedValue)]
      }

      return [key, localizedValue ?? baseValue]
    })
  )
}

translations.fa = {
  ...translations.en,
  empty: {
    title: 'هیچ رکورد عاید یافت نشد',
    description: 'یک رکورد عاید اضافه کنید یا جستجو و فلترهای فعلی را تغییر دهید.'
  },
  metrics: {
    totalIncome: 'مجموع عاید',
    totalCollected: 'مجموع دریافت‌شده',
    pendingReceivables: 'مطالبات در انتظار',
    overdueReceivables: 'مطالبات تأخیری'
  },
  filters: {
    ...translations.en.filters,
    search: 'جستجوی عاید',
    searchPlaceholder: 'نام، پرداخت، مشتری یا پروژه...',
    client: 'مشتری',
    project: 'پروژه',
    type: 'نوع عاید',
    status: 'وضعیت',
    allClients: 'همه مشتریان',
    allProjects: 'همه پروژه‌ها',
    allTypes: 'همه انواع عاید',
    allStatuses: 'همه وضعیت‌ها',
    clear: 'پاک‌کردن فلترها'
  },
  table: {
    income: 'نام و منبع عاید',
    type: 'نوع',
    amounts: 'مبالغ و ارز',
    receiver: 'دریافت‌کننده',
    reminder: 'تاریخ یادآوری',
    status: 'وضعیت',
    actions: 'عملیات',
    paid: 'پرداخت‌شده',
    due: 'سررسید'
  },
  tabs: { general: 'معلومات عاید', source: 'منبع و تخصیص' },
  actions: {
    add: 'افزودن عاید',
    view: 'مشاهده جزئیات',
    edit: 'ویرایش عاید',
    printReceipt: 'چاپ رسید',
    markPaid: 'ثبت پرداخت کامل',
    delete: 'حذف ثبت',
    cancel: 'لغو',
    create: 'ایجاد عاید',
    save: 'ذخیره تغییرات',
    saving: 'در حال ذخیره...',
    close: 'بستن'
  },
  form: {
    addTitle: 'افزودن عاید',
    editTitle: 'ویرایش عاید',
    description: 'منبع، موارد مرتبط و مقادیر تثبیت‌شده تراکنش را ثبت کنید.',
    paymentPreview: 'خلاصه پرداخت',
    basePreview: 'مبلغ پایه — {currency}',
    usdPreview: 'معادل دالر',
    derivedStatus: 'وضعیت محاسبه‌شده'
  },
  fields: {
    name: 'نام عاید',
    client: 'مشتری',
    project: 'پروژه',
    contract: 'قرارداد',
    invoice: 'صورتحساب',
    incomeType: 'نوع عاید',
    totalAmount: 'مبلغ مجموعی',
    paidAmount: 'مبلغ پرداخت‌شده',
    remainingAmount: 'مانده',
    currency: 'ارز',
    exchangeRate: 'نرخ تبادله دالر / افغانی',
    receivedBy: 'دریافت‌شده توسط',
    paymentMethod: 'روش پرداخت',
    paymentDate: 'تاریخ پرداخت',
    notes: 'یادداشت',
    paymentDetails: 'جزئیات پرداخت',
    reminderDate: 'تاریخ یادآوری',
    baseAmount: 'مبلغ پایه',
    totalUsd: 'معادل دالر',
    status: 'وضعیت'
  },
  placeholders: {
    client: 'مشتری مرتبط نیست',
    project: 'پروژه مرتبط نیست',
    contract: 'قرارداد مرتبط نیست',
    invoice: 'صورتحساب مرتبط نیست',
    incomeType: 'نوع عاید را انتخاب کنید',
    receivedBy: 'کارمند دریافت‌کننده را انتخاب کنید',
    paymentMethod: 'روش پرداخت را انتخاب کنید',
    notes: 'یادداشت اختیاری رسید',
    paymentDetails: 'روش پرداخت، مرجع یا یادداشت داخلی'
  },
  status: { PAID: 'پرداخت‌شده', PARTIAL: 'قسمی', PENDING: 'در انتظار' },
  print: {
    ...translations.en.print,
    title: 'رسید رسمی پرداخت',
    invoiceReference: 'مرجع فاکتور',
    paymentReference: 'مرجع پرداخت',
    payerSignature: 'امضا / مهر پرداخت‌کننده',
    receivedByCashier: 'دریافت‌کننده / صندوقدار',
    cashierSignature: 'امضای دریافت‌کننده و مهر صندوقدار',
    payerDetails: 'جزئیات پرداخت‌کننده و وصول',
    receivedFrom: 'دریافت از',
    incomeCategory: 'دسته / نوع درآمد',
    associatedProject: 'پروژه مرتبط',
    contractRef: 'مرجع قرارداد',
    collectedBy: 'وصول / دریافت توسط',
    paymentBreakdown: 'جزئیات پرداخت',
    descriptionReason: 'شرح / دلیل',
    totalReceived: 'مجموع مبلغ دریافت‌شده',
    receiptNumber: 'شماره رسید',
    companyInformation: 'اطلاعات شرکت',
    remainingBalance: 'باقی‌مانده',
    transactionDetails: 'جزئیات تراکنش',
    paymentMethod: 'روش پرداخت',
    paymentDate: 'تاریخ پرداخت',
    receiptMessage: 'این رسید را به‌عنوان مدرک پرداخت نگهداری کنید.',
    page: 'صفحه',
    of: 'از',
    preparingPdf: 'در حال آماده‌سازی PDF…',
    downloadPdf: 'دانلود PDF',
    baseEquivalent: 'معادل پایه',
    nextPaymentDue: 'سررسید پرداخت بعدی'
  }
}
translations.ps = {
  ...translations.en,
  empty: {
    title: 'د عاید هېڅ ریکارډ ونه موندل شو',
    description: 'د عاید یو ریکارډ اضافه کړئ یا اوسنۍ لټون او فلټرونه بدل کړئ.'
  },
  metrics: {
    totalIncome: 'ټول عاید',
    totalCollected: 'ټول ترلاسه شوی',
    pendingReceivables: 'د ترلاسه کولو په تمه',
    overdueReceivables: 'ناوخته ترلاسه کېدونکې پیسې'
  },
  filters: {
    ...translations.en.filters,
    search: 'عاید لټول',
    searchPlaceholder: 'نوم، ورکړه، پېرودونکی یا پروژه...',
    client: 'پېرودونکی',
    project: 'پروژه',
    type: 'د عاید ډول',
    status: 'حالت',
    allClients: 'ټول پېرودونکي',
    allProjects: 'ټولې پروژې',
    allTypes: 'د عاید ټول ډولونه',
    allStatuses: 'ټول حالتونه',
    clear: 'فلټرونه پاکول'
  },
  table: {
    income: 'د عاید نوم او سرچینه',
    type: 'ډول',
    amounts: 'اندازې او اسعار',
    receiver: 'ترلاسه کوونکی',
    reminder: 'د یادونې نېټه',
    status: 'حالت',
    actions: 'کړنې',
    paid: 'ورکړل شوی',
    due: 'سررسېدنه'
  },
  tabs: { general: 'د عاید معلومات', source: 'سرچینه او تخصیص' },
  actions: {
    add: 'عاید زیاتول',
    view: 'تفصیل کتل',
    edit: 'عاید سمول',
    printReceipt: 'رسید چاپول',
    markPaid: 'بشپړه ورکړه ثبتول',
    delete: 'ثبت ړنګول',
    cancel: 'لغوه',
    create: 'عاید جوړول',
    save: 'بدلونونه ساتل',
    saving: 'ساتل کېږي...',
    close: 'تړل'
  },
  form: {
    addTitle: 'عاید زیاتول',
    editTitle: 'عاید سمول',
    description: 'سرچینه، تړلي ریکارډونه او د تراکنش تړل شوي ارزښتونه ثبت کړئ.',
    paymentPreview: 'د ورکړې لنډیز',
    basePreview: 'بنسټیزه اندازه — {currency}',
    usdPreview: 'د ډالر معادل',
    derivedStatus: 'محاسبه شوی حالت'
  },
  fields: {
    name: 'د عاید نوم',
    client: 'پېرودونکی',
    project: 'پروژه',
    contract: 'قرارداد',
    invoice: 'بل',
    incomeType: 'د عاید ډول',
    totalAmount: 'ټوله اندازه',
    paidAmount: 'ورکړل شوې اندازه',
    remainingAmount: 'پاتې اندازه',
    currency: 'اسعار',
    exchangeRate: 'د ډالر / افغانۍ د تبادلې نرخ',
    receivedBy: 'ترلاسه کوونکی',
    paymentMethod: 'د ورکړې طریقه',
    paymentDate: 'د ورکړې نېټه',
    notes: 'یادښت',
    paymentDetails: 'د ورکړې جزئیات',
    reminderDate: 'د یادونې نېټه',
    baseAmount: 'بنسټیزه اندازه',
    totalUsd: 'د ډالر معادل',
    status: 'حالت'
  },
  placeholders: {
    client: 'تړلی پېرودونکی نشته',
    project: 'تړلې پروژه نشته',
    contract: 'تړلی قرارداد نشته',
    invoice: 'تړلی بل نشته',
    incomeType: 'د عاید ډول وټاکئ',
    receivedBy: 'ترلاسه کوونکی کارکوونکی وټاکئ',
    paymentMethod: 'د ورکړې طریقه وټاکئ',
    notes: 'د رسید اختیاري یادښت',
    paymentDetails: 'د ورکړې طریقه، مرجع یا داخلي یادښت'
  },
  status: { PAID: 'ورکړل شوی', PARTIAL: 'یوه برخه', PENDING: 'په تمه' },
  print: {
    ...translations.en.print,
    title: 'د ورکړې رسمي رسید',
    invoiceReference: 'د بل مرجع',
    paymentReference: 'د ورکړې مرجع',
    payerSignature: 'د ورکوونکي لاسلیک / مهر',
    receivedByCashier: 'ترلاسه کوونکی / خزانه دار',
    cashierSignature: 'د ترلاسه کوونکي لاسلیک او د خزانه دار مهر',
    payerDetails: 'د ورکوونکي او راټولولو جزئیات',
    receivedFrom: 'ترلاسه شوی له',
    incomeCategory: 'کټګوري / د عاید ډول',
    associatedProject: 'اړونده پروژه',
    contractRef: 'د قرارداد مرجع',
    collectedBy: 'راټول / ترلاسه کوونکی',
    paymentBreakdown: 'د ورکړې تفصیل',
    descriptionReason: 'تشریح / دلیل',
    totalReceived: 'ټول ترلاسه شوی مبلغ',
    receiptNumber: 'د رسید شمېره',
    companyInformation: 'د شرکت معلومات',
    remainingBalance: 'پاتې بیلانس',
    transactionDetails: 'د تراکنش جزئیات',
    paymentMethod: 'د ورکړې طریقه',
    paymentDate: 'د ورکړې نېټه',
    receiptMessage: 'دا رسید د ورکړې د ثبوت په توګه وساتئ.',
    page: 'پاڼه',
    of: 'له',
    preparingPdf: 'PDF چمتو کېږي…',
    downloadPdf: 'PDF ډاونلوډ کړئ',
    baseEquivalent: 'بنسټیز معادل',
    nextPaymentDue: 'د راتلونکې ورکړې نېټه'
  }
}

Object.assign(translations.fa, {
  table: { ...translations.fa.table, incomeTitleAndClient: '\u0639\u0646\u0648\u0627\u0646 \u0639\u0627\u06cc\u062f \u0648 \u0645\u0634\u062a\u0631\u06cc' },
  metrics: {
    ...translations.fa.metrics,
    refundTotal: 'مجموع بازپرداخت',
    refundCount: 'تعداد بازپرداخت‌ها',
    refundMonth: 'بازپرداخت این ماه',
    refundAverage: 'میانگین بازپرداخت'
  },
  listTabs: { incomes: 'عاید', refunds: 'بازپرداخت‌ها' },
  actions: { ...translations.fa.actions, reverse: 'برگشت / بازپرداخت' },
  tabs: { ...translations.fa.tabs, general: 'معلومات عاید', source: 'منبع و تخصیص' },
  detail: {
    title: 'جزئیات عاید',
    financial: 'خلاصه مالی',
    linkedRecords: 'موارد مرتبط',
    processing: 'پرداخت و ثبت',
    client: 'مشتری',
    project: 'پروژه',
    contract: 'قرارداد',
    invoice: 'صورت‌حساب',
    receiver: 'مسئول دریافت',
    receiptVoucher: 'شماره رسید',
    paymentDetails: 'جزئیات پرداخت',
    exchangeRate: 'نرخ تبادله ثبت‌شده',
    createdAt: 'تاریخ ایجاد',
    updatedAt: 'آخرین تغییر'
  },
  fields: { ...translations.fa.fields, reversalReason: 'دلیل بازپرداخت' },
  status: { ...translations.fa.status, REVERSED: 'برگشت شده' },
  reversal: {
    description: 'بازپرداخت ایجاد می‌شود و رسید اصلی در سابقه باقی می‌ماند.',
    reasonHint: 'نوشتن یک دلیل کوتاه ضروری است.',
    receipt: 'رسید اصلی'
  },
  validation: {
    ...translations.fa.validation,
    paidExceedsTotal: 'مبلغ پرداخت‌شده نمی‌تواند بیشتر از مبلغ مجموعی باشد.',
    paidExceedsInvoiceBalance: 'مبلغ پرداخت‌شده نمی‌تواند بیشتر از باقی‌مانده صورت‌حساب باشد.'
  },
  messages: {
    ...translations.fa.messages,
    formInvalid: 'لطفاً خانه‌های مشخص‌شده را اصلاح کنید.',
    reversed: 'رسید عاید برگشت شد.',
    alreadyReversed: 'این رسید دوباره برگشت داده نمی‌شود.',
    postedLocked: 'عاید ثبت‌شده قابل تغییر یا حذف نیست. از برگشت / بازپرداخت استفاده کنید.'
  }
})

Object.assign(translations.ps, {
  table: { ...translations.ps.table, incomeTitleAndClient: '\u062f \u0639\u0627\u06cc\u062f \u0633\u0631\u0644\u06cc\u06a9 \u0627\u0648 \u067e\u06d0\u0631\u0648\u062f\u0648\u0646\u06a9\u06cc' },
  metrics: {
    ...translations.ps.metrics,
    refundTotal: 'ټوله بېرته ورکړه',
    refundCount: 'د بېرته ورکړو شمېر',
    refundMonth: 'د دې میاشتې بېرته ورکړه',
    refundAverage: 'منځنۍ بېرته ورکړه'
  },
  listTabs: { incomes: 'عاید', refunds: 'بېرته ورکړې' },
  actions: { ...translations.ps.actions, reverse: 'بېرته ګرځول / بیرته ورکول' },
  tabs: { ...translations.ps.tabs, general: 'د عاید معلومات', source: 'سرچینه او تخصیص' },
  detail: {
    title: 'د عاید جزیات',
    financial: 'مالي لنډیز',
    linkedRecords: 'تړلي ریکارډونه',
    processing: 'تادیه او ثبت',
    client: 'پېرودونکی',
    project: 'پروژه',
    contract: 'قرارداد',
    invoice: 'بل',
    receiver: 'د ترلاسه کولو مسئول',
    receiptVoucher: 'د رسید شمېره',
    paymentDetails: 'د تادیې جزیات',
    exchangeRate: 'ثبت شوی د تبادلې نرخ',
    createdAt: 'د جوړېدو نېټه',
    updatedAt: 'وروستی بدلون'
  },
  fields: { ...translations.ps.fields, reversalReason: 'د بیرته ورکولو دلیل' },
  status: { ...translations.ps.status, REVERSED: 'بېرته ګرځول شوی' },
  reversal: {
    description: 'د بیرته ورکولو ثبت جوړېږي او اصلي رسید په سابقه کې پاتې کېږي.',
    reasonHint: 'یو لنډ دلیل اړین دی.',
    receipt: 'اصلي رسید'
  },
  validation: {
    ...translations.ps.validation,
    paidExceedsTotal: 'ورکړل شوې اندازه له ټولې اندازې زیاته نه شي کېدای.',
    paidExceedsInvoiceBalance: 'ورکړل شوې اندازه له پاتې بلانس زیاته نه شي کېدای.'
  },
  messages: {
    ...translations.ps.messages,
    formInvalid: 'مهرباني وکړئ نښه شوې برخې سمې کړئ.',
    reversed: 'د عاید رسید بېرته وګرځول شو.',
    alreadyReversed: 'دا رسید بیا نه شي بېرته ګرځېدلی.',
    postedLocked: 'ثبت شوی عاید بدلېدلی یا حذف کېدلی نه شي. د بېرته ګرځولو / بیرته ورکولو کار وکاروئ.'
  }
})

Object.assign(translations.fa, {
  metrics: { ...translations.fa.metrics, totalIncome: 'عاید ثبت‌شده خالص', totalCollected: 'عاید وصول‌شده خالص' },
  filters: { ...translations.fa.filters, startDate: 'تاریخ شروع', endDate: 'تاریخ پایان' },
  validation: { ...translations.fa.validation, dateRangeInvalid: 'یک بازه تاریخ معتبر وارد کنید.' },
  fields: { ...translations.fa.fields, systemReference: 'مرجع سیستمی' },
  print: { ...translations.fa.print, systemReference: 'مرجع سیستمی' }
})

Object.assign(translations.ps, {
  metrics: { ...translations.ps.metrics, totalIncome: 'خالص ثبت شوی عاید', totalCollected: 'خالص ترلاسه شوی عاید' },
  filters: { ...translations.ps.filters, startDate: 'د پیل نېټه', endDate: 'د پای نېټه' },
  validation: { ...translations.ps.validation, dateRangeInvalid: 'یو معتبر د نېټې لړون وارد کړئ.' },
  fields: { ...translations.ps.fields, systemReference: 'د سیسټم مرجع' },
  print: { ...translations.ps.print, systemReference: 'د سیسټم مرجع' }
})

export const getFinanceIncomeDictionary = locale => mergeDictionary(translations.en, translations[locale] || {})
