create table if not exists public.uzbrdo_plays (
  visitor_hash text not null check (visitor_hash ~ '^[0-9a-f]{64}$'),
  ride_date date not null,
  ride_number integer not null check (ride_number between 1 and 999999),
  started_at timestamptz not null default now(),
  primary key (visitor_hash, ride_date)
);

create index if not exists uzbrdo_plays_ride_date_idx
on public.uzbrdo_plays (ride_date);

alter table public.uzbrdo_plays enable row level security;

revoke all on table public.uzbrdo_plays from anon, authenticated;
grant select, insert on table public.uzbrdo_plays to service_role;

create or replace view public.uzbrdo_play_stats
with (security_invoker = true)
as
select
  count(*) filter (
    where ride_date = (now() at time zone 'Europe/Belgrade')::date
  )::bigint as played_today,
  count(distinct visitor_hash)::bigint as played_total
from public.uzbrdo_plays;

revoke all on table public.uzbrdo_play_stats from public, anon, authenticated;
grant select on table public.uzbrdo_play_stats to service_role;

comment on table public.uzbrdo_plays is
  'One deduplicated Uzbrdo start per anonymous browser and Belgrade game day.';
comment on column public.uzbrdo_plays.visitor_hash is
  'SHA-256 hash of the game-local anonymous visitor identifier; the raw identifier is never stored.';
