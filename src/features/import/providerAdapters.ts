import type {
  DirectoryService,
  EvidenceStatus,
  ServicePlanRecord,
} from '@/types'

export interface ProviderAdapterCapability {
  integrationState: 'authorized_sandbox' | 'merchant_partnership_required'
  title: string
  description: string
  supportsDirectCheckout: boolean
}

export function describeProviderAdapter(
  service: Pick<DirectoryService, 'name' | 'supportsDirectPayment'>,
): ProviderAdapterCapability {
  if (service.supportsDirectPayment) {
    return {
      integrationState: 'authorized_sandbox',
      title: 'Authorized Sandbox Checkout',
      description: `${service.name} supports server-verified Razorpay Sandbox checkout inside Subpilot.`,
      supportsDirectCheckout: true,
    }
  }
  return {
    integrationState: 'merchant_partnership_required',
    title: 'External Merchant (Partnership Pending)',
    description: `${service.name} status relies on Gmail billing evidence and manual records. In-app purchasing requires a direct ${service.name} merchant agreement.`,
    supportsDirectCheckout: false,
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
