import { getServerSession } from 'next-auth'

import { getTasksDictionary } from '@/data/dictionaries/tasks'
import { authOptions } from '@/libs/auth'
import { hasAnyPermission } from '@/utils/rbac'
import TasksView from '@/views/tasks/TasksView'

const TasksPage = async props => {
  const { lang } = await props.params
  const session = await getServerSession(authOptions)

  return (
    <TasksView
      locale={lang}
      dictionary={getTasksDictionary(lang)}
      canCreate={hasAnyPermission(session, ['tasks:create'])}
      canUpdate={hasAnyPermission(session, ['tasks:update'])}
      canChangeStatus={hasAnyPermission(session, ['tasks:change_status'])}
      canLogHours={hasAnyPermission(session, ['tasks:log_hours'])}
      canDelete={hasAnyPermission(session, ['tasks:delete'])}
      canCorrectTimeLogs={hasAnyPermission(session, ['tasks_time_logs:correct'])}
      canReassignHistory={hasAnyPermission(session, ['tasks:reassign_history'])}
      detailPermissions={{
        subtasks: hasAnyPermission(session, ['tasks_subtasks:read']),
        attachments: hasAnyPermission(session, ['tasks_attachments:read']),
        comments: hasAnyPermission(session, ['tasks_comments:read'])
      }}
      collaborationPermissions={{
        subtasks: hasAnyPermission(session, ['tasks_subtasks:manage']),
        attachments: hasAnyPermission(session, ['tasks_attachments:manage']),
        comments: hasAnyPermission(session, ['tasks_comments:manage'])
      }}
    />
  )
}

export default TasksPage
