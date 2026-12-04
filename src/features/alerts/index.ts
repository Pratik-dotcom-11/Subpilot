export interface AlertRuleDescriptor {
  id: string
  name: string
  description: string
  defaultLeadDays: number
}

export const DEFAULT_ALERT_RULES: readonly AlertRuleDescriptor[] = [
  {
    id: 'upcoming_renewal',
    name: 'Upcoming Renewal Notice',
    description: 'Notifies you before a recurring charge posts so you can cancel or downgrade.',
    defaultLeadDays: 3,
  },
  {
    id: 'trial_ending',
    name: 'Free Trial Expiration',
    description: 'Alerts before a trial converts into a paid subscription.',
    defaultLeadDays: 2,
  },
]
