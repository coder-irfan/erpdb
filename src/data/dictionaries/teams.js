const translations = {
  en: {
    title: 'Teams',
    actions: { add: 'New Team', view: 'View details', edit: 'Edit Team', archive: 'Archive', restore: 'Restore', delete: 'Delete', save: 'Save Changes', create: 'Create Team', close: 'Close' },
    fields: { name: 'Team Name', lead: 'Team Lead', members: 'Members', description: 'Description', status: 'Status' },
    table: { team: 'Team', lead: 'Team Lead', members: 'Members', status: 'Status', actions: 'Actions' },
    status: { active: 'Active', archived: 'Archived' },
    form: { addTitle: 'Create Team', editTitle: 'Edit Team', help: 'The team lead can assign work only to this team on attached projects.' },
    empty: { title: 'No teams yet', description: 'Create a team to organize staff and delegate project work.' },
    validation: { required: 'This field is required.', nameTooLong: 'Team name must not exceed 191 characters.', leadRequired: 'Choose an active team lead.', invalidMembers: 'Choose active staff members only.', duplicateName: 'A team with this name already exists.' },
    detail: { title: 'Team details', attachedProjects: 'Attached projects', createdAt: 'Created' },
    confirmation: { deleteTitle: 'Delete team?', deleteDescription: 'This permanently deletes {name}. This cannot be undone.', deleteConfirm: 'Delete team' },
    messages: { unauthenticated: 'Authentication is required.', forbidden: 'You do not have permission for this action.', loadFailed: 'Teams could not be loaded.', created: 'Team created successfully.', updated: 'Team updated successfully.', archived: 'Team archived successfully.', restored: 'Team restored successfully.', deleted: 'Team deleted successfully.', deleteInUse: 'This team is attached to one or more projects and cannot be deleted. Archive it instead.', operationFailed: 'The operation could not be completed.' }
  },
  fa: {
    title: 'تیم‌ها',
    actions: { add: 'تیم جدید', edit: 'ویرایش تیم', archive: 'بایگانی', restore: 'فعال‌سازی', save: 'ذخیره تغییرات', create: 'ایجاد تیم', close: 'بستن' },
    fields: { name: 'نام تیم', lead: 'مسئول تیم', members: 'اعضا', description: 'توضیحات', status: 'وضعیت' },
    table: { team: 'تیم', lead: 'مسئول تیم', members: 'اعضا', status: 'وضعیت', actions: 'عملیات' },
    status: { active: 'فعال', archived: 'بایگانی‌شده' },
    form: { addTitle: 'ایجاد تیم', editTitle: 'ویرایش تیم', help: 'مسئول تیم تنها می‌تواند در پروژه‌های مربوط، کار را به اعضای همین تیم واگذار کند.' },
    empty: { title: 'هنوز تیمی نیست', description: 'برای سازمان‌دهی کارمندان و واگذاری کار پروژه، تیم ایجاد کنید.' },
    validation: { required: 'این فیلد ضروری است.', nameTooLong: 'نام تیم نباید بیشتر از ۱۹۱ حرف باشد.', leadRequired: 'یک مسئول فعال انتخاب کنید.', invalidMembers: 'تنها کارمندان فعال را انتخاب کنید.', duplicateName: 'تیمی با این نام وجود دارد.' },
    messages: { unauthenticated: 'ورود به سیستم ضروری است.', forbidden: 'اجازه انجام این کار را ندارید.', loadFailed: 'تیم‌ها بارگذاری نشدند.', created: 'تیم با موفقیت ایجاد شد.', updated: 'تیم با موفقیت ویرایش شد.', archived: 'تیم بایگانی شد.', restored: 'تیم فعال شد.', operationFailed: 'عملیات انجام نشد.' }
  },
  ps: {
    title: 'ټیمونه',
    actions: { add: 'نوی ټیم', edit: 'د ټیم سمون', archive: 'آرشیف', restore: 'بیا فعالول', save: 'بدلونونه خوندي کړئ', create: 'ټیم جوړ کړئ', close: 'بندول' },
    fields: { name: 'د ټیم نوم', lead: 'د ټیم مشر', members: 'غړي', description: 'تشریح', status: 'حالت' },
    table: { team: 'ټیم', lead: 'د ټیم مشر', members: 'غړي', status: 'حالت', actions: 'عملیات' },
    status: { active: 'فعال', archived: 'آرشیف شوی' },
    form: { addTitle: 'ټیم جوړ کړئ', editTitle: 'د ټیم سمون', help: 'د ټیم مشر یوازې په تړلو پروژو کې خپل ټیم ته کار سپارلی شي.' },
    empty: { title: 'تر اوسه ټیم نشته', description: 'د کارکوونکو د تنظیم او د پروژې کار سپارلو لپاره ټیم جوړ کړئ.' },
    validation: { required: 'دا برخه اړینه ده.', nameTooLong: 'د ټیم نوم باید له ۱۹۱ تورو اوږد نه وي.', leadRequired: 'یو فعال مشر وټاکئ.', invalidMembers: 'یوازې فعال کارکوونکي وټاکئ.', duplicateName: 'په دې نوم ټیم شته.' },
    messages: { unauthenticated: 'ننوتل اړین دي.', forbidden: 'تاسو د دې کار اجازه نه لرئ.', loadFailed: 'ټیمونه پورته نه شول.', created: 'ټیم په بریالیتوب جوړ شو.', updated: 'ټیم په بریالیتوب سم شو.', archived: 'ټیم آرشیف شو.', restored: 'ټیم بیا فعال شو.', operationFailed: 'عملیات بشپړ نه شو.' }
  }
}

export const getTeamsDictionary = locale => translations[locale] || translations.en
