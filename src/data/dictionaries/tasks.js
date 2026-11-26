const translations = {
  en: {
    optionLabels: {
      status: { TO_DO: 'To Do', IN_PROGRESS: 'In Progress', REVIEW: 'Review', COMPLETED: 'Done', CANCELLED: 'Cancelled', ARCHIVED: 'Archived' },
      priority: { LOW: 'Low', MEDIUM: 'Medium', HIGH: 'High', URGENT: 'Urgent' }
    },
    metrics: {
      total: 'Total Tasks',
      progress: 'In Progress',
      overdue: 'Overdue Tasks',
      hours: 'Hours Logged'
    },
    views: { kanban: 'Kanban View', table: 'Table View' },
    filters: {
      search: 'Search tasks',
      searchPlaceholder: 'Title, description, or project...',
      project: 'Project',
      priority: 'Priority',
      status: 'Status',
      assignee: 'Assignee',
      allProjects: 'All projects',
      allPriorities: 'All priorities',
      allStatuses: 'All statuses',
      allAssignees: 'All assignees',
      clear: 'Clear filters'
    },
    table: {
      task: 'Title & Project',
      assignees: 'Assignees',
      priority: 'Priority',
      status: 'Status',
      dueDate: 'Due Date',
      hours: 'Effort progress',
      actions: 'Actions'
    },
    actions: {
      add: 'New Task',
      view: 'View Details',
      edit: 'Edit Task',
      logHours: 'Log Hours',
      delete: 'Delete Task',
      cancel: 'Cancel',
      create: 'Create Task',
      save: 'Save Changes',
      saving: 'Saving...',
      changeStatus: 'Change Status',
      close: 'Close',
      log: 'Add Hours',
      addItem: 'Add',
      browse: 'Browse Files',
      comment: 'Comment',
      correctTimeLog: 'Correct time',
      reopenTask: 'Reopen Task'
    },
    fields: {
      title: 'Title',
      project: 'Parent Project',
      description: 'Description',
      assignees: 'Staff Assignees',
      status: 'Status',
      priority: 'Priority',
      estimatedHours: 'Estimated Hours',
      actualHours: 'Actual Hours',
      dueDate: 'Due Date',
      completedAt: 'Completed At',
      createdBy: 'Created By',
      hoursToAdd: 'Hours to Add',
      workDate: 'Work Date',
      workNotes: 'Work Notes',
      reason: 'Reason'
    },
    placeholders: {
      project: 'Select project',
      assignees: 'Select one or more staff',
      status: 'Select status',
      priority: 'Select priority',
      noProjectStaff: 'No staff members are assigned to this project.',
      noActiveStaff: 'No active staff members are available.'
    },
    form: {
      addTitle: 'Create Task',
      editTitle: 'Edit Task',
      actualHoursLocked: 'Actual hours are read-only and can only increase through time logs.',
      migrateTimeRecords: 'Move the recorded time to this project',
      migrateTimeRecordsHint: 'Confirm this before saving. The change is recorded in the audit log.',
      historyMoveRestricted: 'Recorded time prevents moving this task to another project.'
    },
    tabs: {
      general: 'General information',
      planning: 'Planning and assignment'
    },
    detail: {
      title: 'Task Details',
      overview: 'Overview',
      tabs: {
        label: 'Task detail sections',
        overview: 'Overview',
        resources: 'Sub-tasks & Attachments',
        discussion: 'Discussion'
      },
      schedule: 'Schedule & Hours',
      people: 'People',
      legacyAssignee: 'Legacy Assignee',
      created: 'Created',
      updated: 'Updated',
      timeAudit: 'Timesheet Audit Trail',
      noTimeLogs: 'No task time has been logged yet.'
    },
    timeCorrection: {
      title: 'Correct time log',
      description: 'Change the hours, or reverse this entry. A reason is required.',
      correct: 'Save correction',
      reverse: 'Reverse entry',
      reversed: 'Reversed'
    },
    hours: {
      title: 'Log Task Hours',
      description: 'Add worked hours to the current actual-hours total.',
      current: 'Current logged hours: {hours}',
      notesOptional: 'Optional notes describing the work performed.'
    },
    kanban: {
      zeroHoursConfirm: 'This task has no logged hours. Move it anyway? Choose Cancel to log initial hours first.',
      subtasks: '{completed}/{total} sub-tasks completed'
    },
    collaboration: {
      subtasks: 'Sub-tasks',
      newSubtask: 'New sub-task',
      childSubtask: 'Nested sub-task',
      addChild: 'Add nested sub-task',
      editSubtask: 'Edit sub-task',
      deleteSubtask: 'Delete sub-task',
      deleteSubtaskConfirm: 'Delete “{name}” and all of its nested sub-tasks?',
      noSubtasks: 'No sub-tasks yet.',
      progress: '{completed}/{total} Completed',
      attachments: 'Attachments & Links',
      replaceAttachment: 'Replace',
      removeAttachment: 'Remove',
      removeAttachmentConfirm: 'Remove “{name}”?',
      dropFiles: 'Drop screenshots or PDFs here',
      noAttachments: 'No attachments yet.',
      linkName: 'Link name',
      linkUrl: 'Figma or external URL',
      comments: 'Discussion',
      noComments: 'No comments yet.',
      editComment: 'Edit comment',
      deleteComment: 'Delete comment',
      deleteCommentConfirm: 'Delete this comment? This cannot be undone.',
      activity: 'Activity',
      taskCreated: 'Task created',
      taskUpdated: 'Task updated',
      timeLogged: 'logged',
      commentAdded: 'Comment added',
      commentPlaceholder: 'Write a comment; type @ to mention a team member',
      uploadFailed: 'The attachment could not be uploaded.',
      uploadInvalid: 'Use an image or PDF up to 4 MB.'
    },
    common: {
      unassigned: 'Unassigned',
      noProject: 'No project',
      optional: 'Optional',
      noDueDate: 'No due date',
      overdue: 'Overdue',
      completed: 'Completed',
      of: 'of',
      rowsPerPage: 'Rows per page:',
      loading: 'Loading...',
      scopeCompleted: '100% Scope Completed',
      hoursSaved: 'Saved {hours}h',
      hoursOver: 'Over by {hours}h',
      noNotes: 'No notes',
      noEstimate: 'No estimate',
      notAvailable: '—'
    },
    empty: {
      title: 'No tasks found',
      description: 'Create a task or adjust the current search and filters.',
      column: 'No tasks in this status.'
    },
    delete: { title: 'Delete task', description: 'Delete {name}? This cannot be undone.' },
    validation: {
      required: 'This field is required.',
      titleTooLong: 'Title must not exceed 191 characters.',
      numberInvalid: 'Enter a valid non-negative number.',
      positiveInvalid: 'Enter a number greater than zero.',
      dateInvalid: 'Enter a valid date.',
      invalidRelation: 'One or more selected records are invalid.',
      dueDateBeforeCreated: 'Due date cannot be earlier than today or the task creation date.',
      workDateInvalid: 'Work date must be between the task creation date and today.',
      notesTooLong: 'Notes must not exceed 2,000 characters.',
      subtaskInvalid: 'Enter a valid sub-task title.',
      attachmentInvalid: 'Enter a valid attachment or HTTPS link.',
      commentInvalid: 'Comments are required and must not exceed 5,000 characters.',
      activeProjectRequired: 'Choose an active project. Completed and cancelled projects cannot receive tasks.',
      projectScopeRequired: 'You must be a project member or manager to create or move a task in this project.',
      teamAssignmentRequired: 'Team leads can assign work only to members of their attached team.',
      activeProjectMemberRequired: 'Assignees must be active staff with an active contract and project membership.',
      historyReassignmentConfirmation: 'Confirm that recorded time should move to the new project.',
      historyReassignmentForbidden: 'You cannot move a task that has recorded time.',
      timeLogCorrectionInvalid: 'Enter valid hours and a work date.',
      correctionReasonRequired: 'Give a reason for this correction.',
      todoStatusUnavailable: 'The To Do task status must be configured and active.',
      invalidStatusTransition: 'This task cannot move to that status from its current status.',
      reopenReasonRequired: 'Give a reason for reopening this task.',
      unfinishedSubtasksOverrideRequired: 'Complete every sub-task, or provide a reason to complete this task anyway.',
      taskTimeAccessRequired: 'Only a task assignee, project member, or project manager can record task time.',
      taskTimeStaffNotAssigned: 'The timesheet staff member must be assigned to this task or be an authorized project member or manager.',
      duplicateTimeSource: 'A direct task log and an attendance timesheet cannot both record time for the same staff member, task, and date.'
    },
    messages: {
      unauthenticated: 'Authentication is required.',
      forbidden: 'You do not have permission for this action.',
      staffProfileRequired: 'Your user account is not linked to a staff profile.',
      projectRequiredForHours: 'Select a project before logging task hours.',
      loadFailed: 'Tasks could not be loaded.',
      optionsLoadFailed: 'Task options could not be loaded.',
      detailLoadFailed: 'Task details could not be loaded.',
      notFound: 'Task was not found.',
      created: 'Task created successfully.',
      updated: 'Task updated successfully.',
      deleted: 'Task deleted successfully.',
      statusUpdated: 'Task status updated successfully.',
      assigneesUpdated: 'Task assignees updated successfully.',
      hoursLogged: 'Hours logged successfully.',
      timesheetAttached: 'Timesheet entry attached to the task.',
      timesheetApprovalRequired: 'Only approved timesheet entries can be attached to tasks.',
      projectCompleted: 'This project is completed and its timesheets are locked.',
      taskCompleted: 'Completed tasks do not accept additional time logs.',
      taskClosed: 'Cancelled or archived tasks do not accept time logs.',
      projectInactive: 'Only active projects can receive task changes or time logs.',
      archiveRequired: 'This task has history. Cancel or archive it instead of deleting it.',
      timeLogCorrected: 'Time log corrected.',
      timeLogReversed: 'Time log reversed.',
      timeLogAlreadyReversed: 'This time log has already been reversed.',
      subtaskAdded: 'Sub-task added.',
      subtaskUpdated: 'Sub-task updated.',
      subtaskDeleted: 'Sub-task deleted.',
      subtasksLocked: 'Sub-tasks cannot be changed after a task is completed, cancelled, or archived.',
      reopened: 'Task reopened to To Do.',
      attachmentAdded: 'Attachment added.',
      attachmentUpdated: 'Attachment replaced.',
      attachmentDeleted: 'Attachment removed.',
      commentAdded: 'Comment posted.',
      commentUpdated: 'Comment updated.',
      commentDeleted: 'Comment deleted.',
      operationFailed: 'The operation could not be completed.'
    },
    reopen: {
      title: 'Reopen Task',
      description: 'Reopen “{task}” to To Do. Give a reason for the audit trail.',
      thisTask: 'this task',
      reasonLabel: 'Reopen reason',
      reasonPlaceholder: 'Explain why this task must be reopened',
      reasonHelp: 'This reason is saved in the audit log.',
      reasonRequired: 'A reopen reason is required.',
      confirm: 'Reopen Task',
      processing: 'Reopening...'
    },
    completionOverride: {
      title: 'Complete with open sub-tasks',
      description: '“{task}” still has unfinished sub-tasks. Give a reason to complete it anyway.',
      thisTask: 'This task',
      reasonLabel: 'Override reason',
      reasonPlaceholder: 'Explain why completion is allowed before all sub-tasks are finished',
      reasonHelp: 'This exception is saved in the audit log.',
      reasonRequired: 'A reason is required to complete a task with unfinished sub-tasks.',
      confirm: 'Complete Task',
      processing: 'Completing...'
    }
  }
}

const fa = {
  optionLabels: {
    status: { TO_DO: 'برای انجام', IN_PROGRESS: 'در حال انجام', REVIEW: 'برای بررسی', COMPLETED: 'تکمیل‌شده', CANCELLED: 'لغوشده', ARCHIVED: 'بایگانی‌شده' },
    priority: { LOW: 'پایین', MEDIUM: 'متوسط', HIGH: 'بالا', URGENT: 'فوری' }
  },
  metrics: {
    total: 'مجموع وظایف',
    totalHint: 'وظایف قابل مشاهده برای شما',
    progress: 'در حال انجام',
    progressHint: 'کارهای فعال فعلی',
    overdue: 'وظایف تأخیرشده',
    overdueHint: 'از موعد گذشته و تکمیل‌نشده',
    hours: 'ساعت‌های ثبت‌شده',
    hoursHint: '{actual} واقعی از {estimated} تخمینی'
  },
  views: { kanban: 'نمای کانبان', table: 'نمای جدول' },
  filters: {
    search: 'جستجوی وظایف',
    searchPlaceholder: 'عنوان، توضیحات یا پروژه...',
    project: 'پروژه',
    priority: 'اولویت',
    status: 'وضعیت',
    assignee: 'مسئول',
    allProjects: 'همه پروژه‌ها',
    allPriorities: 'همه اولویت‌ها',
    allStatuses: 'همه وضعیت‌ها',
    allAssignees: 'همه مسئولان',
    clear: 'پاک‌کردن فلترها'
  },
  table: {
    task: 'عنوان و پروژه',
    assignees: 'مسئولان',
    priority: 'اولویت',
    status: 'وضعیت',
    dueDate: 'تاریخ سررسید',
    hours: 'پیشرفت تلاش',
    actions: 'عملیات'
  },
  actions: {
    add: 'وظیفه جدید',
    view: 'مشاهده جزئیات',
    edit: 'ویرایش وظیفه',
    logHours: 'ثبت ساعت',
    delete: 'حذف وظیفه',
    cancel: 'لغو',
    create: 'ایجاد وظیفه',
    save: 'ذخیره تغییرات',
    saving: 'در حال ذخیره...',
    changeStatus: 'تغییر وضعیت',
    close: 'بستن',
    log: 'افزودن ساعت',
    addItem: 'افزودن',
    browse: 'انتخاب فایل‌ها',
    comment: 'دیدگاه',
    correctTimeLog: 'اصلاح زمان'
  },
  fields: {
    title: 'عنوان',
    project: 'پروژه اصلی',
    description: 'توضیحات',
    assignees: 'کارکنان مسئول',
    status: 'وضعیت',
    priority: 'اولویت',
    estimatedHours: 'ساعت‌های تخمینی',
    actualHours: 'ساعت‌های واقعی',
    dueDate: 'تاریخ سررسید',
    completedAt: 'تکمیل در',
    createdBy: 'ایجادشده توسط',
    hoursToAdd: 'ساعت برای افزودن',
    workDate: 'تاریخ کار',
    workNotes: 'یادداشت‌های کار',
    reason: 'دلیل'
  },
  placeholders: {
    project: 'پروژه را انتخاب کنید',
    assignees: 'یک یا چند کارمند انتخاب کنید',
    status: 'وضعیت را انتخاب کنید',
    priority: 'اولویت را انتخاب کنید',
    noProjectStaff: 'هیچ کارمندی به این پروژه تعیین نشده است.',
    noActiveStaff: 'هیچ کارمند فعال در دسترس نیست.'
  },
  form: {
    addTitle: 'ایجاد وظیفه',
    editTitle: 'ویرایش وظیفه',
    description: 'مسئولیت، اولویت، زمان‌بندی و ساعت‌های تخمینی کار را تعیین کنید.',
    actualHoursLocked: 'ساعت‌های واقعی فقط با ثبت زمان افزایش می‌یابد.'
  },
  tabs: {
    general: 'معلومات عمومی',
    planning: 'برنامه‌ریزی و تعیین مسئول'
  },
  detail: {
    title: 'جزئیات وظیفه',
    overview: 'نمای کلی',
    tabs: {
      label: 'بخش‌های جزئیات وظیفه',
      overview: 'نمای کلی',
      resources: 'وظایف فرعی و پیوست‌ها',
      discussion: 'گفت‌وگو'
    },
    schedule: 'زمان‌بندی و ساعت‌ها',
    people: 'افراد',
    legacyAssignee: 'مسئول قبلی',
    created: 'ایجادشده',
    updated: 'به‌روزرسانی‌شده',
    timeAudit: 'سوابق حاضری',
    noTimeLogs: 'هنوز زمانی برای این وظیفه ثبت نشده است.'
  },
  timeCorrection: {
    title: 'اصلاح ثبت زمان',
    description: 'ساعت‌ها را تغییر دهید یا این ثبت را برگردانید. دلیل الزامی است.',
    correct: 'ذخیره اصلاح',
    reverse: 'برگرداندن ثبت',
    reversed: 'برگردانده شد'
  },
  hours: {
    title: 'ثبت ساعت وظیفه',
    description: 'ساعت کارشده را به مجموع ساعت‌های واقعی بیفزایید.',
    current: 'ساعت ثبت‌شده فعلی: {hours}',
    notesOptional: 'یادداشت اختیاری درباره کار انجام‌شده.'
  },
  kanban: {
    zeroHoursConfirm: 'این وظیفه ساعت ثبت‌شده ندارد. با این حال منتقل شود؟ برای ثبت ساعت اولیه، لغو را انتخاب کنید.',
    subtasks: '{completed}/{total} وظیفه فرعی تکمیل شده'
  },
  collaboration: {
    subtasks: 'وظایف فرعی',
    newSubtask: 'وظیفه فرعی جدید',
    childSubtask: 'وظیفه فرعی تو در تو',
    addChild: 'افزودن وظیفه فرعی تو در تو',
    editSubtask: 'ویرایش وظیفه فرعی',
    deleteSubtask: 'حذف وظیفه فرعی',
    deleteSubtaskConfirm: '«{name}» و همه وظایف فرعی تو در توی آن حذف شوند؟',
    noSubtasks: 'هنوز وظیفه فرعی وجود ندارد.',
    progress: '{completed}/{total} تکمیل‌شده',
    attachments: 'پیوست‌ها و پیوندها',
    replaceAttachment: 'جایگزینی',
    removeAttachment: 'حذف',
    removeAttachmentConfirm: 'پیوست «{name}» حذف شود؟',
    dropFiles: 'تصاویر یا PDF را اینجا رها کنید',
    noAttachments: 'هنوز پیوستی وجود ندارد.',
    linkName: 'نام پیوند',
    linkUrl: 'Figma یا نشانی بیرونی',
    comments: 'گفت‌وگو',
    noComments: 'هنوز دیدگاهی وجود ندارد.',
    editComment: 'ویرایش دیدگاه',
    deleteComment: 'حذف دیدگاه',
    deleteCommentConfirm: 'این دیدگاه حذف شود؟ این عمل قابل بازگشت نیست.',
    activity: 'فعالیت',
    taskCreated: 'وظیفه ایجاد شد',
    taskUpdated: 'وظیفه به‌روزرسانی شد',
    timeLogged: 'ثبت شد',
    commentAdded: 'دیدگاه افزوده شد',
    commentPlaceholder: 'دیدگاه بنویسید؛ برای نام‌بردن از عضو تیم @ را بنویسید',
    uploadFailed: 'پیوست بارگذاری نشد.',
    uploadInvalid: 'یک تصویر یا PDF تا ۴ مگابایت استفاده کنید.'
  },
  common: {
    unassigned: 'تعیین‌نشده',
    noProject: 'بدون پروژه',
    optional: 'اختیاری',
    noDueDate: 'بدون تاریخ سررسید',
    overdue: 'تأخیرشده',
    completed: 'تکمیل‌شده',
    of: 'از',
    rowsPerPage: 'ردیف در هر صفحه:',
    loading: 'در حال بارگذاری...',
    scopeCompleted: '۱۰۰٪ محدوده تکمیل شد',
    hoursSaved: '{hours}ساعت ثبت شد',
    hoursOver: '{hours}ساعت بیشتر از برآورد',
    noNotes: 'بدون یادداشت',
    notAvailable: '—'
  },
  empty: {
    title: 'وظیفه‌ای یافت نشد',
    description: 'یک وظیفه ایجاد کنید یا جستجو و فلترهای فعلی را تغییر دهید.',
    column: 'در این وضعیت وظیفه‌ای نیست.'
  },
  delete: { title: 'حذف وظیفه', description: 'وظیفه {name} حذف شود؟ این عمل قابل بازگشت نیست.' },
  validation: {
    required: 'این فیلد الزامی است.',
    titleTooLong: 'عنوان نباید بیشتر از ۱۹۱ نویسه باشد.',
    numberInvalid: 'یک عدد معتبر و غیرمنفی وارد کنید.',
    positiveInvalid: 'عددی بزرگ‌تر از صفر وارد کنید.',
    dateInvalid: 'یک تاریخ معتبر وارد کنید.',
    invalidRelation: 'یک یا چند رکورد انتخاب‌شده معتبر نیست.',
    dueDateBeforeCreated: 'تاریخ سررسید نمی‌تواند پیش از امروز یا تاریخ ایجاد وظیفه باشد.',
    workDateInvalid: 'تاریخ کار باید میان تاریخ ایجاد وظیفه و امروز باشد.',
    notesTooLong: 'یادداشت نباید بیشتر از ۲٬۰۰۰ نویسه باشد.',
    subtaskInvalid: 'عنوان معتبر برای وظیفه فرعی وارد کنید.',
    attachmentInvalid: 'یک پیوست یا پیوند HTTPS معتبر وارد کنید.',
    commentInvalid: 'دیدگاه الزامی است و نباید بیشتر از ۵٬۰۰۰ نویسه باشد.'
  },
  messages: {
    unauthenticated: 'ورود به سیستم الزامی است.',
    forbidden: 'اجازه انجام این عمل را ندارید.',
    staffProfileRequired: 'حساب کاربری شما به نمایه کارمند پیوند نشده است.',
    projectRequiredForHours: 'پیش از ثبت ساعات کار، یک پروژه انتخاب کنید.',
    loadFailed: 'وظایف بارگذاری نشدند.',
    optionsLoadFailed: 'گزینه‌های وظیفه بارگذاری نشدند.',
    detailLoadFailed: 'جزئیات وظیفه بارگذاری نشد.',
    notFound: 'وظیفه یافت نشد.',
    created: 'وظیفه با موفقیت ایجاد شد.',
    updated: 'وظیفه با موفقیت به‌روزرسانی شد.',
    deleted: 'وظیفه با موفقیت حذف شد.',
    statusUpdated: 'وضعیت وظیفه با موفقیت به‌روزرسانی شد.',
    assigneesUpdated: 'مسئولان وظیفه با موفقیت به‌روزرسانی شدند.',
    hoursLogged: 'ساعت‌ها با موفقیت ثبت شدند.',
    timesheetAttached: 'رکورد حاضری به وظیفه پیوست شد.',
    timesheetApprovalRequired: 'فقط حاضری‌های تأییدشده به وظایف پیوست می‌شوند.',
    projectCompleted: 'این پروژه تکمیل شده و حاضری‌های آن قفل است.',
    taskCompleted: 'وظایف تکمیل‌شده ثبت زمان تازه نمی‌پذیرند.',
    subtaskAdded: 'وظیفه فرعی افزوده شد.',
    subtaskUpdated: 'وظیفه فرعی به‌روزرسانی شد.',
    subtaskDeleted: 'وظیفه فرعی حذف شد.',
    attachmentAdded: 'پیوست افزوده شد.',
    attachmentUpdated: 'پیوست جایگزین شد.',
    attachmentDeleted: 'پیوست حذف شد.',
    commentAdded: 'دیدگاه ارسال شد.',
    commentUpdated: 'دیدگاه به‌روزرسانی شد.',
    commentDeleted: 'دیدگاه حذف شد.',
    operationFailed: 'عملیات تکمیل نشد.'
  }
}

const ps = {
  optionLabels: {
    status: { TO_DO: 'د ترسره کولو لپاره', IN_PROGRESS: 'د ترسره کېدو په حال کې', REVIEW: 'د بیاکتنې لپاره', COMPLETED: 'بشپړ شوی', CANCELLED: 'لغوه شوی', ARCHIVED: 'آرشیف شوی' },
    priority: { LOW: 'ټیټ', MEDIUM: 'منځنی', HIGH: 'لوړ', URGENT: 'عاجل' }
  },
  metrics: {
    total: 'ټولې دندې',
    totalHint: 'هغه دندې چې تاسو یې لیدلی شئ',
    progress: 'د ترسره کېدو په حال کې',
    progressHint: 'اوسنی فعال کار',
    overdue: 'ځنډېدلې دندې',
    overdueHint: 'له نېټې تېرې او نابشپړې',
    hours: 'ثبت شوي ساعتونه',
    hoursHint: '{actual} اصلي له {estimated} اټکل شوو څخه'
  },
  views: { kanban: 'د کانبان لید', table: 'د جدول لید' },
  filters: {
    search: 'دندې ولټوئ',
    searchPlaceholder: 'سرلیک، تشریح یا پروژه...',
    project: 'پروژه',
    priority: 'لومړیتوب',
    status: 'حالت',
    assignee: 'مسئول',
    allProjects: 'ټولې پروژې',
    allPriorities: 'ټول لومړیتوبونه',
    allStatuses: 'ټول حالتونه',
    allAssignees: 'ټول مسئولین',
    clear: 'فلټرونه پاک کړئ'
  },
  table: {
    task: 'سرلیک او پروژه',
    assignees: 'مسئولین',
    priority: 'لومړیتوب',
    status: 'حالت',
    dueDate: 'وروستۍ نېټه',
    hours: 'د هڅو پرمختګ',
    actions: 'کړنې'
  },
  actions: {
    add: 'نوې دنده',
    view: 'جزییات کتل',
    edit: 'دنده سمول',
    logHours: 'ساعتونه ثبتول',
    delete: 'دنده ړنګول',
    cancel: 'لغوه',
    create: 'دنده جوړول',
    save: 'بدلونونه ساتل',
    saving: 'ساتل کېږي...',
    changeStatus: 'حالت بدلول',
    close: 'بندول',
    log: 'ساعتونه زیاتول',
    addItem: 'زیاتول',
    browse: 'فایلونه وټاکئ',
    comment: 'تبصره',
    correctTimeLog: 'وخت سمول'
  },
  fields: {
    title: 'سرلیک',
    project: 'اصلي پروژه',
    description: 'تشریح',
    assignees: 'مسئول کارکوونکي',
    status: 'حالت',
    priority: 'لومړیتوب',
    estimatedHours: 'اټکل شوي ساعتونه',
    actualHours: 'اصلي ساعتونه',
    dueDate: 'وروستۍ نېټه',
    completedAt: 'په دې نېټه بشپړه شوه',
    createdBy: 'جوړونکی',
    hoursToAdd: 'د زیاتولو ساعتونه',
    workDate: 'د کار نېټه',
    workNotes: 'د کار یادښتونه',
    reason: 'دلیل'
  },
  placeholders: {
    project: 'پروژه وټاکئ',
    assignees: 'یو یا څو کارکوونکي وټاکئ',
    status: 'حالت وټاکئ',
    priority: 'لومړیتوب وټاکئ',
    noProjectStaff: 'دې پروژې ته هېڅ کارکوونکی نه دی ټاکل شوی.',
    noActiveStaff: 'هېڅ فعال کارکوونکی شتون نه لري.'
  },
  form: {
    addTitle: 'دنده جوړول',
    editTitle: 'دنده سمول',
    description: 'د کار مسئولیت، لومړیتوب، مهالوېش او اټکل شوي ساعتونه وټاکئ.',
    actualHoursLocked: 'اصلي ساعتونه یوازې د وخت ثبتولو له لارې زیاتېږي.'
  },
  tabs: {
    general: 'عمومي معلومات',
    planning: 'پلان او سپارنه'
  },
  detail: {
    title: 'د دندې جزییات',
    overview: 'لنډیز',
    tabs: {
      label: 'د دندې د جزییاتو برخې',
      overview: 'لنډیز',
      resources: 'فرعي دندې او ضمیمې',
      discussion: 'بحث'
    },
    schedule: 'مهالوېش او ساعتونه',
    people: 'خلک',
    legacyAssignee: 'پخوانی مسئول',
    created: 'جوړه شوې',
    updated: 'تازه شوې',
    timeAudit: 'د تایم‌شېټ پلټنیز تاریخ',
    noTimeLogs: 'تر اوسه د دې دندې لپاره وخت نه دی ثبت شوی.'
  },
  timeCorrection: {
    title: 'د وخت ثبت سمول',
    description: 'ساعتونه بدل کړئ یا دا ثبت بېرته وګرځوئ. دلیل اړین دی.',
    correct: 'اصلاح خوندي کړئ',
    reverse: 'ثبت بېرته وګرځوئ',
    reversed: 'بېرته وګرځول شو'
  },
  hours: {
    title: 'د دندې ساعتونه ثبتول',
    description: 'کار شوي ساعتونه د اصلي ساعتونو مجموعې ته زیات کړئ.',
    current: 'اوسني ثبت شوي ساعتونه: {hours}',
    notesOptional: 'د ترسره شوي کار په اړه اختیاري یادښت.'
  },
  kanban: {
    zeroHoursConfirm: 'دا دنده ثبت شوي ساعتونه نه لري. بیا هم یې ولېږدوو؟ د لومړنیو ساعتونو د ثبتولو لپاره لغوه وټاکئ.',
    subtasks: 'له {total} څخه {completed} فرعي دندې بشپړې شوې'
  },
  collaboration: {
    subtasks: 'فرعي دندې',
    newSubtask: 'نوې فرعي دنده',
    childSubtask: 'تو در تو فرعي دنده',
    addChild: 'تو در تو فرعي دنده زیاتول',
    editSubtask: 'فرعي دنده سمول',
    deleteSubtask: 'فرعي دنده ړنګول',
    deleteSubtaskConfirm: '«{name}» او د هغې ټولې تو در تو فرعي دندې ړنګې شي؟',
    noSubtasks: 'تر اوسه فرعي دنده نشته.',
    progress: '{completed}/{total} بشپړې شوې',
    attachments: 'ضمیمې او لینکونه',
    replaceAttachment: 'بدلول',
    removeAttachment: 'لرې کول',
    removeAttachmentConfirm: 'ضمیمه «{name}» لرې شي؟',
    dropFiles: 'انځورونه یا PDF دلته راکش کړئ',
    noAttachments: 'تر اوسه ضمیمه نشته.',
    linkName: 'د لینک نوم',
    linkUrl: 'Figma یا بهرنی URL',
    comments: 'بحث',
    noComments: 'تر اوسه تبصره نشته.',
    editComment: 'تبصره سمول',
    deleteComment: 'تبصره ړنګول',
    deleteCommentConfirm: 'دا تبصره ړنګه شي؟ دا کړنه بېرته نه راګرځي.',
    activity: 'فعالیت',
    taskCreated: 'دنده جوړه شوه',
    taskUpdated: 'دنده تازه شوه',
    timeLogged: 'ثبت شول',
    commentAdded: 'تبصره زیاته شوه',
    commentPlaceholder: 'تبصره ولیکئ؛ د ټیم غړي د یادولو لپاره @ ولیکئ',
    uploadFailed: 'ضمیمه پورته نه شوه.',
    uploadInvalid: 'تر ۴ MB پورې انځور یا PDF وکاروئ.'
  },
  common: {
    unassigned: 'نه دی ټاکل شوی',
    noProject: 'پروژه نشته',
    optional: 'اختیاري',
    noDueDate: 'وروستۍ نېټه نشته',
    overdue: 'ځنډېدلی',
    completed: 'بشپړ شوی',
    of: 'له',
    rowsPerPage: 'په هر مخ کې ردیفونه:',
    loading: 'پورته کېږي...',
    scopeCompleted: '۱۰۰٪ ساحه بشپړه شوه',
    hoursSaved: '{hours}ساعتونه ثبت شول',
    hoursOver: 'له اټکل څخه {hours}ساعتونه زیات',
    noNotes: 'یادښت نشته',
    notAvailable: '—'
  },
  empty: {
    title: 'دنده ونه موندل شوه',
    description: 'یوه دنده جوړه کړئ یا اوسنۍ لټون او فلټرونه بدل کړئ.',
    column: 'په دې حالت کې دنده نشته.'
  },
  delete: { title: 'دنده ړنګول', description: 'دنده {name} ړنګه شي؟ دا کړنه بېرته نه راګرځي.' },
  validation: {
    required: 'دا ډګر اړین دی.',
    titleTooLong: 'سرلیک باید له ۱۹۱ تورو زیات نه وي.',
    numberInvalid: 'یو سم غیرمنفي شمېر ولیکئ.',
    positiveInvalid: 'له صفر لوی شمېر ولیکئ.',
    dateInvalid: 'یوه سمه نېټه ولیکئ.',
    invalidRelation: 'یو یا څو ټاکل شوي ریکارډونه سم نه دي.',
    dueDateBeforeCreated: 'وروستۍ نېټه د نن یا د دندې د جوړېدو له نېټې مخکې نه شي کېدای.',
    workDateInvalid: 'د کار نېټه باید د دندې د جوړېدو او نن ترمنځ وي.',
    notesTooLong: 'یادښت باید له ۲٬۰۰۰ تورو زیات نه وي.',
    subtaskInvalid: 'د فرعي دندې سم سرلیک ولیکئ.',
    attachmentInvalid: 'یوه سمه ضمیمه یا HTTPS لینک ولیکئ.',
    commentInvalid: 'تبصره اړینه ده او باید له ۵٬۰۰۰ تورو زیاته نه وي.'
  },
  messages: {
    unauthenticated: 'ننوتل اړین دي.',
    forbidden: 'تاسو د دې کړنې اجازه نه لرئ.',
    staffProfileRequired: 'ستاسو حساب د کارکوونکي له پروفایل سره تړلی نه دی.',
    projectRequiredForHours: 'د دندې ساعتونو له ثبتولو مخکې یوه پروژه وټاکئ.',
    loadFailed: 'دندې پورته نه شوې.',
    optionsLoadFailed: 'د دندې ټاکنې پورته نه شوې.',
    detailLoadFailed: 'د دندې جزییات پورته نه شول.',
    notFound: 'دنده ونه موندل شوه.',
    created: 'دنده په بریالیتوب جوړه شوه.',
    updated: 'دنده په بریالیتوب تازه شوه.',
    deleted: 'دنده په بریالیتوب ړنګه شوه.',
    statusUpdated: 'د دندې حالت په بریالیتوب تازه شو.',
    assigneesUpdated: 'د دندې مسئولین په بریالیتوب تازه شول.',
    hoursLogged: 'ساعتونه په بریالیتوب ثبت شول.',
    timesheetAttached: 'د تایم‌شېټ ریکارډ دندې ته وتړل شو.',
    timesheetApprovalRequired: 'یوازې تایید شوي تایم‌شېټونه دندو ته تړل کېدای شي.',
    projectCompleted: 'دا پروژه بشپړه ده او تایم‌شېټونه یې تړل شوي دي.',
    taskCompleted: 'بشپړې دندې نور د وخت ثبتول نه مني.',
    subtaskAdded: 'فرعي دنده زیاته شوه.',
    subtaskUpdated: 'فرعي دنده تازه شوه.',
    subtaskDeleted: 'فرعي دنده ړنګه شوه.',
    attachmentAdded: 'ضمیمه زیاته شوه.',
    attachmentUpdated: 'ضمیمه بدله شوه.',
    attachmentDeleted: 'ضمیمه لرې شوه.',
    commentAdded: 'تبصره واستول شوه.',
    commentUpdated: 'تبصره تازه شوه.',
    commentDeleted: 'تبصره ړنګه شوه.',
    operationFailed: 'کړنه بشپړه نه شوه.'
  }
}

translations.fa = fa
translations.ps = ps

Object.assign(fa.actions, { reopenTask: '\u0628\u0627\u0632\u06af\u0634\u0627\u06cc\u06cc \u0648\u0638\u06cc\u0641\u0647' })
Object.assign(fa.common, { noEstimate: '\u0628\u062f\u0648\u0646 \u0628\u0631\u0622\u0648\u0631\u062f' })
Object.assign(fa.validation, {
  projectScopeRequired: '\u0628\u0631\u0627\u06cc \u0627\u06cc\u062c\u0627\u062f \u06cc\u0627 \u062c\u0627\u0628\u062c\u0627\u06cc\u06cc \u0648\u0638\u06cc\u0641\u0647 \u062f\u0631 \u0627\u06cc\u0646 \u067e\u0631\u0648\u0698\u0647\u060c \u0628\u0627\u06cc\u062f \u0639\u0636\u0648 \u06cc\u0627 \u0645\u062f\u06cc\u0631 \u067e\u0631\u0648\u0698\u0647 \u0628\u0627\u0634\u06cc\u062f.',
  todoStatusUnavailable: '\u0648\u0636\u0639\u06cc\u062a \u00ab\u0628\u0631\u0627\u06cc \u0627\u0646\u062c\u0627\u0645\u00bb \u0648\u0638\u06cc\u0641\u0647 \u0628\u0627\u06cc\u062f \u0641\u0639\u0627\u0644 \u0648 \u067e\u06cc\u06a9\u0631\u0628\u0646\u062f\u06cc \u0634\u062f\u0647 \u0628\u0627\u0634\u062f.',
  invalidStatusTransition: '\u0648\u0638\u06cc\u0641\u0647 \u0627\u0632 \u0648\u0636\u0639\u06cc\u062a \u0641\u0639\u0644\u06cc \u0628\u0647 \u0627\u06cc\u0646 \u0648\u0636\u0639\u06cc\u062a \u0646\u0645\u06cc\u200c\u0631\u0648\u062f.',
  reopenReasonRequired: '\u062f\u0644\u06cc\u0644 \u0628\u0627\u0632\u06af\u0634\u0627\u06cc\u06cc \u0648\u0638\u06cc\u0641\u0647 \u0627\u0644\u0632\u0627\u0645\u06cc \u0627\u0633\u062a.',
  unfinishedSubtasksOverrideRequired: '\u0647\u0645\u0647 \u0648\u0638\u0627\u06cc\u0641 \u0641\u0631\u0639\u06cc \u0631\u0627 \u062a\u06a9\u0645\u06cc\u0644 \u06a9\u0646\u06cc\u062f \u06cc\u0627 \u0628\u0631\u0627\u06cc \u062a\u06a9\u0645\u06cc\u0644 \u0627\u06cc\u0646 \u0648\u0638\u06cc\u0641\u0647 \u062f\u0644\u06cc\u0644 \u0628\u062f\u0647\u06cc\u062f.',
  taskTimeAccessRequired: '\u062a\u0646\u0647\u0627 \u0645\u0633\u0626\u0648\u0644 \u0648\u0638\u06cc\u0641\u0647\u060c \u0639\u0636\u0648 \u067e\u0631\u0648\u0698\u0647 \u06cc\u0627 \u0645\u062f\u06cc\u0631 \u067e\u0631\u0648\u0698\u0647 \u0645\u06cc\u200c\u062a\u0648\u0627\u0646\u062f \u0633\u0627\u0639\u062a \u0648\u0638\u06cc\u0641\u0647 \u0631\u0627 \u062b\u0628\u062a \u06a9\u0646\u062f.',
  taskTimeStaffNotAssigned: '\u06a9\u0627\u0631\u0645\u0646\u062f \u062d\u0627\u0636\u0631\u06cc \u0628\u0627\u06cc\u062f \u0628\u0647 \u0627\u06cc\u0646 \u0648\u0638\u06cc\u0641\u0647 \u062a\u0639\u06cc\u06cc\u0646 \u0634\u062f\u0647 \u0628\u0627\u0634\u062f.',
  duplicateTimeSource: '\u062b\u0628\u062a \u0645\u0633\u062a\u0642\u06cc\u0645 \u0648\u0642\u062a \u0648 \u062d\u0627\u0636\u0631\u06cc \u0646\u0645\u06cc\u200c\u062a\u0648\u0627\u0646\u0646\u062f \u0628\u0631\u0627\u06cc \u06cc\u06a9 \u06a9\u0627\u0631\u0645\u0646\u062f\u060c \u0648\u0638\u06cc\u0641\u0647 \u0648 \u062a\u0627\u0631\u06cc\u062e \u0647\u0631 \u062f\u0648 \u062b\u0628\u062a \u0634\u0648\u0646\u062f.'
})
Object.assign(fa.messages, {
  subtasksLocked: '\u067e\u0633 \u0627\u0632 \u062a\u06a9\u0645\u06cc\u0644\u060c \u0644\u063a\u0648 \u06cc\u0627 \u0628\u0627\u06cc\u06af\u0627\u0646\u06cc \u0648\u0638\u06cc\u0641\u0647\u060c \u0648\u0638\u0627\u06cc\u0641 \u0641\u0631\u0639\u06cc \u0642\u0627\u0628\u0644 \u062a\u063a\u06cc\u06cc\u0631 \u0646\u06cc\u0633\u062a\u0646\u062f.',
  reopened: '\u0648\u0638\u06cc\u0641\u0647 \u0628\u0647 \u062d\u0627\u0644\u062a \u00ab\u0628\u0631\u0627\u06cc \u0627\u0646\u062c\u0627\u0645\u00bb \u0628\u0627\u0632\u06af\u0634\u0627\u06cc\u06cc \u0634\u062f.'
})
fa.reopen = { title: '\u0628\u0627\u0632\u06af\u0634\u0627\u06cc\u06cc \u0648\u0638\u06cc\u0641\u0647', description: '\u0648\u0638\u06cc\u0641\u0647 \u00ab{task}\u00bb \u0628\u0647 \u062d\u0627\u0644\u062a \u0628\u0631\u0627\u06cc \u0627\u0646\u062c\u0627\u0645 \u0628\u0627\u0632 \u0645\u06cc\u200c\u06af\u0631\u062f\u062f. \u0628\u0631\u0627\u06cc \u0633\u0627\u0628\u0642\u0647 \u0628\u0631\u0631\u0633\u06cc \u062f\u0644\u06cc\u0644 \u0631\u0627 \u0648\u0627\u0631\u062f \u06a9\u0646\u06cc\u062f.', thisTask: '\u0627\u06cc\u0646 \u0648\u0638\u06cc\u0641\u0647', reasonLabel: '\u062f\u0644\u06cc\u0644 \u0628\u0627\u0632\u06af\u0634\u0627\u06cc\u06cc', reasonPlaceholder: '\u062f\u0644\u06cc\u0644 \u0628\u0627\u0632\u06af\u0634\u0627\u06cc\u06cc \u0648\u0638\u06cc\u0641\u0647 \u0631\u0627 \u062a\u0648\u0636\u06cc\u062d \u062f\u0647\u06cc\u062f', reasonHelp: '\u0627\u06cc\u0646 \u062f\u0644\u06cc\u0644 \u062f\u0631 \u06af\u0632\u0627\u0631\u0634 \u0628\u0631\u0631\u0633\u06cc \u0630\u062e\u06cc\u0631\u0647 \u0645\u06cc\u200c\u0634\u0648\u062f.', reasonRequired: '\u062f\u0644\u06cc\u0644 \u0627\u0644\u0632\u0627\u0645\u06cc \u0627\u0633\u062a.', confirm: '\u0628\u0627\u0632\u06af\u0634\u0627\u06cc\u06cc \u0648\u0638\u06cc\u0641\u0647', processing: '\u062f\u0631 \u062d\u0627\u0644 \u0628\u0627\u0632\u06af\u0634\u0627\u06cc\u06cc...' }
fa.completionOverride = { title: '\u062a\u06a9\u0645\u06cc\u0644 \u0628\u0627 \u0648\u0638\u0627\u06cc\u0641 \u0641\u0631\u0639\u06cc \u0628\u0627\u0632', description: '\u0648\u0638\u06cc\u0641\u0647 \u00ab{task}\u00bb \u0647\u0646\u0648\u0632 \u0648\u0638\u0627\u06cc\u0641 \u0641\u0631\u0639\u06cc \u0646\u0627\u062a\u0645\u0627\u0645 \u062f\u0627\u0631\u062f. \u062f\u0644\u06cc\u0644 \u062a\u06a9\u0645\u06cc\u0644 \u0631\u0627 \u0648\u0627\u0631\u062f \u06a9\u0646\u06cc\u062f.', thisTask: '\u0627\u06cc\u0646 \u0648\u0638\u06cc\u0641\u0647', reasonLabel: '\u062f\u0644\u06cc\u0644 \u0627\u0633\u062a\u062b\u0646\u0627', reasonPlaceholder: '\u062f\u0644\u06cc\u0644 \u062a\u06a9\u0645\u06cc\u0644 \u067e\u06cc\u0634 \u0627\u0632 \u0627\u062a\u0645\u0627\u0645 \u0647\u0645\u0647 \u0648\u0638\u0627\u06cc\u0641 \u0641\u0631\u0639\u06cc', reasonHelp: '\u0627\u06cc\u0646 \u0627\u0633\u062a\u062b\u0646\u0627 \u062f\u0631 \u06af\u0632\u0627\u0631\u0634 \u0628\u0631\u0631\u0633\u06cc \u0630\u062e\u06cc\u0631\u0647 \u0645\u06cc\u200c\u0634\u0648\u062f.', reasonRequired: '\u062f\u0644\u06cc\u0644 \u0627\u0644\u0632\u0627\u0645\u06cc \u0627\u0633\u062a.', confirm: '\u062a\u06a9\u0645\u06cc\u0644 \u0648\u0638\u06cc\u0641\u0647', processing: '\u062f\u0631 \u062d\u0627\u0644 \u062a\u06a9\u0645\u06cc\u0644...' }

Object.assign(ps.actions, { reopenTask: '\u062f \u062f\u0646\u062f\u06d0 \u0628\u064a\u0627 \u067e\u064a\u0644\u0648\u0644' })
Object.assign(ps.common, { noEstimate: '\u0627\u067c\u06a9\u0644 \u0646\u0634\u062a\u0647' })
Object.assign(ps.validation, {
  projectScopeRequired: '\u062f\u06d0 \u067e\u0631\u0648\u0698\u06d0 \u062f\u0646\u0646\u0647 \u062f\u0646\u062f\u0647 \u062f \u062c\u0648\u0693\u0648\u0644\u0648 \u064a\u0627 \u0644\u06d0\u0696\u062f\u0648\u0644\u0648 \u0644\u067e\u0627\u0631\u0647 \u0628\u0627\u064a\u062f \u062f \u067e\u0631\u0648\u0698\u06d0 \u063a\u0693\u06cc \u064a\u0627 \u0645\u062f\u064a\u0631 \u0648\u0633\u0626.',
  todoStatusUnavailable: '\u062f \u00ab\u062f \u062a\u0631\u0633\u0631\u0647 \u06a9\u0648\u0644\u0648\u00bb \u062f\u0646\u062f\u06d0 \u062d\u0627\u0644\u062a \u0628\u0627\u064a\u062f \u0641\u0639\u0627\u0644 \u0627\u0648 \u062a\u0646\u0638\u064a\u0645 \u0634\u0648\u06cc \u0648\u064a.',
  invalidStatusTransition: '\u062f\u0627 \u062f\u0646\u062f\u0647 \u0644\u0647 \u0627\u0648\u0633\u0646\u064a \u062d\u0627\u0644\u062a \u0685\u062e\u0647 \u062f\u06d0 \u062d\u0627\u0644\u062a \u062a\u0647 \u0646\u0647 \u0634\u064a \u0644\u064a\u0696\u062f\u06d0\u062f\u0627\u06cc.',
  reopenReasonRequired: '\u062f \u062f\u0646\u062f\u06d0 \u062f \u0628\u064a\u0627 \u067e\u064a\u0644\u0648\u0644\u0648 \u062f\u0644\u064a\u0644 \u0627\u0693\u064a\u0646 \u062f\u06cc.',
  unfinishedSubtasksOverrideRequired: '\u067c\u0648\u0644\u06d0 \u0641\u0631\u0639\u064a \u062f\u0646\u062f\u06d0 \u0628\u0634\u067e\u0693\u06d0 \u06a9\u0693\u0626 \u064a\u0627 \u062f \u0627\u0633\u062a\u062b\u0646\u0627 \u0644\u067e\u0627\u0631\u0647 \u062f\u0644\u064a\u0644 \u0648\u0631\u06a9\u0693\u0626.',
  taskTimeAccessRequired: '\u064a\u0648\u0627\u0632\u06d0 \u062f\u0646\u062f\u06d0 \u0645\u0633\u0626\u0648\u0644\u060c \u062f \u067e\u0631\u0648\u0698\u06d0 \u063a\u0693\u06cc \u064a\u0627 \u0645\u062f\u064a\u0631 \u06a9\u0648\u0644\u0627\u06cc \u0634\u064a \u062f \u062f\u0646\u062f\u06d0 \u0648\u062e\u062a \u062b\u0628\u062a \u06a9\u0693\u064a.',
  taskTimeStaffNotAssigned: '\u062f \u062a\u0627\u06cc\u0645\u0634\u06cc\u067c \u06a9\u0627\u0631\u06a9\u0648\u0648\u0646\u06a9\u06cc \u0628\u0627\u064a\u062f \u062f\u06d0 \u062f\u0646\u062f\u06d0 \u062a\u0647 \u067c\u0627\u06a9\u0644 \u0634\u0648\u06cc \u0648\u064a.',
  duplicateTimeSource: '\u0645\u0633\u062a\u0642\u064a\u0645 \u0648\u062e\u062a \u062b\u0628\u062a \u0627\u0648 \u062f \u062d\u0627\u0636\u0631\u06cd \u067c\u0627\u06cc\u0645\u0634\u06cc\u067c \u062f \u0647\u0645\u062f\u06d0 \u06a9\u0627\u0631\u06a9\u0648\u0648\u0646\u06a9\u064a\u060c \u062f\u0646\u062f\u06d0 \u0627\u0648 \u0646\u06d0\u067c\u06d0 \u0644\u067e\u0627\u0631\u0647 \u0646\u0647 \u0634\u064a \u06cc\u0648\u069a\u0627\u06cc \u062b\u0628\u062a\u06d0\u062f\u0627\u06cc.'
})
Object.assign(ps.messages, { subtasksLocked: '\u062f \u0628\u0634\u067e\u0693\u06d0 \u0634\u0648\u064a\u060c \u0644\u063a\u0648\u0647 \u0634\u0648\u064a \u064a\u0627 \u0627\u0631\u0634\u064a\u0641 \u0634\u0648\u064a \u062f\u0646\u062f\u06d0 \u0641\u0631\u0639\u064a \u062f\u0646\u062f\u06d0 \u0646\u0634\u064a \u0628\u062f\u0644\u064a\u062f\u0627\u06cc.', reopened: '\u062f\u0646\u062f\u0647 \u062f \u062a\u0631\u0633\u0631\u0647 \u06a9\u0648\u0644\u0648 \u062d\u0627\u0644\u062a \u062a\u0647 \u0628\u064a\u0627 \u067e\u064a\u0644\u0647 \u0634\u0648\u0647.' })
ps.reopen = { title: '\u062f \u062f\u0646\u062f\u06d0 \u0628\u064a\u0627 \u067e\u064a\u0644\u0648\u0644', description: '\u062f\u0646\u062f\u0647 \u00ab{task}\u00bb \u062f \u062a\u0631\u0633\u0631\u0647 \u06a9\u0648\u0644\u0648 \u062d\u0627\u0644\u062a \u062a\u0647 \u0628\u064a\u0627 \u0633\u062a\u0646\u064a\u0696\u0626. \u062f \u062a\u0641\u062a\u06cc\u0634 \u0644\u067e\u0627\u0631\u0647 \u062f\u0644\u064a\u0644 \u0648\u0644\u064a\u06a9\u0626.', thisTask: '\u062f\u0627 \u062f\u0646\u062f\u0647', reasonLabel: '\u062f \u0628\u064a\u0627 \u067e\u064a\u0644\u0648\u0644\u0648 \u062f\u0644\u064a\u0644', reasonPlaceholder: '\u0648\u0644\u064a \u0628\u0627\u064a\u062f \u062f\u0646\u062f\u0647 \u0628\u064a\u0627 \u067e\u064a\u0644\u0647 \u0634\u064a\u061f', reasonHelp: '\u062f\u0627 \u062f\u0644\u064a\u0644 \u062f \u062a\u0641\u062a\u064a\u0634 \u067e\u0647 \u0633\u0646\u062f \u06a9\u06d0 \u0633\u0627\u062a\u0644 \u06a9\u06cc\u0696\u064a.', reasonRequired: '\u062f\u0644\u064a\u0644 \u0627\u0693\u064a\u0646 \u062f\u06cc.', confirm: '\u062f \u062f\u0646\u062f\u06d0 \u0628\u064a\u0627 \u067e\u064a\u0644\u0648\u0644', processing: '\u062f \u0628\u064a\u0627 \u067e\u064a\u0644\u0648\u0644\u0648 \u067e\u0647 \u062d\u0627\u0644 \u06a9\u06d0...' }
ps.completionOverride = { title: '\u062f \u062a\u0631\u0633\u0631\u0647 \u0646\u0627\u062a\u0645\u0627\u0645\u0648 \u0641\u0631\u0639\u064a \u062f\u0646\u062f\u0648 \u0633\u0631\u0647 \u0628\u0634\u067e\u0693\u0648\u0644', description: '\u062f\u0646\u062f\u0647 \u00ab{task}\u00bb \u0644\u0627 \u0647\u0645 \u0646\u0627\u062a\u0645\u0627\u0645\u06d0 \u0641\u0631\u0639\u064a \u062f\u0646\u062f\u06d0 \u0644\u0631\u064a. \u062f \u0627\u0633\u062a\u062b\u0646\u0627 \u062f\u0644\u064a\u0644 \u0648\u0644\u064a\u06a9\u0626.', thisTask: '\u062f\u0627 \u062f\u0646\u062f\u0647', reasonLabel: '\u062f \u0627\u0633\u062a\u062b\u0646\u0627 \u062f\u0644\u064a\u0644', reasonPlaceholder: '\u0648\u0644\u064a \u0644\u0647 \u0647\u0631\u0648 \u0641\u0631\u0639\u064a \u062f\u0646\u062f\u0648 \u062a\u0631 \u0628\u0634\u067e\u0693\u06d0\u062f\u0648 \u0645\u062e\u06a9\u06d0 \u0628\u0634\u067e\u0693\u0648\u0644 \u0627\u0693\u064a\u0646 \u062f\u06cc', reasonHelp: '\u062f\u0627 \u0627\u0633\u062a\u062b\u0646\u0627 \u062f \u062a\u0641\u062a\u064a\u0634 \u067e\u0647 \u0633\u0646\u062f \u06a9\u06d0 \u0633\u0627\u062a\u0644 \u06a9\u06cc\u0696\u064a.', reasonRequired: '\u062f \u0627\u0633\u062a\u062b\u0646\u0627 \u062f\u0644\u064a\u0644 \u0627\u0693\u064a\u0646 \u062f\u06cc.', confirm: '\u062f\u0646\u062f\u0647 \u0628\u0634\u067e\u0693\u0647 \u06a9\u0693\u0626', processing: '\u062f \u0628\u0634\u067e\u0693\u0648\u0644\u0648 \u067e\u0647 \u062d\u0627\u0644 \u06a9\u06d0...' }

const mergeDictionary = (base, override) =>
  Object.fromEntries(
    Object.entries(base).map(([key, value]) => [
      key,
      value && typeof value === 'object' && !Array.isArray(value)
        ? mergeDictionary(value, override?.[key] || {})
        : override?.[key] ?? value
    ])
  )

export const getTasksDictionary = locale =>
  locale === 'en' ? translations.en : mergeDictionary(translations.en, translations[locale] || {})
