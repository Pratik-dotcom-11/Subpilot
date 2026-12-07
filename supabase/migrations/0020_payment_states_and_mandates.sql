-- ==============================================================================
-- 0020_payment_states_and_mandates.sql
-- Subscription Purchasing & Payment Management System (Parts A - G):
--   1. Expand `public.payment_transactions.status` to support all Part F statuses:
--      pending, processing, successful, completed (legacy alias), failed,
--      cancelled, refunded, upcoming, due
--   2. Add `session_expires_at`, `provider_signature_verified`, `mandate_authorized`,
--      `mandate_reference`, and `payment_method_snapshot` to `payment_transactions`
--   3. Add `mandate_supported` and `mandate_reference` (masked/tokenized ref only —
--      zero raw card numbers or CVV) to `payment_methods`
-- ==============================================================================

alter table public.payment_transactions
  add column if not exists session_expires_at timestamptz,
  add column if not exists provider_signature_verified boolean not null default false,
  add column if not exists mandate_authorized boolean not null default false,
  add column if not exists mandate_reference text,
  add column if not exists payment_method_snapshot text;

alter table public.payment_transactions drop constraint if exists payment_transactions_status_check;
alter table public.payment_transactions
  add constraint payment_transactions_status_check
  check (status in (
    'upcoming', 'due', 'pending', 'processing', 'successful',
    'completed', 'failed', 'cancelled', 'refunded'
  ));

-- Normalize legacy completed Razorpay transactions safely
update public.payment_transactions
set provider_signature_verified = true
where verification_source = 'razorpay_verified'
  and status in ('completed', 'successful');

alter table public.payment_methods
  add column if not exists mandate_supported boolean not null default false,
  add column if not exists mandate_reference text;
