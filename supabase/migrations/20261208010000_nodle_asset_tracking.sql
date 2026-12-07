-- SafeTag Nodle BLE sighting ingestion.
-- This is additive: existing QR scan records and workflows are unchanged.

create table if not exists public.asset_beacon_bindings (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items(id) on delete cascade,
  provider text not null default 'nodle' check (provider = 'nodle'),
  fleet_identifier text not null,
  device_identifier text not null,
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider, fleet_identifier, device_identifier)
);

create index if not exists asset_beacon_bindings_item_id_idx
  on public.asset_beacon_bindings(item_id);

alter table public.asset_beacon_bindings enable row level security;
revoke all on table public.asset_beacon_bindings from anon;
grant select, insert, update, delete on table public.asset_beacon_bindings to authenticated;

drop policy if exists "Owners manage their item beacon bindings" on public.asset_beacon_bindings;
create policy "Owners manage their item beacon bindings"
  on public.asset_beacon_bindings for all to authenticated
  using (exists (
    select 1 from public.items i
    where i.id = asset_beacon_bindings.item_id and i.user_id = auth.uid()
  ))
  with check (exists (
    select 1 from public.items i
    where i.id = asset_beacon_bindings.item_id and i.user_id = auth.uid()
  ));

drop trigger if exists set_asset_beacon_bindings_updated_at on public.asset_beacon_bindings;
create trigger set_asset_beacon_bindings_updated_at
  before update on public.asset_beacon_bindings
  for each row execute function public.set_updated_at();

create table if not exists public.asset_sightings (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'nodle' check (provider = 'nodle'),
  provider_event_id text not null unique,
  binding_id uuid references public.asset_beacon_bindings(id) on delete set null,
  item_id uuid references public.items(id) on delete cascade,
  fleet_identifier text,
  device_identifier text not null,
  event_type text not null,
  latitude double precision,
  longitude double precision,
  accuracy double precision,
  rssi integer,
  observed_at timestamptz not null default now(),
  received_at timestamptz not null default now(),
  raw_payload jsonb not null default '{}'::jsonb,
  constraint asset_sightings_latitude_range check (latitude is null or latitude between -90 and 90),
  constraint asset_sightings_longitude_range check (longitude is null or longitude between -180 and 180),
  constraint asset_sightings_accuracy_nonnegative check (accuracy is null or accuracy >= 0)
);

create index if not exists asset_sightings_item_observed_idx
  on public.asset_sightings(item_id, observed_at desc);
create index if not exists asset_sightings_binding_observed_idx
  on public.asset_sightings(binding_id, observed_at desc);
create index if not exists asset_sightings_received_at_idx
  on public.asset_sightings(received_at desc);

alter table public.asset_sightings enable row level security;
revoke all on table public.asset_sightings from anon;
grant select on table public.asset_sightings to authenticated;

drop policy if exists "Owners view sightings for their items" on public.asset_sightings;
create policy "Owners view sightings for their items"
  on public.asset_sightings for select to authenticated
  using (item_id is not null and exists (
    select 1 from public.items i
    where i.id = asset_sightings.item_id and i.user_id = auth.uid()
  ));

-- Writes are service-role-only through the signed Nodle webhook.
revoke insert, update, delete on table public.asset_sightings from authenticated;
