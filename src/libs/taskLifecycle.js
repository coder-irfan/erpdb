export const TASK_TRANSITIONS = Object.freeze({
  TO_DO: Object.freeze(['IN_PROGRESS', 'CANCELLED']),
  TODO: Object.freeze(['IN_PROGRESS', 'CANCELLED']),
  IN_PROGRESS: Object.freeze(['REVIEW', 'CANCELLED']),
  ACTIVE: Object.freeze(['REVIEW', 'CANCELLED']),
  REVIEW: Object.freeze(['COMPLETED', 'CANCELLED']),
  COMPLETED: Object.freeze([]),
  CANCELLED: Object.freeze([]),
  ARCHIVED: Object.freeze([]),

  // Kept only to safely handle legacy records.
  DONE: Object.freeze([])
})

export const TASK_TERMINAL_STATUSES = Object.freeze(['COMPLETED', 'CANCELLED', 'ARCHIVED', 'DONE'])

export const getTaskNextStatuses = status => TASK_TRANSITIONS[status] || []

export const canTransitionTaskStatus = (fromStatus, toStatus) => getTaskNextStatuses(fromStatus).includes(toStatus)

export const canReopenTask = status => TASK_TERMINAL_STATUSES.includes(status)
