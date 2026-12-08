-- Migration 0021: Add covering indexes for foreign keys reported by Supabase Performance Advisor

create index if not exists idx_connected_email_secrets_user_id
  on private.connected_email_secrets (user_id);

create index if not exists idx_detected_subscriptions_subscription_id
  on public.detected_subscriptions (subscription_id);

create index if not exists idx_payment_transactions_payment_method_id
  on public.payment_transactions (payment_method_id);

create index if not exists idx_import_requests_duplicate_subscription_id
  on public.subscription_import_requests (duplicate_subscription_id);

create index if not exists idx_import_requests_result_subscription_id
  on public.subscription_import_requests (result_subscription_id);

create index if not exists idx_import_requests_selected_plan_id
  on public.subscription_import_requests (selected_plan_id);
