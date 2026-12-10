-- Drop duplicate payment_method_id index superseded by idx_payment_transactions_payment_method_id
drop index if exists public.payment_transactions_method_idx;
