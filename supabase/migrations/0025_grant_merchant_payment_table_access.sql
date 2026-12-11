-- Grant the Data API roles the minimum table privileges required by the
-- merchant checkout flow. Row Level Security policies in migration 0023
-- continue to enforce per-user ownership.

grant select on public.payment_providers, public.merchant_integrations
  to anon, authenticated;

grant select, insert, update, delete on
  public.subscription_orders,
  public.merchant_checkout_sessions,
  public.payment_authorizations
  to authenticated;

grant select, insert on public.payment_audit_logs to authenticated;
