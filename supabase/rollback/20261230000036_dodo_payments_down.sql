-- Reverses 20261230000036_dodo_payments. Refuses while any Dodo billing row exists: those subscriptions must be ended first.
do $$ begin
  if exists (select 1 from budgetbuddy.billing_subscriptions where provider = 'dodo') or exists (select 1 from budgetbuddy.billing_payments where provider = 'dodo') then
    raise exception 'Dodo billing rows exist; end them before rolling back';
  end if;
end $$;
drop table if exists budgetbuddy.billing_provider_products;
delete from budgetbuddy.payment_events where provider = 'dodo';
do $$
declare
  d text := pg_get_functiondef('budgetbuddy.billing_apply_event(text,text,text,timestamptz,uuid,jsonb,jsonb)'::regprocedure);
begin
  execute replace(d, 'p_provider not in (''razorpay'', ''paypal'', ''dodo'')', 'p_provider not in (''razorpay'', ''paypal'')');
end $$;
alter table budgetbuddy.entitlements drop constraint entitlements_provider_check;
alter table budgetbuddy.entitlements add constraint entitlements_provider_check check (provider in ('razorpay', 'paypal', 'manual'));
alter table budgetbuddy.payment_events drop constraint payment_events_provider_check;
alter table budgetbuddy.payment_events add constraint payment_events_provider_check check (provider in ('razorpay', 'paypal'));
alter table budgetbuddy.billing_payments drop constraint billing_payments_provider_check;
alter table budgetbuddy.billing_payments add constraint billing_payments_provider_check check (provider in ('razorpay', 'paypal'));
alter table budgetbuddy.billing_subscriptions drop constraint billing_subscriptions_provider_check;
alter table budgetbuddy.billing_subscriptions add constraint billing_subscriptions_provider_check check (provider in ('razorpay', 'paypal'));
