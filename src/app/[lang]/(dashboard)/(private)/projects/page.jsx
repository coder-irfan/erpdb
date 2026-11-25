import { getServerSession } from 'next-auth'

import { getProjectsDictionary } from '@/data/dictionaries/projects'
import { getTasksDictionary } from '@/data/dictionaries/tasks'
import { authOptions } from '@/libs/auth'
import { hasAnyPermission } from '@/utils/rbac'
import ProjectsView from '@/views/projects/ProjectsView'

const ProjectsPage = async props => {
  const { lang } = await props.params
  const session = await getServerSession(authOptions)

  return (
    <ProjectsView
      locale={lang}
      dictionary={getProjectsDictionary(lang)}
      taskDictionary={getTasksDictionary(lang)}
      canCreate={hasAnyPermission(session, ['projects:create'])}
      canUpdate={hasAnyPermission(session, ['projects:update'])}
      canChangeStatus={hasAnyPermission(session, ['projects:change_status'])}
      canDelete={hasAnyPermission(session, ['projects:delete'])}
      canManageMembers={hasAnyPermission(session, ['projects_members:manage'])}
      canManageContract={hasAnyPermission(session, ['projects_contracts:manage'])}
      canManageCommissions={hasAnyPermission(session, ['projects_commissions:manage'])}
      canApproveCommissions={hasAnyPermission(session, ['projects_commissions:approve'])}
      canAttachTimesheet={hasAnyPermission(session, ['projects_timesheets:attach'])}
      canViewBudget={hasAnyPermission(session, ['projects_budget:read'])}
      detailPermissions={{
        members: hasAnyPermission(session, ['projects_members:read']),
        tasks: hasAnyPermission(session, ['projects_tasks:read']),
        contract: hasAnyPermission(session, ['projects_contracts:read']),
        timesheets: hasAnyPermission(session, ['projects_timesheets:read']),
        finances: hasAnyPermission(session, [
          'projects_finance:read',
          'projects_financials:read',
          'projects_income:read',
          'projects_expenses:read',
          'projects_receivables:read',
          'projects_profitability:read'
        ]),
        commissions: hasAnyPermission(session, ['projects_commissions:read'])
      }}
      taskPermissions={{
        canCreate: hasAnyPermission(session, ['tasks:create']),
        canUpdate: hasAnyPermission(session, ['tasks:update']),
        canChangeStatus: hasAnyPermission(session, ['tasks:change_status']),
        canLogHours: hasAnyPermission(session, ['tasks:log_hours']),
        canDelete: hasAnyPermission(session, ['tasks:delete']),
        canCorrectTimeLogs: hasAnyPermission(session, ['tasks_time_logs:correct']),
        canReassignHistory: hasAnyPermission(session, ['tasks:reassign_history']),
        detailPermissions: {
          subtasks: hasAnyPermission(session, ['tasks_subtasks:read']),
          attachments: hasAnyPermission(session, ['tasks_attachments:read']),
          comments: hasAnyPermission(session, ['tasks_comments:read'])
        },
        collaborationPermissions: {
          subtasks: hasAnyPermission(session, ['tasks_subtasks:manage']),
          attachments: hasAnyPermission(session, ['tasks_attachments:manage']),
          comments: hasAnyPermission(session, ['tasks_comments:manage'])
        }
      }}
    />
  )
}

export default ProjectsPage
