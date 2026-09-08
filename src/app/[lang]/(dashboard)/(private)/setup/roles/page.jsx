import { getServerSession } from 'next-auth'

import { getPermissionsGroupedByModule, getRolesWithPermissions } from '@/app/actions/roleActions'
import { getAvailableStaffForInvitation, getUsersWithRoles } from '@/app/actions/userActions'
import { authOptions } from '@/libs/auth'
import { getDictionary } from '@/utils/getDictionary'
import { hasAnyPermission } from '@/utils/rbac'
import RolesPermissionsView from '@/views/options/roles-permissions'

const RolesPermissionsPage = async props => {
  const { lang } = await props.params
  const dictionary = await getDictionary(lang)
  const session = await getServerSession(authOptions)
  const requestContext = { locale: lang }

  const capabilities = {
    rolesRead: hasAnyPermission(session, ['settings_roles:read']),
    rolesCreate: hasAnyPermission(session, ['settings_roles:create']),
    rolesUpdatePermissions: hasAnyPermission(session, ['settings_roles:update_permissions']),
    rolesChangeStatus: hasAnyPermission(session, ['settings_roles:change_status']),
    rolesDelete: hasAnyPermission(session, ['settings_roles:delete']),
    usersRead: hasAnyPermission(session, ['settings_users:read']),
    usersInvite: hasAnyPermission(session, ['settings_users:invite']),
    usersAssignRole: hasAnyPermission(session, ['settings_users:assign_role']),
    usersChangeStatus: hasAnyPermission(session, ['settings_users:change_status']),
    usersRevokeInvitation: hasAnyPermission(session, ['settings_users:revoke_invitation']),
    usersRemoveAccess: hasAnyPermission(session, ['settings_users:remove_access'])
  }

  const [rolesResult, permissionsResult, usersResult, staffResult] = await Promise.all([
    capabilities.rolesRead ? getRolesWithPermissions(requestContext) : Promise.resolve({ success: true, data: [] }),
    capabilities.rolesRead ? getPermissionsGroupedByModule(requestContext) : Promise.resolve({ success: true, data: [] }),
    capabilities.usersRead ? getUsersWithRoles(requestContext) : Promise.resolve({ success: true, data: [] }),
    capabilities.usersInvite ? getAvailableStaffForInvitation(requestContext) : Promise.resolve({ success: true, data: [] })
  ])

  const failedResult = [rolesResult, permissionsResult, usersResult, staffResult].find(result => !result.success)

  return (
    <RolesPermissionsView
      dictionary={dictionary.rolesPermissions}
      locale={lang}
      initialRoles={rolesResult.success ? rolesResult.data : []}
      permissionGroups={permissionsResult.success ? permissionsResult.data : []}
      initialUsers={usersResult.success ? usersResult.data : []}
      initialStaff={staffResult.success ? staffResult.data : []}
      initialError={failedResult?.error || null}
      capabilities={capabilities}
    />
  )
}

export default RolesPermissionsPage
