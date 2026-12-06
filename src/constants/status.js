export const REQUEST_STATUS = {
  draft: { label: 'Draft', tone: 'neutral' },
  submitted: { label: 'Submitted to NFA', tone: 'info' },
  needs_revision: { label: 'Needs revision', tone: 'warning' },
  approved: { label: 'Approved', tone: 'info' },
  scheduled: { label: 'Scheduled', tone: 'info' },
  received: { label: 'Received', tone: 'success' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
}

export const OPEN_REQUEST_STATUSES = ['draft', 'submitted', 'needs_revision', 'approved', 'scheduled']

export const DELIVERY_STATUS = {
  accepted: { label: 'Accepted', tone: 'success' },
  discrepancy: { label: 'On hold', tone: 'warning' },
  rejected: { label: 'Rejected', tone: 'danger' },
}

export const DISTRIBUTION_STATUS = {
  scheduled: { label: 'Scheduled', tone: 'neutral' },
  coordinated: { label: 'Coordinated', tone: 'info' },
  prepared: { label: 'Rice prepared', tone: 'info' },
  completed: { label: 'Completed', tone: 'success' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
}

export const OPEN_DISTRIBUTION_STATUSES = ['scheduled', 'coordinated', 'prepared']

export const MOVEMENT_TYPES = {
  opening: { label: 'Beginning inventory', tone: 'neutral' },
  delivery: { label: 'Delivery received', tone: 'success' },
  distribution: { label: 'Distributed', tone: 'info' },
  allocation: { label: 'Other allocation', tone: 'neutral' },
  spoilage: { label: 'Spoilage', tone: 'danger' },
  adjustment: { label: 'Adjustment', tone: 'warning' },
}

export const SPOILAGE_CAUSES = [
  'Moisture or mold',
  'Pest infestation',
  'Damaged or torn sacks',
  'Aged stock',
  'Other',
]

export const STOCK_STATUS = {
  normal: { label: 'Normal', tone: 'success' },
  low: { label: 'Low', tone: 'warning' },
  critical: { label: 'Critical', tone: 'danger' },
  no_data: { label: 'No data', tone: 'neutral' },
}
