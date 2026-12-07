import type {
  BillingCycle,
  DirectoryService,
  EvidenceStatus,
  ProviderIntegrationState,
  ServicePlanRecord,
  SubscriptionStatus,
} from '@/types'
import type { StatusSignal } from '@/features/intelligence/statusEngine'

export type ProviderAuthRequirement =
  | 'webhook_signature'
  | 'oauth_readonly'
  | 'merchant_api_token'
  | 'none'

export interface ProviderAdapterContext {
  service: Pick<
    DirectoryService,
    | 'id'
    | 'slug'
    | 'name'
    | 'category'
    | 'supportsDirectPayment'
    | 'supportedRegions'
    | 'typicalPriceCents'
    | 'defaultCurrency'
    | 'defaultBillingCycle'
    | 'lastPricingUpdatedAt'
  >
  plans: readonly ServicePlanRecord[]
  gmailConnected: boolean
  gmailSignal?: StatusSignal | null
  verifiedPaymentSignal?: StatusSignal | null
  manualStatus?: SubscriptionStatus | null
}

export interface ProviderPricingSnapshot {
  amountCents: number | null
  currency: string
  billingCycle: BillingCycle
  lastUpdated: string
  plansCount: number
}

export interface ProviderAdapter {
  id: string
  identification: {
    id: string
    name: string
    integrationMode: ProviderIntegrationState
    supportedSlugs: readonly string[] | '*'
  }
  connectionRequirements: readonly string[]
  authenticationRequirements: ProviderAuthRequirement
  checkoutCapabilities: {
    supportsDirectCheckout: boolean
    providerName: string | null
    description: string
  }
  supportedRegions: readonly string[]
  integrationLimitations: readonly string[]
  getIntegrationState: (ctx: ProviderAdapterContext) => ProviderIntegrationState
  retrieveStatus: (ctx: ProviderAdapterContext) => StatusSignal
  retrievePlans: (ctx: ProviderAdapterContext) => ServicePlanRecord[]
  retrievePricing: (ctx: ProviderAdapterContext) => ProviderPricingSnapshot
}

export interface ProviderAdapterCapability {
  integrationState: ProviderIntegrationState
  legacyState: 'authorized_sandbox' | 'merchant_partnership_required'
  title: string
  description: string
  supportsDirectCheckout: boolean
  limitations: readonly string[]
  connectionRequirements: readonly string[]
  authenticationRequirements: ProviderAuthRequirement
}

const directRazorpaySandboxAdapter: ProviderAdapter = {
  id: 'subpilot_razorpay_sandbox',
  identification: {
    id: 'subpilot_razorpay_sandbox',
    name: 'Subpilot Razorpay Sandbox Provider',
    integrationMode: 'direct_provider_available',
    supportedSlugs: ['subpilot-pro'],
  },
  connectionRequirements: [
    'Server-side Razorpay Sandbox credentials (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET)',
    'Verified Razorpay webhook signature (HMAC-SHA256)',
  ],
  authenticationRequirements: 'webhook_signature',
  checkoutCapabilities: {
    supportsDirectCheckout: true,
    providerName: 'Razorpay Sandbox',
    description: 'Supports server-verified Razorpay Sandbox checkout and webhook state updates.',
  },
  supportedRegions: ['IN', 'US', 'GB'],
  integrationLimitations: [
    'Runs in Razorpay Test/Sandbox mode for direct demonstration and checkout verification.',
  ],
  getIntegrationState: () => 'direct_provider_available',
  retrieveStatus: (ctx) => {
    if (ctx.verifiedPaymentSignal) {
      return ctx.verifiedPaymentSignal
    }
    return {
      source: 'user_confirmed',
      status: ctx.manualStatus ?? 'unknown',
      observedAt: new Date().toISOString(),
      evidenceRef: null,
      confidence: 'medium',
      confidenceScore: 60,
      summary: `${ctx.service.name} supports Razorpay Sandbox checkout; no completed checkout recorded yet.`,
    }
  },
  retrievePlans: (ctx) => ctx.plans.filter((p) => p.serviceId === ctx.service.id),
  retrievePricing: (ctx) => ({
    amountCents: ctx.service.typicalPriceCents,
    currency: ctx.service.defaultCurrency,
    billingCycle: ctx.service.defaultBillingCycle,
    lastUpdated: ctx.service.lastPricingUpdatedAt,
    plansCount: ctx.plans.filter((p) => p.serviceId === ctx.service.id).length,
  }),
}

const gmailDiscoveryAdapter: ProviderAdapter = {
  id: 'gmail_merchant_discovery',
  identification: {
    id: 'gmail_merchant_discovery',
    name: 'Read-Only Gmail Merchant Evidence Adapter',
    integrationMode: 'gmail_discovery_available',
    supportedSlugs: '*',
  },
  connectionRequirements: [
    'Optional Google OAuth 2.0 consent (gmail.readonly scope)',
    'No merchant account password or private portal access required',
  ],
  authenticationRequirements: 'oauth_readonly',
  checkoutCapabilities: {
    supportsDirectCheckout: false,
    providerName: null,
    description: 'External merchant billing site only; direct in-app checkout requires merchant partnership.',
  },
  supportedRegions: ['IN', 'US', 'EU', 'GB', 'CA', 'AU'],
  integrationLimitations: [
    'Cannot connect directly to the merchant’s private account API without an official vendor partnership.',
    'Status evidence relies on billing receipts, invoices, trial notices, and failure emails in connected Gmail.',
  ],
  getIntegrationState: (ctx) =>
    ctx.gmailConnected ? 'gmail_discovery_available' : 'manual_tracking_only',
  retrieveStatus: (ctx) => {
    if (ctx.gmailConnected && ctx.gmailSignal) {
      return ctx.gmailSignal
    }
    return {
      source: 'manually_entered',
      status: ctx.manualStatus ?? 'unknown',
      observedAt: new Date().toISOString(),
      evidenceRef: null,
      confidence: 'low',
      confidenceScore: 35,
      summary: ctx.gmailConnected
        ? `No Gmail billing evidence matched for ${ctx.service.name}; tracking manually.`
        : `${ctx.service.name} is in manual tracking mode. Connect Gmail (read-only) to inspect billing emails automatically.`,
    }
  },
  retrievePlans: (ctx) => ctx.plans.filter((p) => p.serviceId === ctx.service.id),
  retrievePricing: (ctx) => ({
    amountCents: ctx.service.typicalPriceCents,
    currency: ctx.service.defaultCurrency,
    billingCycle: ctx.service.defaultBillingCycle,
    lastUpdated: ctx.service.lastPricingUpdatedAt,
    plansCount: ctx.plans.filter((p) => p.serviceId === ctx.service.id).length,
  }),
}

const manualTrackingAdapter: ProviderAdapter = {
  id: 'manual_tracking_adapter',
  identification: {
    id: 'manual_tracking_adapter',
    name: 'Manual Tracking & Official Receipt Upload',
    integrationMode: 'manual_tracking_only',
    supportedSlugs: '*',
  },
  connectionRequirements: ['User-confirmed subscription details or private uploaded receipt'],
  authenticationRequirements: 'none',
  checkoutCapabilities: {
    supportsDirectCheckout: false,
    providerName: null,
    description: 'External merchant payment only; tracked manually inside your Subpilot workspace.',
  },
  supportedRegions: ['IN', 'US', 'EU', 'GB', 'CA', 'AU'],
  integrationLimitations: [
    'This service does not expose an authorized direct Subpilot integration.',
    'Status updates rely on manual edits or matching Gmail billing notices if connected.',
  ],
  getIntegrationState: () => 'manual_tracking_only',
  retrieveStatus: (ctx) => ({
    source: 'manually_entered',
    status: ctx.manualStatus ?? 'unknown',
    observedAt: new Date().toISOString(),
    evidenceRef: null,
    confidence: 'low',
    confidenceScore: 30,
    summary: `Manual tracking only for ${ctx.service.name} — Subpilot never fakes unsupported direct integrations.`,
  }),
  retrievePlans: (ctx) => ctx.plans.filter((p) => p.serviceId === ctx.service.id),
  retrievePricing: (ctx) => ({
    amountCents: ctx.service.typicalPriceCents,
    currency: ctx.service.defaultCurrency,
    billingCycle: ctx.service.defaultBillingCycle,
    lastUpdated: ctx.service.lastPricingUpdatedAt,
    plansCount: ctx.plans.filter((p) => p.serviceId === ctx.service.id).length,
  }),
}

const PROVIDER_ADAPTER_REGISTRY: ProviderAdapter[] = [
  directRazorpaySandboxAdapter,
  gmailDiscoveryAdapter,
  manualTrackingAdapter,
]

export function registerProviderAdapter(adapter: ProviderAdapter): void {
  const existingIdx = PROVIDER_ADAPTER_REGISTRY.findIndex((a) => a.id === adapter.id)
  if (existingIdx >= 0) {
    PROVIDER_ADAPTER_REGISTRY[existingIdx] = adapter
  } else {
    PROVIDER_ADAPTER_REGISTRY.unshift(adapter)
  }
}

export function getProviderAdapterForService(
  service: Pick<DirectoryService, 'slug' | 'supportsDirectPayment' | 'isCustomService'>,
  gmailConnected = false,
): ProviderAdapter {
  if (service.supportsDirectPayment) {
    return directRazorpaySandboxAdapter
  }
  const exact = PROVIDER_ADAPTER_REGISTRY.find(
    (adapter) =>
      adapter.identification.supportedSlugs !== '*' &&
      adapter.identification.supportedSlugs.includes(service.slug),
  )
  if (exact) return exact
  if (gmailConnected && !service.isCustomService) {
    return gmailDiscoveryAdapter
  }
  return service.isCustomService && !gmailConnected
    ? manualTrackingAdapter
    : gmailConnected
      ? gmailDiscoveryAdapter
      : manualTrackingAdapter
}

export function describeProviderAdapter(
  service: Pick<DirectoryService, 'name' | 'supportsDirectPayment'> & {
    slug?: string
    isCustomService?: boolean
  },
  gmailConnected = false,
): ProviderAdapterCapability {
  const adapter = getProviderAdapterForService(
    {
      slug: service.slug ?? service.name.toLowerCase().replace(/\s+/g, '-'),
      supportsDirectPayment: service.supportsDirectPayment,
      isCustomService: service.isCustomService,
    },
    gmailConnected,
  )

  if (service.supportsDirectPayment) {
    return {
      integrationState: 'direct_provider_available',
      legacyState: 'authorized_sandbox',
      title: 'Direct Provider Integration Available',
      description: `${service.name} supports server-verified Razorpay Sandbox checkout inside Subpilot.`,
      supportsDirectCheckout: true,
      limitations: adapter.integrationLimitations,
      connectionRequirements: adapter.connectionRequirements,
      authenticationRequirements: adapter.authenticationRequirements,
    }
  }

  if (gmailConnected) {
    return {
      integrationState: 'gmail_discovery_available',
      legacyState: 'merchant_partnership_required',
      title: 'Gmail-Based Discovery Available',
      description: `${service.name} checks your connected read-only Gmail inbox for billing receipts, renewals, trials, and failures. Direct merchant API requires an official ${service.name} partnership.`,
      supportsDirectCheckout: false,
      limitations: adapter.integrationLimitations,
      connectionRequirements: adapter.connectionRequirements,
      authenticationRequirements: adapter.authenticationRequirements,
    }
  }

  return {
    integrationState: 'manual_tracking_only',
    legacyState: 'merchant_partnership_required',
    title: 'Manual Tracking Only',
    description: `${service.name} uses manual tracking until Gmail read-only discovery is connected. In-app purchasing requires a direct ${service.name} merchant agreement.`,
    supportsDirectCheckout: false,
    limitations: adapter.integrationLimitations,
    connectionRequirements: adapter.connectionRequirements,
    authenticationRequirements: adapter.authenticationRequirements,
  }
}

export function getEvidenceStatusBadge(status: EvidenceStatus | undefined): {
  label: string
  variant: 'success' | 'warning' | 'secondary' | 'outline'
} {
  switch (status) {
    case 'gmail_verified':
      return { label: 'Gmail Verified', variant: 'success' }
    case 'provider_api_verified':
      return { label: 'Checkout Verified', variant: 'success' }
    case 'external_unverified':
      return { label: 'No Gmail Evidence', variant: 'warning' }
    case 'manual_unverified':
      return { label: 'Manual Entry', variant: 'secondary' }
    default:
      return { label: 'Unverified', variant: 'outline' }
  }
}

export const REGION_LABELS: Record<string, string> = {
  IN: 'India (INR)',
  US: 'United States (USD)',
  EU: 'Europe (EUR)',
  GB: 'United Kingdom (GBP)',
  CA: 'Canada (CAD)',
  AU: 'Australia (AUD)',
}

export function filterPlansByRegion(
  plans: readonly ServicePlanRecord[],
  regionFilter: string,
): ServicePlanRecord[] {
  if (regionFilter === 'ALL') return [...plans]
  const matched = plans.filter((p) => p.regionCode === regionFilter)
  return matched.length > 0 ? matched : [...plans]
}
