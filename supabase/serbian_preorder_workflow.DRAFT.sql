-- DRAFT FOR REVIEW ONLY. Additive migration. NOT applied by this task.
-- Requires orders.sql, orders_lifecycle.sql and payment_email_idempotency.sql.
-- No backfill changes historical monetary amounts, contracts or consent.
begin;

alter table public.orders add column if not exists confirmation_email_status text not null default 'PENDING';
alter table public.orders add column if not exists confirmation_email_next_attempt_at timestamptz;
alter table public.orders add column if not exists confirmation_email_final_failed_at timestamptz;
alter table public.orders add column if not exists confirmation_email_last_error_code text;
create index if not exists orders_confirmation_retry_idx on public.orders (confirmation_email_next_attempt_at)
  where payment_status = 'PAID' and confirmation_email_sent_at is null;

create table if not exists public.preorder_tasks (
  id uuid primary key default gen_random_uuid(),
  task_key text not null unique,
  order_id text references public.orders(order_id),
  kind text not null,
  title text not null,
  due_on date not null,
  status text not null default 'OPEN' check (status in ('OPEN','COMPLETED')),
  amount_rsd integer check (amount_rsd >= 0),
  details jsonb not null default '{}'::jsonb,
  receipt_number text,
  verification_url text,
  receipt_sent_at timestamptz,
  receipt_delivery_method text check (receipt_delivery_method in ('email','printed')),
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.preorder_order_events (
  id uuid primary key default gen_random_uuid(),
  event_key text not null unique,
  order_id text not null references public.orders(order_id),
  kind text not null check (kind in ('DELIVERED','REFUNDED','DELIVERY_DATE_AGREED','NON_DELIVERY_TERMINATED')),
  occurred_at timestamptz not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.preorder_withdrawals (
  id uuid primary key default gen_random_uuid(),
  request_key text not null unique,
  order_id text references public.orders(order_id),
  submitted_order_number text not null,
  email text not null,
  message text not null,
  language text not null default 'sr',
  received_at timestamptz not null,
  refund_due_on date not null,
  acknowledgment_status text not null default 'PENDING',
  acknowledgment_attempts integer not null default 0,
  acknowledgment_claim_token uuid,
  acknowledgment_claimed_at timestamptz,
  acknowledgment_sent_at timestamptz,
  acknowledgment_next_attempt_at timestamptz,
  acknowledgment_final_failed_at timestamptz,
  created_at timestamptz not null default now()
);

-- Shared serverless rate limit. Only a SHA-256 digest is stored, never a raw IP.
create table if not exists public.preorder_rate_limits (
  key_hash text primary key,
  window_started_at timestamptz not null,
  request_count integer not null
);
create or replace function public.consume_preorder_rate_limit(p_key_hash text)
returns boolean language plpgsql security definer set search_path = public as $$
declare current_count integer;
begin
  insert into preorder_rate_limits (key_hash, window_started_at, request_count)
    values (p_key_hash, now(), 1)
  on conflict (key_hash) do update set
    request_count = case when preorder_rate_limits.window_started_at < now() - interval '1 hour' then 1 else preorder_rate_limits.request_count + 1 end,
    window_started_at = case when preorder_rate_limits.window_started_at < now() - interval '1 hour' then now() else preorder_rate_limits.window_started_at end
  returning request_count into current_count;
  delete from preorder_rate_limits where window_started_at < now() - interval '24 hours';
  return current_count <= 5;
end $$;
revoke all on function public.consume_preorder_rate_limit(text) from public, anon, authenticated;
grant execute on function public.consume_preorder_rate_limit(text) to service_role;

-- Repair only missing idempotent tasks; do not rescan the complete order
-- history on every scheduled run. These RPCs are service-role-only.
create or replace function public.preorder_payment_repairs()
returns setof public.orders language sql security definer set search_path = public as $$
  select o.* from orders o where o.payment_status = 'PAID'
    and o.order_items->0->'preorder' is not null
    and (not exists (select 1 from preorder_tasks t where t.task_key = 'advance-sale:' || o.order_id)
      or (o.order_items->0->'preorder'->'contract' is null
        and not exists (select 1 from preorder_tasks t where t.task_key = 'legacy-documents:' || o.order_id)))
    order by o.created_at asc limit 50;
$$;
create or replace function public.preorder_withdrawal_task_repairs()
returns setof public.preorder_withdrawals language sql security definer set search_path = public as $$
  select w.* from preorder_withdrawals w
    where not exists (select 1 from preorder_tasks t where t.task_key = 'withdrawal:' || w.id::text)
    order by w.created_at asc limit 50;
$$;
create or replace function public.preorder_event_task_repairs()
returns setof public.preorder_order_events language sql security definer set search_path = public as $$
  select e.* from preorder_order_events e
    where e.details->'workflowTask'->>'task_key' is not null
      and not exists (select 1 from preorder_tasks t where t.task_key = e.details->'workflowTask'->>'task_key')
    order by e.created_at asc limit 50;
$$;
revoke all on function public.preorder_payment_repairs(), public.preorder_withdrawal_task_repairs(), public.preorder_event_task_repairs() from public, anon, authenticated;
grant execute on function public.preorder_payment_repairs(), public.preorder_withdrawal_task_repairs(), public.preorder_event_task_repairs() to service_role;

-- A v3 accepted snapshot cannot be changed after insertion, including by normal
-- service-role order updates. Existing v1/v2 orders are intentionally untouched.
create or replace function public.protect_preorder_contract_snapshot()
returns trigger language plpgsql set search_path = public as $$
begin
  if old.order_items->0->'preorder'->>'version' = '3'
    and (new.order_items is distinct from old.order_items
      or new.terms_version is distinct from old.terms_version
      or new.terms_accepted_at is distinct from old.terms_accepted_at
      or new.product is distinct from old.product
      or new.quantity is distinct from old.quantity
      or new.unit_price_rsd is distinct from old.unit_price_rsd
      or new.subtotal_rsd is distinct from old.subtotal_rsd
      or new.delivery_fee_rsd is distinct from old.delivery_fee_rsd
      or new.total_rsd is distinct from old.total_rsd
      or new.customer_name is distinct from old.customer_name
      or new.email is distinct from old.email
      or new.phone is distinct from old.phone
      or new.street is distinct from old.street
      or new.city is distinct from old.city
      or new.postal_code is distinct from old.postal_code
      or new.delivery_method is distinct from old.delivery_method) then
    raise exception 'Accepted preorder snapshot is immutable';
  end if;
  return new;
end $$;
do $$ begin
  if not exists (select 1 from pg_trigger where tgname = 'protect_preorder_contract_snapshot' and tgrelid = 'public.orders'::regclass) then
    create trigger protect_preorder_contract_snapshot before update on public.orders
      for each row execute function public.protect_preorder_contract_snapshot();
  end if;
end $$;

alter table public.preorder_tasks enable row level security;
alter table public.preorder_order_events enable row level security;
alter table public.preorder_withdrawals enable row level security;
alter table public.preorder_rate_limits enable row level security;
revoke all on public.preorder_tasks, public.preorder_order_events, public.preorder_withdrawals, public.preorder_rate_limits from anon, authenticated;
grant all on public.preorder_tasks, public.preorder_order_events, public.preorder_withdrawals, public.preorder_rate_limits to service_role;
commit;
