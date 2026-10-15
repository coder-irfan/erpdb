'use client'

import { useId, useState } from 'react'

import Divider from '@mui/material/Divider'
import IconButton from '@mui/material/IconButton'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import Tooltip from '@mui/material/Tooltip'

import ConfirmationDeleteModal from '@/components/dialogs/ConfirmationDeleteModal'
import { getSharedDictionary } from '@/data/dictionaries/shared'

const EntityActionsMenu = ({
  actions = [],
  statusOptions = [],
  currentStatus,
  onStatusChange,
  statusDisabled = false,
  locale = 'en',
  changeStatusLabel,
  moreActionsLabel
}) => {
  const shared = getSharedDictionary(locale)
  const statusConfirmation = shared.confirmation.status
  const resolvedChangeStatusLabel = changeStatusLabel || shared.actions.changeStatus
  const resolvedMoreActionsLabel = moreActionsLabel || shared.actions.moreActions
  const menuId = useId()
  const [anchorEl, setAnchorEl] = useState(null)
  const [statusAnchorEl, setStatusAnchorEl] = useState(null)
  const [pendingStatus, setPendingStatus] = useState(null)
  const [pendingAction, setPendingAction] = useState(null)
  const [confirming, setConfirming] = useState(false)
  const [confirmationError, setConfirmationError] = useState('')

  const closeAll = () => {
    setStatusAnchorEl(null)
    setAnchorEl(null)
  }

  const visibleActions = actions.filter(Boolean)
  const hasStatuses = statusOptions.length > 0 && typeof onStatusChange === 'function'

  if (visibleActions.length === 0 && !hasStatuses) return null

  return (
    <>
      <Tooltip title={resolvedMoreActionsLabel}>
        <span>
          <IconButton
            aria-label={resolvedMoreActionsLabel}
            aria-controls={anchorEl ? menuId : undefined}
            aria-haspopup='menu'
            aria-expanded={anchorEl ? 'true' : undefined}
            onClick={event => {
              event.stopPropagation()
              setAnchorEl(event.currentTarget)
            }}
          >
            <i className='tabler-dots-vertical' />
          </IconButton>
        </span>
      </Tooltip>
      <Menu
        id={menuId}
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={closeAll}
        onClick={event => event.stopPropagation()}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        {visibleActions.map(action => (
          <MenuItem
            key={action.label}
            disabled={action.disabled}
            className={action.color === 'error' ? 'text-error' : action.color === 'secondary' ? 'text-secondary' : undefined}
            onClick={() => {
              closeAll()

              const requiresConfirmation = action.requiresConfirmation ??
                /tabler-(toggle|check|x|cash)/.test(action.icon || '')

              if (requiresConfirmation && !action.skipConfirmation) {
                setConfirmationError('')
                setPendingAction(action)
              }
              else action.onClick()
            }}
          >
            <i className={`${action.icon} mie-2 text-xl`} />
            {action.label}
          </MenuItem>
        ))}
        {visibleActions.length > 0 && hasStatuses && <Divider />}
        {hasStatuses && (
          <MenuItem
            disabled={statusDisabled}
            aria-haspopup='menu'
            aria-expanded={Boolean(statusAnchorEl)}
            onClick={event => setStatusAnchorEl(event.currentTarget)}
          >
            <i className='tabler-switch-horizontal mie-2 text-xl' />
            <span className='grow'>{resolvedChangeStatusLabel}</span>
            <i className='tabler-chevron-right mis-4 text-lg rtl:rotate-180' />
          </MenuItem>
        )}
      </Menu>
      <Menu
        anchorEl={statusAnchorEl}
        open={Boolean(statusAnchorEl)}
        onClose={() => setStatusAnchorEl(null)}
        onClick={event => event.stopPropagation()}
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
      >
        {statusOptions.map(status => (
          <MenuItem
            key={status.id || status.value}
            selected={(status.id || status.value) === currentStatus}
            disabled={(status.id || status.value) === currentStatus}
            onClick={() => {
              closeAll()

              if (status.skipConfirmation) onStatusChange(status.id || status.value)
              else {
                setConfirmationError('')
                setPendingStatus(status)
              }
            }}
          >
            <i
              className={`tabler-check mie-2 text-lg ${(status.id || status.value) === currentStatus ? 'visible' : 'invisible'}`}
            />
            {status.label}
          </MenuItem>
        ))}
      </Menu>
      <ConfirmationDeleteModal
        open={Boolean(pendingStatus || pendingAction)}
        title={statusConfirmation.title}
        message={statusConfirmation.message.replace('{status}', pendingStatus?.label || pendingAction?.label || '')}
        confirmText={statusConfirmation.confirm}
        cancelText={statusConfirmation.cancel}
        loading={confirming}
        error={confirmationError}
        onClose={() => {
          setConfirmationError('')
          setPendingStatus(null)
          setPendingAction(null)
        }}
        onConfirm={async () => {
          if (!pendingStatus && !pendingAction) return
          setConfirming(true)
          setConfirmationError('')

          try {
            const result = pendingStatus
              ? await onStatusChange(pendingStatus.id || pendingStatus.value)
              : await pendingAction.onClick()

            if (result === false || result?.success === false) {
              setConfirmationError(result?.error || shared.delete.operationFailed)

              return result
            }

            setPendingStatus(null)
            setPendingAction(null)

            return result
          } catch (error) {
            const message = error instanceof Error ? error.message : shared.delete.operationFailed

            setConfirmationError(message)

            return { success: false, error: message }
          } finally {
            setConfirming(false)
          }
        }}
      />
    </>
  )
}

export default EntityActionsMenu
