-- Dodo Payments as a third billing provider, beside PayPal and Razorpay.
-- Dodo is a Merchant of Record: it sells FinTrack One in rupees (UPI and Indian cards) and in dollars (cards worldwide).

-- 1. Allow the provider everywhere a provider is checked.
alter table budgetbuddy.billing_subscriptions drop constraint billing_subscriptions_provider_check;
alter table budgetbuddy.billing_subscriptions add constraint billing_subscriptions_provider_check check (provider in ('razorpay', 'paypal', 'dodo'));
alter table budgetbuddy.billing_payments drop constraint billing_payments_provider_check;
alter table budgetbuddy.billing_payments add constraint billing_payments_provider_check check (provider in ('razorpay', 'paypal', 'dodo'));
alter table budgetbuddy.payment_events drop constraint payment_events_provider_check;
alter table budgetbuddy.payment_events add constraint payment_events_provider_check check (provider in ('razorpay', 'paypal', 'dodo'));
alter table budgetbuddy.entitlements drop constraint entitlements_provider_check;
alter table budgetbuddy.entitlements add constraint entitlements_provider_check check (provider in ('razorpay', 'paypal', 'dodo', 'manual'));

-- 2. billing_apply_event refuses unknown providers. Rewrite only that one check in the live definition, so nothing else in
--    the function can drift from what is deployed.
do $$
declare
  d text := pg_get_functiondef('budgetbuddy.billing_apply_event(text,text,text,timestamptz,uuid,jsonb,jsonb)'::regprocedure);
  patched text;
begin
  patched := replace(d, 'p_provider not in (''razorpay'', ''paypal'')', 'p_provider not in (''razorpay'', ''paypal'', ''dodo'')');
  if patched = d then raise exception 'billing_apply_event: provider check not found'; end if;
  execute patched;
end $$;
revoke all on function budgetbuddy.billing_apply_event(text, text, text, timestamptz, uuid, jsonb, jsonb) from public, anon, authenticated;
grant execute on function budgetbuddy.billing_apply_event(text, text, text, timestamptz, uuid, jsonb, jsonb) to service_role;

-- 3. The products FinTrack has created at a provider, one per plan, period, currency and mode. The server creates a missing one
--    the first time it is needed and keeps its id here; the price is stored too, so a price changed in src/config/plans.ts makes
--    a new product instead of selling at the old one. Server only.
create table budgetbuddy.billing_provider_products (
  provider text not null check (provider in ('dodo')),
  mode text not null check (mode in ('test', 'live')),
  ref text not null,
  product_id text not null,
  amount_minor bigint not null,
  currency text not null,
  created_at timestamptz not null default now(),
  primary key (provider, mode, ref, amount_minor)
);
alter table budgetbuddy.billing_provider_products enable row level security;
revoke all on budgetbuddy.billing_provider_products from public, anon, authenticated;
grant select, insert on budgetbuddy.billing_provider_products to service_role;
