import type { Subscription, UserNotificationRecord } from '../../types/subscription.ts'

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value)
  const neutralized = /^(\s*[=+\-@]|[\t\r])/.test(str) ? `'${str}` : str
  return `"${neutralized.replace(/"/g, '""')}"`
}

export function buildSubscriptionsExportCsv(
  subscriptions: readonly Subscription[],
  authenticatedUserId: string,
): string {
  const scoped = subscriptions.filter((s) => s.userId === authenticatedUserId)
  const header = [
    'Name',
    'Vendor',
    'Category',
    'Amount',
    'Currency',
    'Billing Cycle',
    'Status',
    'Start Date',
    'Next Billing Date',
    'Payment Method',
    'Website',
    'Notes',
  ]

  const rows = scoped.map((s) => [
    s.name,
    s.vendor ?? '',
    s.category,
    (s.amountCents / 100).toFixed(2),
    s.currency,
    s.billingCycle,
    s.status,
    s.startedAt ?? '',
    s.nextBillingDate,
    s.paymentMethod ?? '',
    s.websiteUrl ?? '',
    s.notes ?? '',
  ])

  return [header, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n')
}

export function buildNotificationsExportCsv(
  notifications: readonly UserNotificationRecord[],
): string {
  const header = ['Title', 'Category', 'Message', 'Read Status', 'Created At']
  const rows = notifications.map((n) => [
    n.title,
    n.category,
    n.body ?? '',
    n.readAt ? 'Read' : 'Unread',
    n.createdAt,
  ])
  return [header, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n')
}

export function validatePasswordChange(
  newPassword: string,
  confirmPassword: string,
): string | null {
  if (!newPassword) {
    return 'Enter a new password.'
  }
  if (newPassword.length < 8) {
    return 'Password must be at least 8 characters long.'
  }
  if (newPassword !== confirmPassword) {
    return 'New password and confirmation do not match.'
  }
  return null
}

export function validateDeletionConfirmation(confirmationText: string): string | null {
  if (confirmationText.trim() !== 'DELETE') {
    return 'Type DELETE in uppercase to confirm account deletion.'
  }
  return null
}
