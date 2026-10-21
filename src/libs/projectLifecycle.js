export const PROJECT_TRANSITIONS = Object.freeze({
  PLANNING: Object.freeze(['IN_PROGRESS', 'CANCELLED']),
  IN_PROGRESS: Object.freeze(['ON_HOLD', 'COMPLETED', 'CANCELLED']),
  ON_HOLD: Object.freeze(['IN_PROGRESS', 'CANCELLED']),
  COMPLETED: Object.freeze([]),
  CANCELLED: Object.freeze([])
})

export const PROJECT_TERMINAL_STATUSES = Object.freeze(['COMPLETED', 'CANCELLED'])
export const PROJECT_OPERATIONAL_STATUSES = Object.freeze(['PLANNING', 'IN_PROGRESS', 'ON_HOLD'])

export const getProjectNextStatuses = status => PROJECT_TRANSITIONS[status] || []

export const canTransitionProjectStatus = (from, to) => getProjectNextStatuses(from).includes(to)

export const canReopenProject = status => PROJECT_TERMINAL_STATUSES.includes(status)
