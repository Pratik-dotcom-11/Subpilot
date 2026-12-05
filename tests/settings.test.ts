import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildNotificationsExportCsv,
  buildSubscriptionsExportCsv,
  validateDeletionConfirmation,
  validatePasswordChange,
} from '../src/features/settings/helpers.ts'
import type { Subscription, UserNotificationRecord } from '../src/types/subscription.ts'

function makeSub(id: string, userId: string, name: string): Subscription {
  return {
    id,
    userId,
    name,
    vendor: 'Vendor',
    category: 'software',
    amountCents: 29900,
    currency: 'INR',
    billingCycle: 'monthly',
    status: 'active',
    nextBillingDate: '2026-12-20',
    startedAt: '2026-01-01',
    trialEndsAt: null,
    trialConvertsToPaid: false,
    canceledAt: null,
    archivedAt: null,
    paymentMethod: 'UPI',
    autoRenew: true,
    reminderDaysBefore: 3,
    notes: null,
    websiteUrl: null,
    evaluation: null,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  }
}

test('buildSubscriptionsExportCsv scopes strictly to authenticated user and escapes formulas', () => {
  const subs = [
    makeSub('1', 'u1', '=cmd|evil'),
    makeSub('2', 'u2', 'OtherUserSub'),
  ]
  const csv = buildSubscriptionsExportCsv(subs, 'u1')
  assert.equal(csv.includes("'=cmd|evil"), true)
  assert.equal(csv.includes('OtherUserSub'), false)
})

test('buildNotificationsExportCsv formats read/unread status and escapes values', () => {
  const notifications: UserNotificationRecord[] = [
    {
      id: 'n1',
      title: 'Price increased: Netflix',
      body: '+50.00 INR',
      category: 'price_change',
      readAt: null,
      createdAt: '2026-12-01T10:00:00Z',
    },
  ]
  const csv = buildNotificationsExportCsv(notifications)
  assert.equal(csv.includes('"Price increased: Netflix"'), true)
  assert.equal(csv.includes("'+50.00 INR"), true)
  assert.equal(csv.includes('"Unread"'), true)
})

test('password change & deletion confirmation validators enforce strict rules', () => {
  assert.ok(validatePasswordChange('', ''))
  assert.ok(validatePasswordChange('short', 'short'))
  assert.ok(validatePasswordChange('validPass1', 'differentPass'))
  assert.equal(validatePasswordChange('validPass1', 'validPass1'), null)

  assert.ok(validateDeletionConfirmation(''))
  assert.ok(validateDeletionConfirmation('delete'))
  assert.equal(validateDeletionConfirmation('DELETE'), null)
})
