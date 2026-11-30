export const LEAD_PIPELINE_TRANSITIONS = Object.freeze({
  NEW: Object.freeze(['CONTACTED', 'WON', 'LOST']),
  CONTACTED: Object.freeze(['PROPOSAL_SENT', 'WON', 'LOST']),
  PROPOSAL_SENT: Object.freeze(['WON', 'LOST']),
  WON: Object.freeze([]),
  LOST: Object.freeze([])
})

export const CLOSED_LEAD_STATUSES = Object.freeze(['WON', 'LOST'])

export const canTransitionLead = (fromStatus, toStatus) =>
  LEAD_PIPELINE_TRANSITIONS[String(fromStatus || '').toUpperCase()]?.includes(String(toStatus || '').toUpperCase()) || false

export const canReopenLead = status => CLOSED_LEAD_STATUSES.includes(String(status || '').toUpperCase())
