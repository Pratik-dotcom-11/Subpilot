import assert from 'node:assert/strict'
import test from 'node:test'
import {
  getCategoryLabel,
  PURCHASE_AVAILABILITY_LABELS,
  STATUS_SOURCE_LABELS,
  SUBSCRIPTION_STATUS_LABELS,
} from '../src/lib/constants.ts'
import {
  findDuplicateSubscription,
  parseSubscriptionEmail,
} from '../src/features/import/gmailParser.ts'
import {
  describeProviderAdapter,
  filterPlansByRegion,
  getEvidenceStatusBadge,
  getProviderAdapterForService,
  registerProviderAdapter,
} from '../src/features/import/providerAdapters.ts'
import {
  comparePlanWithBaseline,
  detectDefaultUserRegion,
  identifyMatchingPlan,
  sortPlansWithRegionPriority,
} from '../src/features/import/planComparison.ts'
import { resolveUnifiedSubscriptionStatus } from '../src/features/intelligence/statusEngine.ts'
import type { ServicePlanRecord, Subscription } from '../src/types/subscription.ts'

test('parseSubscriptionEmail extracts all 9 email categories cleanly without fabricating missing fields', () => {
  const confirmation = parseSubscriptionEmail({
    senderEmail: 'info@netflix.com',
    subject: 'Welcome to Netflix — subscription confirmed',
    snippet: 'Your Netflix Premium monthly plan is ₹649/month. Next billing on 2027-01-15.',
  })
  assert.ok(confirmation)
  assert.equal(confirmation.serviceName, 'Netflix')
  assert.equal(confirmation.emailCategory, 'confirmation')
  assert.equal(confirmation.amountCents, 64900)
  assert.equal(confirmation.currency, 'INR')
  assert.equal(confirmation.billingCycle, 'monthly')
  assert.equal(confirmation.nextBillingDate, '2027-01-15')
  assert.equal(confirmation.confidence, 'high')

  const failure = parseSubscriptionEmail({
    senderEmail: 'billing@spotify.com',
    subject: 'Payment failed for your Spotify subscription',
    snippet: 'Card declined for ₹149 monthly plan ending in 4242.',
  })
  assert.ok(failure)
  assert.equal(failure.emailCategory, 'billing_failure')
  assert.equal(failure.detectedStatus, 'payment_failed')
  assert.equal(failure.paymentMethod, 'Card •••• 4242')

  const trial = parseSubscriptionEmail({
    senderEmail: 'billing@figma.com',
    subject: 'Your Figma free trial ends on 2027-01-20',
    snippet: 'Upgrade to Pro for $15/month before your trial expires.',
  })
  assert.ok(trial)
  assert.equal(trial.emailCategory, 'trial_ending')
  assert.equal(trial.detectedStatus, 'trial')
  assert.equal(trial.amountCents, 1500)
  assert.equal(trial.currency, 'USD')

  const canceled = parseSubscriptionEmail({
    senderEmail: 'no-reply@adobe.com',
    subject: 'You have cancelled your subscription',
    snippet: 'Creative Cloud membership ended.',
  })
  assert.ok(canceled)
  assert.equal(canceled.emailCategory, 'cancellation')
  assert.equal(canceled.detectedStatus, 'canceled')
  assert.equal(canceled.amountCents, null)
  assert.equal(canceled.nextBillingDate, null)

  const planChange = parseSubscriptionEmail({
    senderEmail: 'team@notion.so',
    subject: 'Plan changed to Notion Plus',
    snippet: 'You switched to $10/month annual billing.',
  })
  assert.ok(planChange)
  assert.equal(planChange.emailCategory, 'plan_change')

  const invoice = parseSubscriptionEmail({
    senderEmail: 'billing@github.com',
    subject: 'Tax invoice for GitHub Copilot',
    snippet: 'Invoice amount $10 monthly subscription.',
  })
  assert.ok(invoice)
  assert.equal(invoice.emailCategory, 'invoice')

  const receipt = parseSubscriptionEmail({
    senderEmail: 'support@canva.com',
    subject: 'Payment receipt for Canva Pro',
    snippet: 'Thank you for your payment of ₹499/month via UPI.',
    internalDateMs: Date.UTC(2026, 11, 5),
  })
  assert.ok(receipt)
  assert.equal(receipt.emailCategory, 'receipt')
  assert.equal(receipt.paymentMethod, 'UPI')
  assert.equal(receipt.lastPaymentDate, '2026-12-05')

  const reminder = parseSubscriptionEmail({
    senderEmail: 'no-reply@google.com',
    subject: 'Upcoming renewal reminder for Google One',
    snippet: 'Your Google One storage plan renews on 2027-02-01 for ₹130/month.',
  })
  assert.ok(reminder)
  assert.equal(reminder.emailCategory, 'renewal_reminder')

  const nonSub = parseSubscriptionEmail({
    senderEmail: 'friend@gmail.com',
    subject: 'Weekend lunch plans',
    snippet: 'Let us catch up on Sunday afternoon!',
  })
  assert.equal(nonSub, null)
})

test('findDuplicateSubscription matches active subscriptions and ignores archived ones', () => {
  const subs: Subscription[] = [
    {
      id: 'sub-1',
      userId: 'u1',
      name: 'Netflix',
      vendor: 'Netflix India',
      planName: 'Premium',
      category: 'entertainment',
      amountCents: 64900,
      currency: 'INR',
      billingCycle: 'monthly',
      status: 'active',
      nextBillingDate: '2027-01-15',
      startedAt: '2026-01-15',
      trialEndsAt: null,
      trialConvertsToPaid: false,
      canceledAt: null,
      archivedAt: null,
      paymentMethod: 'UPI',
      autoRenew: true,
      reminderDaysBefore: 3,
      source: 'manual',
      paymentIntegrationStatus: 'external_only',
      billingDay: 15,
      receiptStoragePath: null,
      notes: null,
      websiteUrl: 'https://netflix.com',
      createdAt: '2026-01-15T00:00:00Z',
      updatedAt: '2026-01-15T00:00:00Z',
    },
    {
      id: 'sub-2',
      userId: 'u1',
      name: 'Spotify',
      vendor: null,
      planName: null,
      category: 'music',
      amountCents: 11900,
      currency: 'INR',
      billingCycle: 'monthly',
      status: 'canceled',
      nextBillingDate: '2026-08-01',
      startedAt: null,
      trialEndsAt: null,
      trialConvertsToPaid: false,
      canceledAt: '2026-08-01T00:00:00Z',
      archivedAt: '2026-09-01T00:00:00Z',
      paymentMethod: null,
      autoRenew: false,
      reminderDaysBefore: 3,
      source: 'manual',
      paymentIntegrationStatus: 'external_only',
      billingDay: null,
      receiptStoragePath: null,
      notes: null,
      websiteUrl: null,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-09-01T00:00:00Z',
    },
  ]

  const match = findDuplicateSubscription(
    { serviceName: 'Netflix', matchedSubscriptionId: null },
    subs,
  )
  assert.equal(match?.id, 'sub-1')

  const archivedIgnored = findDuplicateSubscription(
    { serviceName: 'Spotify', matchedSubscriptionId: null },
    subs,
  )
  assert.equal(archivedIgnored, null)
})

test('providerAdapters separate direct provider, gmail discovery, and manual tracking without faking access', () => {
  const manualCap = describeProviderAdapter({ name: 'Netflix', supportsDirectPayment: false }, false)
  assert.equal(manualCap.integrationState, 'manual_tracking_only')
  assert.equal(manualCap.legacyState, 'merchant_partnership_required')
  assert.equal(manualCap.supportsDirectCheckout, false)

  const gmailCap = describeProviderAdapter({ name: 'Netflix', supportsDirectPayment: false }, true)
  assert.equal(gmailCap.integrationState, 'gmail_discovery_available')
  assert.equal(gmailCap.supportsDirectCheckout, false)

  const sandboxCap = describeProviderAdapter({ name: 'Subpilot Pro', supportsDirectPayment: true }, false)
  assert.equal(sandboxCap.integrationState, 'direct_provider_available')
  assert.equal(sandboxCap.legacyState, 'authorized_sandbox')
  assert.equal(sandboxCap.supportsDirectCheckout, true)

  registerProviderAdapter({
    id: 'custom-stripe-test',
    identification: {
      id: 'custom-stripe-test',
      name: 'Stripe Test Adapter',
      integrationMode: 'direct_provider_available',
      supportedSlugs: ['acme-cloud'],
    },
    connectionRequirements: ['OAuth token'],
    authenticationRequirements: 'merchant_api_token',
    checkoutCapabilities: { supportsDirectCheckout: false, providerName: 'Stripe', description: 'API sync' },
    supportedRegions: ['US'],
    integrationLimitations: ['Read only'],
    getIntegrationState: () => 'direct_provider_available',
    retrieveStatus: () => ({
      source: 'provider_api',
      status: 'active',
      observedAt: '2026-12-07T00:00:00Z',
      evidenceRef: 'stripe-sub-1',
      confidence: 'high',
      confidenceScore: 95,
      summary: 'Active via Stripe API',
    }),
    retrievePlans: () => [],
    retrievePricing: () => ({
      amountCents: 1000,
      currency: 'USD',
      billingCycle: 'monthly',
      lastUpdated: '2026-12-07',
      plansCount: 0,
    }),
  })
  const customResolved = getProviderAdapterForService({ slug: 'acme-cloud', supportsDirectPayment: false }, false)
  assert.equal(customResolved.id, 'custom-stripe-test')

  assert.deepEqual(getEvidenceStatusBadge('gmail_verified'), {
    label: 'Gmail Verified',
    variant: 'success',
  })
  assert.deepEqual(getEvidenceStatusBadge('external_unverified'), {
    label: 'No Gmail Evidence',
    variant: 'warning',
  })

  const plans: ServicePlanRecord[] = [
    {
      id: '1',
      serviceId: 's1',
      planSlug: 'mobile',
      planName: 'Mobile',
      billingCycle: 'monthly',
      regionCode: 'IN',
      currency: 'INR',
      priceCents: 14900,
      features: ['480p'],
      sourceLabel: 'Netflix Help',
      sourceUrl: 'https://help.netflix.com',
      lastVerifiedAt: '2026-12-07',
      supportsDirectCheckout: false,
    },
    {
      id: '2',
      serviceId: 's1',
      planSlug: 'standard',
      planName: 'Standard',
      billingCycle: 'monthly',
      regionCode: 'US',
      currency: 'USD',
      priceCents: 1549,
      features: ['1080p'],
      sourceLabel: 'Netflix US',
      sourceUrl: 'https://help.netflix.com',
      lastVerifiedAt: '2026-12-07',
      supportsDirectCheckout: false,
    },
  ]

  assert.equal(filterPlansByRegion(plans, 'IN').length, 1)
  assert.equal(filterPlansByRegion(plans, 'IN')[0]?.currency, 'INR')
  assert.equal(filterPlansByRegion(plans, 'ALL').length, 2)
})

test('parseSubscriptionEmail computes confidenceScore, evidenceDate, and all 5 detectionCategoryStatus categories', () => {
  const twoDaysAgoMs = Date.now() - 2 * 86_400_000
  const verified = parseSubscriptionEmail({
    senderEmail: 'info@netflix.com',
    subject: 'Payment receipt for Netflix Premium',
    snippet: 'Thank you for paying ₹649/month for your monthly plan.',
    internalDateMs: twoDaysAgoMs,
  })
  assert.ok(verified)
  assert.equal(verified.detectionCategoryStatus, 'verified_active')
  assert.ok(verified.confidenceScore >= 70)
  assert.equal(verified.evidenceDate, new Date(twoDaysAgoMs).toISOString())

  const likely = parseSubscriptionEmail({
    senderEmail: 'no-reply@google.com',
    subject: 'Upcoming renewal reminder for Google One',
    snippet: 'Your Google One storage plan renews monthly for ₹130/month.',
    internalDateMs: twoDaysAgoMs,
  })
  assert.ok(likely)
  assert.equal(likely.detectionCategoryStatus, 'likely_active')

  const possiblyExpired = parseSubscriptionEmail({
    senderEmail: 'billing@spotify.com',
    subject: 'Payment failed for Spotify',
    snippet: 'Your monthly subscription renewal failed for ₹149.',
    internalDateMs: twoDaysAgoMs,
  })
  assert.ok(possiblyExpired)
  assert.equal(possiblyExpired.detectionCategoryStatus, 'possibly_expired')

  const cancelled = parseSubscriptionEmail({
    senderEmail: 'no-reply@adobe.com',
    subject: 'Subscription cancelled',
    snippet: 'Your membership has been cancelled.',
    internalDateMs: twoDaysAgoMs,
  })
  assert.ok(cancelled)
  assert.equal(cancelled.detectionCategoryStatus, 'cancelled')

  const unknown = parseSubscriptionEmail({
    senderEmail: 'noreply@example-vendor.io',
    subject: 'Billing update',
    snippet: 'Please review your account.',
    internalDateMs: twoDaysAgoMs,
  })
  assert.ok(unknown)
  assert.equal(unknown.detectionCategoryStatus, 'unknown')
  assert.ok(unknown.confidenceScore < 40)
})

test('Universal Import System supports all required statuses, status sources, purchase availability, and categories', () => {
  assert.equal(SUBSCRIPTION_STATUS_LABELS.active, 'Active')
  assert.equal(SUBSCRIPTION_STATUS_LABELS.trial, 'Trial')
  assert.equal(SUBSCRIPTION_STATUS_LABELS.canceled, 'Cancelled')
  assert.equal(SUBSCRIPTION_STATUS_LABELS.expired, 'Expired')
  assert.equal(SUBSCRIPTION_STATUS_LABELS.payment_failed, 'Payment failed')
  assert.equal(SUBSCRIPTION_STATUS_LABELS.unknown, 'Unknown')

  assert.equal(STATUS_SOURCE_LABELS.provider_verified, 'Provider verified')
  assert.equal(STATUS_SOURCE_LABELS.gmail_evidence, 'Gmail evidence')
  assert.equal(STATUS_SOURCE_LABELS.user_confirmed, 'User confirmed')
  assert.equal(STATUS_SOURCE_LABELS.manually_entered, 'Manually entered')

  assert.equal(PURCHASE_AVAILABILITY_LABELS.direct_sandbox, 'Direct Sandbox Checkout')
  assert.equal(PURCHASE_AVAILABILITY_LABELS.external_only, 'External Merchant Site')
  assert.equal(PURCHASE_AVAILABILITY_LABELS.unavailable, 'Unavailable in-app')

  for (const cat of [
    'entertainment',
    'music',
    'video_streaming',
    'productivity',
    'ai_tools',
    'cloud_storage',
    'gaming',
    'education',
    'software',
    'other_memberships',
  ]) {
    assert.ok(getCategoryLabel(cat).length > 0)
  }
})

test('resolveUnifiedSubscriptionStatus prioritizes authoritative provider data over older email and classifies diagnostics', () => {
  const now = new Date('2026-12-07T12:00:00Z')
  const resolution = resolveUnifiedSubscriptionStatus({
    now,
    providerSignal: {
      source: 'provider_api',
      status: 'active',
      observedAt: '2026-12-06T12:00:00Z',
      evidenceRef: 'pay_rzp_123',
      confidence: 'high',
      confidenceScore: 98,
      summary: 'Verified Razorpay payment',
    },
    gmailSignal: {
      source: 'gmail_evidence',
      status: 'canceled',
      observedAt: '2026-11-20T12:00:00Z',
      evidenceRef: 'msg_old_cancel',
      confidence: 'medium',
      confidenceScore: 70,
      summary: 'Older cancellation notice',
    },
  })
  assert.equal(resolution.status, 'active')
  assert.equal(resolution.statusSource, 'provider_verified')
  assert.equal(resolution.errorCode, 'CONFLICTING_STATUS')
  assert.ok(resolution.conflictSummary?.includes('Overriding') || resolution.conflictSummary?.includes('overriding'))

  const expiredRes = resolveUnifiedSubscriptionStatus({
    now,
    tokenState: 'expired',
    userSignal: {
      source: 'manually_entered',
      status: 'active',
      observedAt: '2026-12-07T10:00:00Z',
      evidenceRef: null,
      confidence: 'low',
      confidenceScore: 40,
      summary: 'Manual record',
    },
  })
  assert.equal(expiredRes.errorCode, 'EXPIRED_TOKEN')

  const staleRes = resolveUnifiedSubscriptionStatus({
    now,
    gmailSignal: {
      source: 'gmail_evidence',
      status: 'active',
      observedAt: '2026-10-01T10:00:00Z',
      evidenceRef: 'msg_stale',
      confidence: 'medium',
      confidenceScore: 65,
      summary: 'Old receipt',
    },
  })
  assert.equal(staleRes.isOutdated, true)
  assert.equal(staleRes.errorCode, 'OUTDATED_INFORMATION')
})

test('planComparison prioritizes India/INR, identifies matching plans, and computes upgrade/downgrade diffs', () => {
  assert.equal(detectDefaultUserRegion('INR', 'Asia/Kolkata'), 'IN')
  assert.equal(detectDefaultUserRegion('USD', 'America/New_York'), 'US')

  const plans: ServicePlanRecord[] = [
    {
      id: 'p-us',
      serviceId: 's1',
      planSlug: 'standard-us',
      planName: 'Standard',
      planDescription: 'US Standard',
      billingCycle: 'monthly',
      regionCode: 'US',
      currency: 'USD',
      priceCents: 1549,
      features: ['1080p Full HD', '2 screens'],
      sourceLabel: 'Netflix US',
      sourceUrl: 'https://help.netflix.com',
      lastVerifiedAt: '2026-12-07',
      updatedAt: '2026-12-07T00:00:00Z',
      supportsDirectCheckout: false,
      isActive: true,
      pricingUnavailable: false,
      tierRank: 3,
    },
    {
      id: 'p-in-mob',
      serviceId: 's1',
      planSlug: 'mobile',
      planName: 'Mobile',
      planDescription: 'India Mobile',
      billingCycle: 'monthly',
      regionCode: 'IN',
      currency: 'INR',
      priceCents: 14900,
      features: ['480p SD', '1 mobile device'],
      sourceLabel: 'Netflix India',
      sourceUrl: 'https://help.netflix.com',
      lastVerifiedAt: '2026-12-07',
      updatedAt: '2026-12-07T00:00:00Z',
      supportsDirectCheckout: false,
      isActive: true,
      pricingUnavailable: false,
      tierRank: 1,
    },
    {
      id: 'p-in-prem',
      serviceId: 's1',
      planSlug: 'premium',
      planName: 'Premium 4K',
      planDescription: 'India Premium',
      billingCycle: 'monthly',
      regionCode: 'IN',
      currency: 'INR',
      priceCents: 64900,
      features: ['4K Ultra HD', '4 devices', 'Spatial audio'],
      sourceLabel: 'Netflix India',
      sourceUrl: 'https://help.netflix.com',
      lastVerifiedAt: '2026-12-07',
      updatedAt: '2026-12-07T00:00:00Z',
      supportsDirectCheckout: false,
      isActive: true,
      pricingUnavailable: false,
      tierRank: 4,
    },
  ]

  const sorted = sortPlansWithRegionPriority(plans, 'IN')
  assert.equal(sorted[0]?.id, 'p-in-mob')
  assert.equal(sorted[1]?.id, 'p-in-prem')

  const matched = identifyMatchingPlan(plans, { amountCents: 64900, currency: 'INR', billingCycle: 'monthly' })
  assert.equal(matched.matchedPlan?.id, 'p-in-prem')
  assert.equal(matched.confidence, 'inferred')

  const unmatched = identifyMatchingPlan(plans, { amountCents: 99900, currency: 'INR' })
  assert.equal(unmatched.matchedPlan, null)
  assert.equal(unmatched.confidence, 'unmatched')

  const upgradeDiff = comparePlanWithBaseline(
    {
      id: 'p-in-mob',
      planName: 'Mobile',
      amountCents: 14900,
      currency: 'INR',
      billingCycle: 'monthly',
      features: ['480p SD', '1 mobile device'],
      tierRank: 1,
    },
    plans[2]!,
  )
  assert.equal(upgradeDiff.changeDirection, 'upgrade')
  assert.equal(upgradeDiff.monthlyDiffCents, 50000)
  assert.ok(upgradeDiff.addedFeatures.includes('4K Ultra HD'))
  assert.ok(upgradeDiff.removedFeatures.includes('480p SD'))
})

test('Vercel Gmail OAuth server module encrypts tokens, signs state, and guards missing auth', async () => {
  const core = await import('../api/_shared/gmailOAuthCore.ts')
  const oauthHandler = await import('../api/gmail-oauth.ts')
  const syncHandler = await import('../api/gmail-sync.ts')

  const iv = core.createRandomBytes(12)
  const ciphertext = await core.encryptToken('ya29.test-token', 'unit-test-seed', iv)
  const plaintext = await core.decryptToken(ciphertext, core.toBase64Url(iv), 'unit-test-seed')
  assert.equal(plaintext, 'ya29.test-token')

  const signed = await core.signOAuthState(
    { uid: 'user-123', exp: Date.now() + 60_000, nonce: 'n1' },
    'unit-test-seed',
  )
  assert.equal(await core.verifyOAuthState(signed, 'user-123', 'unit-test-seed'), true)
  assert.equal(await core.verifyOAuthState(signed, 'other-user', 'unit-test-seed'), false)

  const optRes = await oauthHandler.OPTIONS()
  assert.equal(optRes.status, 200)

  const syncOptRes = await syncHandler.OPTIONS()
  assert.equal(syncOptRes.status, 200)

  const origUrl = process.env.SUPABASE_URL
  const origAnon = process.env.SUPABASE_ANON_KEY
  const origSvc = process.env.SUPABASE_SERVICE_ROLE_KEY
  process.env.SUPABASE_URL = 'https://example.supabase.co'
  process.env.SUPABASE_ANON_KEY = 'anon-key'
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-key'
  try {
    const unauthRes = await oauthHandler.GET(new Request('https://subpilot.test/api/gmail-oauth'))
    assert.equal(unauthRes.status, 401)
  } finally {
    process.env.SUPABASE_URL = origUrl
    process.env.SUPABASE_ANON_KEY = origAnon
    process.env.SUPABASE_SERVICE_ROLE_KEY = origSvc
  }
})
