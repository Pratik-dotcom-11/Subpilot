import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildMonthlySubscriptionReport,
  resolveDateRange,
  serializeMonthlyReportToCsv,
} from '../src/features/analytics/reports.ts'
import {
  buildNotificationsExportCsv,
  buildSubscriptionsExportCsv,
} from '../src/features/settings/helpers.ts'
import {
  sanitizeExternalHttpUrl,
  sanitizeInternalRedirect,
  validateSubscriptionMutationInput,
} from '../src/utils/validation.ts'
import type { Subscription, UserNotificationRecord } from '../src/types/subscription.ts'

test('sanitizeInternalRedirect blocks open redirects (//, /\\, http:, CRLF)', () => {
  assert.equal(sanitizeInternalRedirect('/overview'), '/overview')
  assert.equal(sanitizeInternalRedirect('/subscriptions?q=netflix'), '/subscriptions?q=netflix')
  assert.equal(sanitizeInternalRedirect('//evil.com'), '/overview')
  assert.equal(sanitizeInternalRedirect('/\\evil.com'), '/overview')
  assert.equal(sanitizeInternalRedirect('https://evil.com/phish'), '/overview')
  assert.equal(sanitizeInternalRedirect('javascript:alert(1)'), '/overview')
  assert.equal(sanitizeInternalRedirect('/overview\r\nSet-Cookie: a=b'), '/overview')
  assert.equal(sanitizeInternalRedirect(null), '/overview')
})

test('sanitizeExternalHttpUrl blocks javascript:, data:, and file: URI XSS/injection payloads', () => {
  assert.equal(sanitizeExternalHttpUrl('https://netflix.com'), 'https://netflix.com/')
  assert.equal(sanitizeExternalHttpUrl('spotify.com'), 'https://spotify.com/')
  assert.equal(sanitizeExternalHttpUrl('javascript:alert(document.cookie)'), null)
  assert.equal(sanitizeExternalHttpUrl('data:text/html,<script>alert(1)</script>'), null)
  assert.equal(sanitizeExternalHttpUrl('vbscript:msgbox(1)'), null)
  assert.equal(sanitizeExternalHttpUrl('file:///etc/passwd'), null)

  assert.throws(() =>
    validateSubscriptionMutationInput(19900, '2026-12-20', '2026-12-01', 'javascript:alert(1)'),
  )
})

test('CSV exports neutralize formula injection (=, +, -, @, tab, CR, leading space) and isolate users', () => {
  const ownSub: Subscription = {
    id: 's1',
    userId: 'user-1',
    name: '=CMD("calc")',
    vendor: ' +1+1',
    category: 'software',
    amountCents: 19900,
    currency: 'INR',
    billingCycle: 'monthly',
    status: 'active',
    nextBillingDate: '2026-12-20',
    startedAt: '2026-12-01',
    trialEndsAt: null,
    trialConvertsToPaid: false,
    canceledAt: null,
    archivedAt: null,
    paymentMethod: '-2+3',
    autoRenew: true,
    reminderDaysBefore: 3,
    notes: '\t@SUM(A1:A2)',
    websiteUrl: 'https://example.com',
    evaluation: null,
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
  }
  const otherSub: Subscription = {
    ...ownSub,
    id: 's2',
    userId: 'user-2',
    name: 'ForeignUserPrivatePlan',
  }

  const subCsv = buildSubscriptionsExportCsv([ownSub, otherSub], 'user-1')
  assert.ok(subCsv.includes(`"'=CMD(""calc"")"`))
  assert.ok(subCsv.includes(`"' +1+1"`))
  assert.ok(subCsv.includes(`"'-2+3"`))
  assert.ok(subCsv.includes(`"'\t@SUM(A1:A2)"`))
  assert.equal(subCsv.includes('ForeignUserPrivatePlan'), false)

  const notif: UserNotificationRecord = {
    id: 'n1',
    title: '\r=HYPERLINK("https://evil.com","click")',
    body: '@malicious',
    category: 'system',
    readAt: null,
    createdAt: '2026-12-05T00:00:00Z',
    source: 'database',
  }
  const notifCsv = buildNotificationsExportCsv([notif])
  assert.ok(notifCsv.includes(`"'\r=HYPERLINK(`))
  assert.ok(notifCsv.includes(`"'@malicious"`))

  const report = buildMonthlySubscriptionReport({
    subscriptions: [ownSub, otherSub],
    priceHistory: [],
    renewalRecords: [],
    authenticatedUserId: 'user-1',
    currency: 'INR',
    todayIso: '2026-12-05',
    range: resolveDateRange('30d', '2026-12-05'),
    categoryLabels: { software: 'Software' },
  })
  const reportCsv = serializeMonthlyReportToCsv(report, 'user-1')
  assert.equal(reportCsv.includes('ForeignUserPrivatePlan'), false)
  assert.throws(() => serializeMonthlyReportToCsv(report, 'user-2'))
})
