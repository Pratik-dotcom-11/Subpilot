# Subpilot Payments & Checkout — Production Setup Guide

This document describes how Subpilot's Subscription Purchasing and Payment Management System operates across Razorpay Sandbox, Razorpay India Live, and External Checkout merchants, along with all credentials, compliance steps, and webhook setup required for production readiness.

---

## 1. Architecture & Honest Checkout Boundaries

Subpilot enforces a strict boundary between **authorized gateway checkouts** and **external merchant subscriptions**:

| Integration Mode | Database / Code Flag | Behavior in Subpilot |
| :--- | :--- | :--- |
| **Razorpay Sandbox / Live** | `direct_razorpay` (`supports_direct_checkout = true`) | Server-side idempotent Razorpay Order creation (`payment-checkout`), 30-minute session expiration, explicit mandate/authorization checkbox, HMAC-SHA256 signature verification + Razorpay payment API cross-check before marking `successful`. |
| **External Checkout** | `external_only` (`supports_direct_checkout = false`) | Opens the official merchant billing portal cleanly. Direct charging is disabled (`EXTERNAL_PAYMENT_ONLY` returned if requested server-side). Users can optionally record manual confirmations (`manual_user_record`), visually badged separately from gateway-verified payments. |

**Important Rule:** Never enable `direct_razorpay` or `supports_direct_checkout = true` for a third-party brand (e.g., Netflix, Spotify, Apple, Adobe) unless an official merchant/reseller agreement, OAuth billing partnership, or authorized Razorpay Linked Account / Partner settlement flow is legally active.

---

## 2. Required Supabase Edge Function Secrets

Configure these secrets in your Supabase project (`Dashboard -> Edge Functions -> Secrets` or `supabase secrets set`):

| Secret Name | Purpose | Sandbox Value Format | Production Value Format |
| :--- | :--- | :--- | :--- |
| `RAZORPAY_KEY_ID` | Public key ID used by `payment-checkout` to create Razorpay Orders and passed to Razorpay Checkout JS. | `rzp_test_...` | `rzp_live_...` |
| `RAZORPAY_KEY_SECRET` | Private secret used for Razorpay REST API Basic Auth (`/v1/orders`, `/v1/payments/{id}`) and HMAC-SHA256 checkout signature verification. **Never expose to frontend.** | Razorpay Test Key Secret | Razorpay Live Key Secret |
| `RAZORPAY_WEBHOOK_SECRET` | Dedicated secret configured in Razorpay Webhooks dashboard to verify `X-Razorpay-Signature` inside `payment-webhook`. **Never expose to frontend.** | Webhook Secret from Test Mode | Webhook Secret from Live Mode |

> When `RAZORPAY_KEY_ID` or `RAZORPAY_KEY_SECRET` are missing, `payment-checkout` cleanly returns `503 RAZORPAY_NOT_CONFIGURED` so users never experience fake approvals.

---

## 3. Razorpay India KYC & Recurring Mandate Setup (Production)

To accept real payments and recurring mandates in India via Razorpay Live:

1. **Merchant KYC & Activation**:
   - Complete business entity KYC (PAN, GSTIN if applicable, bank account settlement details, website/app Terms, Privacy Policy, Refund & Cancellation Policy URLs) inside the Razorpay Dashboard.
2. **UPI AutoPay & e-Mandate Activation**:
   - Request activation for **Razorpay Subscriptions / Recurring Payments**, **UPI AutoPay** (NPCI mandate limits), and **Card e-Mandates** (RBI recurring e-mandate compliance with pre-debit notifications).
   - Store resulting tokenized mandate references strictly in `payment_methods.mandate_reference` / `payment_transactions.mandate_reference` — never store raw card PAN or CVV.
3. **PCI-DSS Scope Minimization**:
   - All sensitive card/UPI entry occurs inside Razorpay's PCI-compliant Checkout modal (`https://checkout.razorpay.com/v1/checkout.js`).
   - Subpilot stores only masked labels (`label`, `brand`, `last4`, masked `upi_handle`, `mandate_supported`, `mandate_reference`).

---

## 4. Webhook Configuration (`payment-webhook`)

Register the following webhook endpoint in the Razorpay Dashboard (for both Test Mode and Live Mode):

- **Endpoint URL**: `https://<SUPABASE_PROJECT_REF>.supabase.co/functions/v1/payment-webhook`
- **JWT Verification**: Disabled (`verify_jwt: false`), because Razorpay servers authenticate via HMAC-SHA256 `X-Razorpay-Signature` rather than a Supabase user JWT.
- **Secret**: Must match `RAZORPAY_WEBHOOK_SECRET` in Supabase Edge Function Secrets.
- **Subscribed Events**:
  - `payment.authorized` → moves transaction to `processing`
  - `payment.captured` → moves transaction to `successful` and activates subscription (`provider_verified`)
  - `order.paid` → moves transaction to `successful` and activates subscription (`provider_verified`)
  - `payment.failed` → moves transaction to `failed` and flags subscription (`payment_failed`)
  - `refund.created` / `payment.refunded` → moves transaction to `refunded`

### Webhook Idempotency & State Transition Safety

- Duplicate deliveries sharing `(provider, event_id)` (using `X-Razorpay-Event-Id` or deterministic `${eventType}:${paymentId || orderId}`) hit the unique index on `public.payment_webhook_events` (`23505`) and return `{ "duplicate": true, "processed": true }` (`200 OK`) without re-mutating state.
- Payment transitions are guarded by `ALLOWED_TRANSITIONS` so settled (`successful`, `completed`) or `refunded` transactions cannot revert backwards to `pending` or `failed`.
- Every verified checkout and webhook state change appends immutable audit entries to `public.payment_audit_logs` and `public.subscription_activity_logs`.

---

## 5. Merchant Capability Registry (`public.merchant_integrations`)

Subpilot classifies every directory merchant honestly across four integration levels:

| Level | `integration_level` Value | Checkout Behavior | Verification Source |
| :--- | :--- | :--- | :--- |
| **Level A** | `A_direct_authorized` | Creates `subscription_orders`, `merchant_checkout_sessions`, and `payment_authorizations`, then opens official Razorpay India Sandbox Checkout (`Subpilot Pro`). | `payment_provider_verified` |
| **Level B** | `B_official_hosted_checkout` | Redirects to a verified merchant-hosted payment session URL; awaits authoritative confirmation. | `merchant_verified` (only after webhook/API confirmation) or `external_unverified` |
| **Level C** | `C_official_external_page` | Opens the official merchant website (`Spotify`, `Netflix`, `YouTube Premium`, `Amazon Prime`, `Google One`, `Microsoft 365`, `Adobe Creative Cloud`, `Notion`, `ChatGPT Plus`, etc.). | `external_unverified` or `manual_user_record` |
| **Level D** | `D_manual_tracking` | Custom user-added services without a verified checkout portal. | `manual_user_record` |

---

## 6. Legal & RBI Payment Aggregator Compliance Safeguards

Before ever collecting, holding, escrow-routing, or settling funds on behalf of third-party merchants:

1. **Merchant-Direct Default**: Subpilot strictly routes external merchants directly to their official portals (`C_official_external_page`). Subpilot's Razorpay gateway **rejects** checkout requests for any service whose `payment_integration_status !== 'direct_razorpay'` (`400 EXTERNAL_PAYMENT_ONLY`).
2. **RBI PA / PG Guidelines**: Aggregating or settling consumer funds across multiple third-party merchants in India requires either an RBI-authorized Payment Aggregator (PA) arrangement, approved Razorpay Route / Partner Linked Account KYC per merchant, escrow compliance, and signed commercial reseller/distribution contracts.
3. **Zero Credential Harvesting**: Subpilot never collects third-party merchant passwords, PINs, CVVs, or raw PAN card numbers, and never scrapes private merchant checkout pages.
