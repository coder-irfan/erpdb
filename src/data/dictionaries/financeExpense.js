const translations = {
  en: {
    metrics: {
      pending: 'Pending Approval',
      approved: 'Approved — Awaiting Payment',
      paid: 'Paid Expenses',
      reversed: 'Refunded / Reversed',
      refundTotal: 'Total Refunded',
      refundCount: 'Refund Records',
      refundMonth: 'Refunded This Month',
      refundAverage: 'Average Refund'
    },
    filters: {
      search: 'Search expenses',
      searchPlaceholder: 'Details, project, or staff name...',
      type: 'Expense Type',
      project: 'Project',
      staff: 'Spent By',
      status: 'Status',
      allStatuses: 'All statuses',
      startDate: 'Start Date',
      endDate: 'End Date',
      allTypes: 'All expense types',
      allProjects: 'All projects',
      allStaff: 'All staff',
      clear: 'Clear filters'
    },
    table: {
      details: 'Expense Title & Receipt',
      expenseTitleAndVendor: 'Expense Title & Vendor',
      type: 'Type',
      scope: 'Scope & Spent By',
      date: 'Expense Date',
      quantity: 'Qty & Unit Price',
      subtotal: 'Subtotal & Currency',
      actions: 'Actions',
      status: 'Approval Status'
    },
    actions: {
      add: 'Log Expense',
      view: 'View Details',
      edit: 'Edit Expense',
      receiptAttachment: 'Receipt Attachment',
      addReceipt: 'Add Receipt',
      manageReceipt: 'View / Manage Receipt',
      printVoucher: 'Print Voucher',
      delete: 'Delete Record',
      cancel: 'Cancel',
      create: 'Create Expense',
      save: 'Save Changes',
      saving: 'Saving...',
      close: 'Close',
      download: 'Download Receipt',
      approve: 'Approve Expense',
      reject: 'Reject',
      markPaid: 'Mark as Paid',
      selected: '{count} selected',
      approveSelected: 'Approve selected',
      rejectSelected: 'Reject selected',
      markSelectedPaid: 'Mark selected as paid',
      noBulkAction: 'No action available',
      refund: 'Refund'
    },
    form: {
      addTitle: 'Log Expense',
      editTitle: 'Edit Expense',
      calculation: 'Live Calculation',
      subtotalPreview: 'Transaction subtotal',
      basePreview: 'Base amount — {currency}',
      usdPreview: 'USD equivalent',
      statusManagedHint: 'New and revised expenses enter Pending Approval.'
    },
    tabs: { general: 'Expense information', payment: 'Payment and evidence' },
    listTabs: { expenses: 'Expenses', refunds: 'Refunds' },
    fields: {
      details: 'Expense Title',
      expenseType: 'Expense Type',
      project: 'Project',
      spentBy: 'Spent By',
      paymentMethod: 'Payment Method',
      expenseDate: 'Expense Date',
      quantity: 'Quantity',
      unitPrice: 'Unit Price',
      subtotal: 'Subtotal',
      currency: 'Currency',
      exchangeRate: 'USD / AFN Exchange Rate',
      baseAmount: 'Base Amount',
      totalUsd: 'USD Equivalent',
      receipt: 'Receipt Attachment',
      notes: 'Notes',
      vendorPayee: 'Vendor / Payee',
      approvalStatus: 'Approval Status',
      voucherNumber: 'Voucher Number',
      approvedBy: 'Approved By',
      processedBy: 'Processing Officer',
      paidAt: 'Paid Date',
      rejectionReason: 'Rejection Reason',
      refundReason: 'Refund Reason',
      refundDate: 'Refund Date',
      refundPaymentMethod: 'Refund Payment Method',
      systemReference: 'System Reference'
    },
    placeholders: {
      details: 'e.g. November office rent',
      expenseType: 'Select expense type',
      project: 'General overhead / no project',
      spentBy: 'No assigned staff',
      paymentMethod: 'No payment method selected',
      vendorPayee: 'Google Ads, Building Landlord, Kabul Electric...',
      notes: 'Add any supporting context or follow-up notes...'
    },
    detail: {
      title: 'Expense Details',
      overviewTab: 'Overview & Financials',
      auditTab: 'Audit & Approvals',
      documentsTab: 'Documents',
      financial: 'Financial Breakdown',
      context: 'Expense Context',
      project: 'Linked Project',
      staff: 'Spent By',
      receipt: 'Receipt Preview',
      notes: 'Notes',
      exchangeRate: 'Locked Exchange Rate',
      createdAt: 'Created',
      updatedAt: 'Last Updated',
      approval: 'Approval & Disbursement',
      systemTimestamps: 'System Timestamps',
      refundVoucher: 'Refund Voucher',
      originalVoucher: 'Original Voucher'
    },
    upload: {
      upload: 'Upload',
      replace: 'Replace',
      remove: 'Remove',
      fileHint: 'Images, PDF, DOCX, or text files up to {maxSizeMB} MB',
      drop: 'Drag and drop a receipt image or file here.',
      previewAlt: 'Receipt preview',
      uploading: 'Uploading...',
      forbidden: 'You do not have permission to upload receipts.',
      invalidFile: 'Select a valid receipt image.',
      unauthenticated: 'Sign in before uploading a receipt.',
      unsafeFile: 'The receipt did not pass the security check.',
      unsupportedType: 'Only PNG, JPEG, WebP, and PDF receipts are supported.',
      tooLarge: 'The receipt image must not exceed {maxSizeMB} MB.',
      uploadFailed: 'The receipt could not be uploaded. Please try again.',
      emptyTitle: 'No receipt attached',
      emptyDescription: 'Add the receipt now or return later after the expense has been paid.',
      removeDescription: 'Remove this receipt attachment from the expense record?'
    },
    common: {
      notAvailable: '—',
      unassigned: 'Unassigned',
      generalOverhead: 'General Overhead',
      loading: 'Loading...',
      rowsPerPage: 'Rows per page:',
      of: 'of'
    },
    empty: {
      title: 'No expense records found',
      description: 'Log an expense or adjust the current search and filters.'
    },
    delete: {
      title: 'Delete expense record',
      description: 'Delete {name}? This financial record cannot be recovered.'
    },
    validation: {
      required: 'This field is required.',
      detailsTooLong: 'Expense details must not exceed 5,000 characters.',
      quantityInvalid: 'Enter a whole quantity greater than zero.',
      numberInvalid: 'Enter a valid non-negative number.',
      positiveInvalid: 'Enter a value greater than zero.',
      dateInvalid: 'Enter a valid expense date.',
      invalidRelation: 'One or more selected linked records are invalid.',
      invalidReceipt: 'The receipt path is invalid. Upload the receipt again.',
      notesTooLong: 'Notes must not exceed 5,000 characters.',
      vendorTooLong: 'Vendor / Payee must not exceed 191 characters.',
      dateRangeInvalid: 'Enter a valid date range.',
      invalidRefund: 'Enter a valid refund date and payment method.'
    },
    messages: {
      unauthenticated: 'Authentication is required.',
      forbidden: 'You do not have permission for this action.',
      loadFailed: 'Expense records could not be loaded.',
      optionsLoadFailed: 'Expense form options could not be loaded.',
      detailLoadFailed: 'Expense details could not be loaded.',
      notFound: 'Expense record was not found.',
      created: 'Expense record created successfully.',
      updated: 'Expense record updated successfully.',
      deleted: 'Expense record deleted successfully.',
      operationFailed: 'The expense operation could not be completed.',
      approved: 'Expense approved successfully.',
      rejected: 'Expense rejected successfully.',
      paid: 'Expense marked as paid and posted to the general ledger.',
      locked: 'Approved, paid, and reversed expenses cannot be edited or deleted.',
      invalidTransition: 'This expense cannot move to the requested status.',
      approvalForbidden: 'Only a Finance Director or the linked Project Manager may approve this expense.',
      refunded: 'Expense refund recorded successfully.',
      receiptUpdated: 'Receipt attachment updated successfully.'
    },
    status: {
      DRAFT: 'Draft',
      PENDING_APPROVAL: 'Pending Approval',
      APPROVED: 'Approved',
      PAID: 'Paid',
      REJECTED: 'Rejected',
      REVERSED: 'Reversed'
    },
    workflow: {
      approveTitle: 'Approve Expense',
      rejectTitle: 'Reject Expense',
      payTitle: 'Execute Disbursement',
      approveDescription: 'Confirm that this expense has been reviewed and is ready for payment.',
      approveConfirmation: 'Are you sure you want to approve {voucher}?',
      rejectConfirmation: 'Are you sure you want to reject {voucher}?'
    },
    refund: {
      description: 'Create a refund entry while preserving the original paid expense and its audit trail.',
      reasonHint: 'A short refund reason is required.',
      originalExpense: 'Original paid expense'
    },
    print: {
      title: 'PAYMENT / EXPENSE VOUCHER',
      financeDirector: 'Finance Director',
      approvalStatus: 'Approval Status',
      projectScope: 'Project Scope',
      vendorSignature: 'Vendor / Payee Signature',
      financeApproval: 'Approved By / Finance Director',
      disbursementDetails: 'Disbursement Details',
      pendingPayment: 'Pending Payment',
      lineItems: 'Line Item Particulars',
      itemDescription: 'Item Description',
      baseEquivalent: 'Base Equivalent',
      rate: 'Rate',
      totalDisbursed: 'TOTAL DISBURSED',
      preparedBy: 'Prepared By',
      processedBy: 'Processed By',
      transactionDetails: 'Transaction Details',
      receiptMessage: 'Retain this voucher for your records.',
      page: 'Page',
      of: 'of',
      preparingPdf: 'Preparing PDF…',
      downloadPdf: 'Download PDF'
    }
  }
}

translations.fa = {
  ...translations.en,
  detail: {
    title: 'جزئیات مصرف',
    overviewTab: 'نمای کلی و مالی',
    auditTab: 'تأیید و بررسی',
    documentsTab: 'اسناد',
    financial: 'خلاصه مالی',
    context: 'اطلاعات مصرف',
    project: 'پروژه مرتبط',
    staff: 'مصرف‌کننده',
    receipt: 'پیش‌نمایش رسید',
    exchangeRate: 'نرخ تبادله تثبیت‌شده',
    createdAt: 'ایجاد شده',
    updatedAt: 'آخرین به‌روزرسانی',
    approval: 'تأیید و پرداخت',
    systemTimestamps: 'زمان‌های سیستمی'
  },
  common: {
    notAvailable: '—',
    unassigned: 'تعیین نشده',
    generalOverhead: 'هزینه عمومی',
    loading: 'در حال بارگذاری...',
    rowsPerPage: 'ردیف در هر صفحه:',
    of: 'از'
  },
  upload: { ...translations.en.upload, previewAlt: 'پیش‌نمایش رسید' },
  messages: { ...translations.en.messages, detailLoadFailed: 'جزئیات مصرف بارگذاری نشد.' },
  empty: {
    title: 'هیچ رکورد مصرف یافت نشد',
    description: 'یک مصرف ثبت کنید یا جستجو و فلترهای فعلی را تغییر دهید.'
  },
  metrics: {
    pending: 'در انتظار تأیید',
    approved: 'تأییدشده — در انتظار پرداخت',
    paid: 'مصارف پرداخت‌شده',
    reversed: 'بازپرداخت / برگشت‌شده',
    refundTotal: 'مجموع بازپرداخت',
    refundCount: 'تعداد بازپرداخت‌ها',
    refundMonth: 'بازپرداخت این ماه',
    refundAverage: 'میانگین بازپرداخت'
  },
  filters: {
    search: 'جستجوی مصارف',
    searchPlaceholder: 'جزئیات، پروژه یا نام کارمند...',
    type: 'نوع مصرف',
    project: 'پروژه',
    staff: 'مصرف‌شده توسط',
    allTypes: 'همه انواع مصرف',
    allProjects: 'همه پروژه‌ها',
    allStaff: 'همه کارمندان',
    clear: 'پاک‌کردن فلترها'
  },
  table: {
    details: 'جزئیات و رسید',
    type: 'نوع',
    scope: 'محدوده و مصرف‌کننده',
    date: 'تاریخ مصرف',
    quantity: 'تعداد و قیمت واحد',
    subtotal: 'جمع جزء و ارز',
    actions: 'عملیات',
    status: 'وضعیت تأیید'
  },
  tabs: { general: 'معلومات مصرف', payment: 'پرداخت و اسناد' },
  listTabs: { expenses: 'مصارف', refunds: 'بازپرداخت‌ها' },
  actions: {
    add: 'ثبت مصرف',
    view: 'مشاهده جزئیات',
    edit: 'ویرایش مصرف',
    printVoucher: 'چاپ سند پرداخت',
    delete: 'حذف ثبت',
    cancel: 'لغو',
    create: 'ایجاد مصرف',
    save: 'ذخیره تغییرات',
    saving: 'در حال ذخیره...',
    close: 'بستن',
    download: 'دانلود رسید',
    approve: 'تأیید مصرف',
    reject: 'رد',
    markPaid: 'علامت‌گذاری به‌عنوان پرداخت‌شده'
  },
  form: {
    addTitle: 'ثبت مصرف',
    editTitle: 'ویرایش مصرف',
    description: 'محدوده مصرف، رسید و مقادیر تثبیت‌شده تراکنش را ثبت کنید.',
    calculation: 'محاسبه زنده',
    subtotalPreview: 'جمع جزء تراکنش',
    basePreview: 'مبلغ پایه — {currency}',
    usdPreview: 'معادل دالر',
    statusManagedHint: 'مصارف جدید و ویرایش‌شده در انتظار تأیید قرار می‌گیرند.'
  },
  fields: {
    details: 'جزئیات مصرف',
    expenseType: 'نوع مصرف',
    project: 'پروژه',
    spentBy: 'مصرف‌شده توسط',
    paymentMethod: 'روش پرداخت',
    expenseDate: 'تاریخ مصرف',
    quantity: 'تعداد',
    unitPrice: 'قیمت واحد',
    subtotal: 'جمع جزء',
    currency: 'ارز',
    exchangeRate: 'نرخ تبادله دالر / افغانی',
    baseAmount: 'مبلغ پایه',
    totalUsd: 'معادل دالر',
    receipt: 'پیوست رسید',
    vendorPayee: 'فروشنده / دریافت‌کننده',
    approvalStatus: 'وضعیت تأیید',
    voucherNumber: 'شماره سند',
    approvedBy: 'تأییدکننده',
    processedBy: 'مسئول اجرا',
    paidAt: 'تاریخ پرداخت',
    rejectionReason: 'دلیل رد'
  },
  placeholders: {
    details: 'توضیح دهید چه چیزی خریداری یا پرداخت شد',
    expenseType: 'نوع مصرف را انتخاب کنید',
    project: 'هزینه عمومی / بدون پروژه',
    spentBy: 'کارمند تعیین نشده',
    paymentMethod: 'روش پرداخت انتخاب نشده',
    vendorPayee: 'مثلاً تبلیغات گوگل، مالک ساختمان یا برق کابل...'
  },
  status: {
    DRAFT: 'پیش‌نویس',
    PENDING_APPROVAL: 'در انتظار تأیید',
    APPROVED: 'تأییدشده',
    PAID: 'پرداخت‌شده',
    REJECTED: 'ردشده'
  },
  print: {
    ...translations.en.print,
    title: 'سند پرداخت / هزینه',
    financeDirector: 'مدیر مالی',
    approvalStatus: 'وضعیت تأیید',
    projectScope: 'محدوده پروژه',
    vendorSignature: 'امضای فروشنده / دریافت‌کننده',
    financeApproval: 'تأییدکننده / مدیر مالی',
    disbursementDetails: 'جزئیات پرداخت',
    pendingPayment: 'در انتظار پرداخت',
    lineItems: 'جزئیات اقلام',
    itemDescription: 'شرح قلم',
    baseEquivalent: 'معادل پایه',
    rate: 'نرخ',
    totalDisbursed: 'مجموع پرداخت‌شده',
    preparedBy: 'تهیه‌کننده',
    processedBy: 'اجراکننده',
    transactionDetails: 'جزئیات تراکنش',
    receiptMessage: 'این سند را برای سوابق خود نگهداری کنید.',
    page: 'صفحه',
    of: 'از',
    preparingPdf: 'در حال آماده‌سازی PDF…',
    downloadPdf: 'دانلود PDF'
  }
}
translations.ps = {
  ...translations.en,
  detail: {
    title: 'د لګښت تفصیل',
    overviewTab: 'لنډیز او مالي معلومات',
    auditTab: 'تایید او ارزونه',
    documentsTab: 'اسناد',
    financial: 'مالي لنډیز',
    context: 'د لګښت معلومات',
    project: 'اړونده پروژه',
    staff: 'لګښت کوونکی',
    receipt: 'د رسید مخکتنه',
    exchangeRate: 'ثابت د تبادلې نرخ',
    createdAt: 'جوړ شوی',
    updatedAt: 'وروستی تازه کول',
    approval: 'تایید او ورکړه',
    systemTimestamps: 'سیسټمي وختونه'
  },
  common: {
    notAvailable: '—',
    unassigned: 'نه دی ټاکل شوی',
    generalOverhead: 'عمومي لګښت',
    loading: 'بارېږي...',
    rowsPerPage: 'په هر مخ کې قطارونه:',
    of: 'له'
  },
  upload: { ...translations.en.upload, previewAlt: 'د رسید مخکتنه' },
  messages: { ...translations.en.messages, detailLoadFailed: 'د لګښت تفصیل پورته نه شو.' },
  empty: {
    title: 'د لګښت هېڅ ریکارډ ونه موندل شو',
    description: 'یو لګښت ثبت کړئ یا اوسنۍ لټون او فلټرونه بدل کړئ.'
  },
  metrics: {
    pending: 'د تایید په تمه',
    approved: 'تایید شوی — د ورکړې په تمه',
    paid: 'ورکړل شوي لګښتونه',
    reversed: 'بېرته ورکړل / بېرته ګرځول شوي',
    refundTotal: 'ټوله بېرته ورکړه',
    refundCount: 'د بېرته ورکړو شمېر',
    refundMonth: 'د دې میاشتې بېرته ورکړه',
    refundAverage: 'منځنۍ بېرته ورکړه'
  },
  filters: {
    search: 'لګښتونه لټول',
    searchPlaceholder: 'تفصیل، پروژه یا د کارکوونکي نوم...',
    type: 'د لګښت ډول',
    project: 'پروژه',
    staff: 'لګښت کوونکی',
    allTypes: 'د لګښت ټول ډولونه',
    allProjects: 'ټولې پروژې',
    allStaff: 'ټول کارکوونکي',
    clear: 'فلټرونه پاکول'
  },
  table: {
    details: 'تفصیل او رسید',
    type: 'ډول',
    scope: 'ساحه او لګښت کوونکی',
    date: 'د لګښت نېټه',
    quantity: 'شمېر او د واحد بیه',
    subtotal: 'فرعي ټول او اسعار',
    actions: 'کړنې',
    status: 'د تایید حالت'
  },
  tabs: { general: 'د لګښت معلومات', payment: 'ورکړه او اسناد' },
  listTabs: { expenses: 'لګښتونه', refunds: 'بېرته ورکړې' },
  actions: {
    add: 'لګښت ثبتول',
    view: 'تفصیل کتل',
    edit: 'لګښت سمول',
    printVoucher: 'د تادیې سند چاپول',
    delete: 'ثبت ړنګول',
    cancel: 'لغوه',
    create: 'لګښت جوړول',
    save: 'بدلونونه ساتل',
    saving: 'ساتل کېږي...',
    close: 'تړل',
    download: 'رسید ښکته کول',
    approve: 'لګښت تاییدول',
    reject: 'ردول',
    markPaid: 'د ورکړل شوي په توګه نښه کول'
  },
  form: {
    addTitle: 'لګښت ثبتول',
    editTitle: 'لګښت سمول',
    description: 'د لګښت ساحه، رسید او د تراکنش تړل شوي ارزښتونه ثبت کړئ.',
    calculation: 'ژوندۍ محاسبه',
    subtotalPreview: 'د تراکنش فرعي ټول',
    basePreview: 'بنسټیزه اندازه — {currency}',
    usdPreview: 'د ډالر معادل',
    statusManagedHint: 'نوي او سم شوي لګښتونه د تایید په تمه وي.'
  },
  fields: {
    details: 'د لګښت تفصیل',
    expenseType: 'د لګښت ډول',
    project: 'پروژه',
    spentBy: 'لګښت کوونکی',
    paymentMethod: 'د ورکړې طریقه',
    expenseDate: 'د لګښت نېټه',
    quantity: 'شمېر',
    unitPrice: 'د واحد بیه',
    subtotal: 'فرعي ټول',
    currency: 'اسعار',
    exchangeRate: 'د ډالر / افغانۍ د تبادلې نرخ',
    baseAmount: 'بنسټیزه اندازه',
    totalUsd: 'د ډالر معادل',
    receipt: 'د رسید ضمیمه',
    vendorPayee: 'پلورونکی / اخیستونکی',
    approvalStatus: 'د تایید حالت',
    voucherNumber: 'د سند شمېره',
    approvedBy: 'تاییدوونکی',
    processedBy: 'د اجرا مسئول',
    paidAt: 'د ورکړې نېټه',
    rejectionReason: 'د رد دلیل'
  },
  placeholders: {
    details: 'تشریح کړئ چې څه شی اخیستل یا ورکړل شول',
    expenseType: 'د لګښت ډول وټاکئ',
    project: 'عمومي لګښت / بې پروژې',
    spentBy: 'ټاکل شوی کارکوونکی نشته',
    paymentMethod: 'د ورکړې طریقه نه ده ټاکل شوې',
    vendorPayee: 'لکه د ګوګل اعلانونه، د ودانۍ مالک یا کابل برېښنا...'
  },
  status: {
    DRAFT: 'مسوده',
    PENDING_APPROVAL: 'د تایید په تمه',
    APPROVED: 'تایید شوی',
    PAID: 'ورکړل شوی',
    REJECTED: 'رد شوی'
  },
  print: {
    ...translations.en.print,
    title: 'د ورکړې / لګښت سند',
    financeDirector: 'مالي مدیر',
    approvalStatus: 'د تایید حالت',
    projectScope: 'د پروژې ساحه',
    vendorSignature: 'د پلورونکي / اخیستونکي لاسلیک',
    financeApproval: 'تاییدوونکی / مالي مدیر',
    disbursementDetails: 'د ورکړې جزئیات',
    pendingPayment: 'د ورکړې په تمه',
    lineItems: 'د توکو جزئیات',
    itemDescription: 'د توکي تشریح',
    baseEquivalent: 'بنسټیز معادل',
    rate: 'نرخ',
    totalDisbursed: 'ټوله ورکړل شوې اندازه',
    preparedBy: 'چمتو کوونکی',
    processedBy: 'اجرا کوونکی',
    transactionDetails: 'د تراکنش جزئیات',
    receiptMessage: 'دا سند د خپلو سوابقو لپاره وساتئ.',
    page: 'پاڼه',
    of: 'له',
    preparingPdf: 'PDF چمتو کېږي…',
    downloadPdf: 'PDF ډاونلوډ کړئ'
  }
}

Object.assign(translations.fa, {
  table: {
    ...translations.fa.table,
    expenseTitleAndVendor:
      '\u0639\u0646\u0648\u0627\u0646 \u0645\u0635\u0631\u0641 \u0648 \u0641\u0631\u0648\u0634\u0646\u062f\u0647'
  },
  metrics: {
    ...translations.fa.metrics,
    total: 'مصارف پرداخت‌شده',
    project: 'مصارف پرداخت‌شده پروژه',
    overhead: 'هزینه‌های عملیاتی پرداخت‌شده',
    month: 'مصارف پرداخت‌شده این ماه'
  },
  filters: {
    ...translations.fa.filters,
    status: 'وضعیت',
    allStatuses: 'همه وضعیت‌ها',
    startDate: 'تاریخ شروع',
    endDate: 'تاریخ پایان'
  },
  actions: {
    ...translations.fa.actions,
    receiptAttachment: translations.en.actions.receiptAttachment,
    addReceipt: '\u0627\u0641\u0632\u0648\u062f\u0646 \u067e\u06cc\u0648\u0633\u062a',
    manageReceipt: '\u0645\u0634\u0627\u0647\u062f\u0647 / \u0645\u062f\u06cc\u0631\u06cc\u062a \u067e\u06cc\u0648\u0633\u062a',
    refund: 'بازپرداخت',
    noBulkAction: 'عملیاتی در دسترس نیست'
  },
  fields: {
    ...translations.fa.fields,
    refundReason: 'دلیل بازپرداخت',
    refundDate: 'تاریخ بازپرداخت',
    refundPaymentMethod: 'روش پرداخت بازپرداخت',
    systemReference: 'مرجع سیستمی',
    notes: translations.en.fields.notes
  },
  detail: {
    ...translations.fa.detail,
    notes: translations.en.detail.notes,
    refundVoucher: 'سند بازپرداخت',
    originalVoucher: 'سند اصلی'
  },
  validation: {
    ...translations.fa.validation,
    dateRangeInvalid: 'یک بازه تاریخ معتبر وارد کنید.',
    invalidRefund: 'تاریخ و روش پرداخت بازپرداخت معتبر وارد کنید.'
  },
  messages: { ...translations.fa.messages, refunded: 'بازپرداخت مصرف با موفقیت ثبت شد.' },
  status: { ...translations.fa.status, REVERSED: 'برگشت‌شده' },
  refund: {
    description: 'یک ثبت بازپرداخت ایجاد کنید؛ مصرف اصلی و سابقه بررسی آن حفظ می‌شود.',
    reasonHint: 'یک دلیل کوتاه برای بازپرداخت الزامی است.',
    originalExpense: 'مصرف اصلی پرداخت‌شده'
  }
})

Object.assign(translations.ps, {
  table: {
    ...translations.ps.table,
    expenseTitleAndVendor:
      '\u062f \u0644\u06ab\u069a\u062a \u0633\u0631\u0644\u06cc\u06a9 \u0627\u0648 \u067e\u0644\u0648\u0631\u0648\u0646\u06a9\u06cc'
  },
  metrics: {
    ...translations.ps.metrics,
    total: 'ورکړل شوي لګښتونه',
    project: 'د پروژې ورکړل شوي لګښتونه',
    overhead: 'ورکړل شوي عملیاتي لګښتونه',
    month: 'د دې میاشتې ورکړل شوي لګښتونه'
  },
  filters: {
    ...translations.ps.filters,
    status: 'حالت',
    allStatuses: 'ټول حالتونه',
    startDate: 'د پیل نېټه',
    endDate: 'د پای نېټه'
  },
  actions: {
    ...translations.ps.actions,
    receiptAttachment: translations.en.actions.receiptAttachment,
    addReceipt: '\u0631\u0633\u06cc\u062f \u0632\u06cc\u0627\u062a \u06a9\u0693\u0626',
    manageReceipt: '\u0631\u0633\u06cc\u062f \u06a9\u062a\u0644 / \u0645\u062f\u06cc\u0631\u06cc\u062a',
    refund: 'بېرته ورکول',
    noBulkAction: 'کوم عمل نشته'
  },
  fields: {
    ...translations.ps.fields,
    refundReason: 'د بېرته ورکولو دلیل',
    refundDate: 'د بېرته ورکولو نېټه',
    refundPaymentMethod: 'د بېرته ورکولو د ورکړې طریقه',
    systemReference: 'د سیسټم مرجع',
    notes: translations.en.fields.notes
  },
  detail: {
    ...translations.ps.detail,
    notes: translations.en.detail.notes,
    refundVoucher: 'د بېرته ورکولو سند',
    originalVoucher: 'اصلي سند'
  },
  validation: {
    ...translations.ps.validation,
    dateRangeInvalid: 'یو معتبر د نېټې لړون وارد کړئ.',
    invalidRefund: 'یوه معتبره د بېرته ورکولو نېټه او د ورکړې طریقه وارده کړئ.'
  },
  messages: { ...translations.ps.messages, refunded: 'د لګښت بېرته ورکول بریالی ثبت شو.' },
  status: { ...translations.ps.status, REVERSED: 'بېرته ګرځول شوی' },
  refund: {
    description: 'د بېرته ورکولو ثبت جوړ کړئ؛ اصل ورکړل شوی لګښت او د تفتیش سابقه خوندي پاتې کېږي.',
    reasonHint: 'د بېرته ورکولو لپاره لنډ دلیل اړین دی.',
    originalExpense: 'اصل ورکړل شوی لګښت'
  }
})

export const getFinanceExpenseDictionary = locale => translations[locale] || translations.en
