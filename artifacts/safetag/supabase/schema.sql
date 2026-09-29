-- SafeTag — bootstrap Supabase schema.\n-- Production deployments must also apply every file under supabase/migrations/.\n-- This file is retained for reference/bootstrap use; migration files are authoritative.
--
-- How to apply:
--   1. Open your Supabase project dashboard → SQL Editor.
--   2. Paste this entire file and run it once (safe to re-run — every
--      statement is idempotent).
--   3. In Authentication → Providers, enable "Google" and add your Google
--      OAuth client ID/secret (from Google Cloud Console). Set the
--      authorized redirect URI to the value Supabase shows on that page
--      (usually https://<project-ref>.supabase.co/auth/v1/callback).
--
-- Tables: users, items, scans, messages, notifications.
-- Storage: "item-images" public-read bucket, writes scoped to
--   {auth.uid()}/{filename}.

-- ---------------------------------------------------------------------------
-- Extensions
-- ---------------------------------------------------------------------------
create extension if not exists "pgcrypto"; -- for gen_random_uuid()

-- ---------------------------------------------------------------------------
-- Shared trigger: keep `updated_at` current on every UPDATE.
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Table: users
-- Mirrors auth.users with the profile fields the app actually needs.
-- A row is created automatically for every new auth.users signup (see
-- trigger below), so it stays in sync for email/password and OAuth (Google).
-- ---------------------------------------------------------------------------
create table if not exists public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.users add column if not exists updated_at timestamptz not null default now();

drop trigger if exists set_users_updated_at on public.users;
create trigger set_users_updated_at
  before update on public.users
  for each row execute procedure public.set_updated_at();

-- Keep public.users in sync whenever someone signs up via Supabase Auth
-- (email/password or Google OAuth).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.users (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Table: items
-- A physical item a user has registered and tagged with a QR code.
-- ---------------------------------------------------------------------------
create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  name text not null,
  description text,
  category text,
  brand text,
  color text,
  status text not null default 'active' check (status in ('active', 'lost', 'recovered')),
  image_url text,
  -- Secure, unguessable identifier encoded into the item's QR code (never a
  -- sequential id). Regenerating a QR issues a brand-new token, invalidating
  -- the old one.
  qr_token uuid not null default gen_random_uuid(),
  qr_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Additive, idempotent migrations for projects that already ran an earlier
-- version of this file.
alter table public.items add column if not exists qr_token uuid not null default gen_random_uuid();
alter table public.items add column if not exists qr_active boolean not null default true;
alter table public.items drop column if exists qr_code;

do $mig$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'items_qr_token_key'
  ) then
    alter table public.items add constraint items_qr_token_key unique (qr_token);
  end if;
end $mig$;

create index if not exists items_user_id_idx on public.items (user_id);
create index if not exists items_qr_token_idx on public.items (qr_token);

drop trigger if exists set_items_updated_at on public.items;
create trigger set_items_updated_at
  before update on public.items
  for each row execute procedure public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Table: scans
-- A record of someone scanning an item's QR code (e.g. a finder).
-- ---------------------------------------------------------------------------
create table if not exists public.scans (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items (id) on delete cascade,
  scanned_by uuid references public.users (id) on delete set null,
  location text,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists scans_item_id_idx on public.scans (item_id);

drop trigger if exists set_scans_updated_at on public.scans;
create trigger set_scans_updated_at
  before update on public.scans
  for each row execute procedure public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Table: messages
-- Anonymous back-and-forth between an item owner and a finder, tied to a scan.
-- ---------------------------------------------------------------------------
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  scan_id uuid not null references public.scans (id) on delete cascade,
  sender_id uuid references public.users (id) on delete set null,
  content text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists messages_scan_id_idx on public.messages (scan_id);

drop trigger if exists set_messages_updated_at on public.messages;
create trigger set_messages_updated_at
  before update on public.messages
  for each row execute procedure public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Table: notifications
-- In-app notifications for a user (e.g. "your item was scanned").
-- ---------------------------------------------------------------------------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  item_id uuid references public.items (id) on delete cascade,
  type text not null,
  title text not null,
  body text,
  read boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists notifications_user_id_idx on public.notifications (user_id);

drop trigger if exists set_notifications_updated_at on public.notifications;
create trigger set_notifications_updated_at
  before update on public.notifications
  for each row execute procedure public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.users enable row level security;
alter table public.items enable row level security;
alter table public.scans enable row level security;
alter table public.messages enable row level security;
alter table public.notifications enable row level security;

-- users: a user can only view/update their own profile row.
drop policy if exists "Users can view own profile" on public.users;
create policy "Users can view own profile"
  on public.users for select
  using (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.users;
create policy "Users can update own profile"
  on public.users for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- items: full CRUD, but only on rows the authenticated user owns.
drop policy if exists "Users can view own items" on public.items;
create policy "Users can view own items"
  on public.items for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own items" on public.items;
create policy "Users can insert own items"
  on public.items for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own items" on public.items;
create policy "Users can update own items"
  on public.items for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own items" on public.items;
create policy "Users can delete own items"
  on public.items for delete
  using (auth.uid() = user_id);

-- scans: scan rows are created by protected QR/finder RPCs.
drop policy if exists "Item owners can view scans" on public.scans;
create policy "Item owners can view scans"
  on public.scans for select
  using (
    exists (
      select 1 from public.items
      where items.id = scans.item_id
        and items.user_id = auth.uid()
    )
  );

drop policy if exists "Authenticated users can create scans" on public.scans;

-- messages: only the item owner or the original sender can read a thread;
-- either party may post a new message as themselves once the scan/thread
-- exists.
drop policy if exists "Thread participants can view messages" on public.messages;
create policy "Thread participants can view messages"
  on public.messages for select
  using (
    auth.uid() = sender_id
    or exists (
      select 1 from public.scans
      join public.items on items.id = scans.item_id
      where scans.id = messages.scan_id
        and items.user_id = auth.uid()
    )
  );

drop policy if exists "Sender can send messages" on public.messages;
create policy "Sender can send messages"
  on public.messages for insert
  with check (auth.uid() = sender_id);

-- notifications: a user can only see and update (e.g. mark read) their own
-- notifications. Inserts are expected to come from trusted backend logic
-- (service role), which bypasses RLS.
drop policy if exists "Users can view own notifications" on public.notifications;
create policy "Users can view own notifications"
  on public.notifications for select
  using (auth.uid() = user_id);

drop policy if exists "Users can update own notifications" on public.notifications;
create policy "Users can update own notifications"
  on public.notifications for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- Storage: "item-images" bucket for user-uploaded item photos.
-- Public read (so QR/finder pages can display the photo without auth), but
-- writes are restricted to the authenticated owner, scoped to the folder
-- path convention `{auth.uid()}/{filename}` enforced via the policies below.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('item-images', 'item-images', true)
on conflict (id) do update set public = excluded.public;

drop policy if exists "Item images are publicly readable" on storage.objects;
create policy "Item images are publicly readable"
  on storage.objects for select
  using (bucket_id = 'item-images');

drop policy if exists "Users can upload their own item images" on storage.objects;
create policy "Users can upload their own item images"
  on storage.objects for insert
  with check (
    bucket_id = 'item-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users can update their own item images" on storage.objects;
create policy "Users can update their own item images"
  on storage.objects for update
  using (
    bucket_id = 'item-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'item-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users can delete their own item images" on storage.objects;
create policy "Users can delete their own item images"
  on storage.objects for delete
  using (
    bucket_id = 'item-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );


-- ---------------------------------------------------------------------------
-- Physical QR sticker inventory
-- ---------------------------------------------------------------------------
create table if not exists public.qr_stickers (
  id uuid primary key default gen_random_uuid(),
  qr_token uuid not null unique default gen_random_uuid(),
  status text not null default 'available' check (status in ('available','reserved','delivered','registered','retired')),
  item_id uuid references public.items(id) on delete set null,
  user_id uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  assigned_at timestamptz,
  registered_at timestamptz
);
alter table public.qr_stickers enable row level security;
revoke all on table public.qr_stickers from anon, authenticated;
grant all on table public.qr_stickers to service_role;
create index if not exists qr_stickers_status_idx on public.qr_stickers(status);
create index if not exists qr_stickers_item_id_idx on public.qr_stickers(item_id);

-- New items are linked to a physical sticker. Existing item QR tokens are
-- backfilled into qr_stickers by migration 20260929020000.
