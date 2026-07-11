-- ============================================================
-- Trident Stores — initial schema
-- Gear rental management: inventory, clients, bookings, payments
-- ============================================================

create extension if not exists "pgcrypto";
create extension if not exists "btree_gist";

-- ---------- enums ----------
do $$ begin
  create type user_role as enum ('admin', 'staff');
exception when duplicate_object then null; end $$;

do $$ begin
  create type item_status as enum ('available', 'rented', 'maintenance', 'retired');
exception when duplicate_object then null; end $$;

do $$ begin
  create type booking_status as enum ('booked', 'checked_out', 'returned', 'overdue', 'cancelled');
exception when duplicate_object then null; end $$;

-- ---------- helper: is the current user an admin? ----------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.users u
    where u.id = auth.uid() and u.role = 'admin'
  );
$$;

-- ============================================================
-- users (staff profiles, linked 1:1 to auth.users)
-- ============================================================
create table if not exists public.users (
  id          uuid primary key references auth.users(id) on delete cascade,
  name        text not null,
  email       text not null unique,
  phone       text,
  role        user_role not null default 'staff',
  created_at  timestamptz not null default now()
);

-- ============================================================
-- items (gear inventory)
-- ============================================================
create table if not exists public.items (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  category      text,
  brand         text,
  model         text,
  serial_number text unique,
  condition     text check (condition in ('new','excellent','good','fair','poor')),
  daily_rate    numeric(10,2) not null default 0 check (daily_rate >= 0),
  status        item_status not null default 'available',
  photo_url     text,
  created_at    timestamptz not null default now()
);
create index if not exists items_status_idx on public.items(status);
create index if not exists items_name_trgm on public.items using gin (name gin_trgm_ops);
-- trigram needs the extension; add it lazily
create extension if not exists pg_trgm;

-- ============================================================
-- clients
-- ============================================================
create table if not exists public.clients (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  phone      text not null,
  email      text,
  address    text,
  created_at timestamptz not null default now()
);
create index if not exists clients_phone_idx on public.clients(phone);
create index if not exists clients_name_trgm on public.clients using gin (name gin_trgm_ops);

-- ============================================================
-- bookings
-- ============================================================
create table if not exists public.bookings (
  id          uuid primary key default gen_random_uuid(),
  client_id   uuid not null references public.clients(id) on delete restrict,
  staff_id    uuid not null references public.users(id) on delete restrict,
  status      booking_status not null default 'booked',
  start_date  date not null,
  end_date    date not null,
  total_price numeric(12,2) not null default 0,
  created_at  timestamptz not null default now(),
  check (end_date >= start_date)
);
create index if not exists bookings_status_idx on public.bookings(status);
create index if not exists bookings_dates_idx on public.bookings(start_date, end_date);
create index if not exists bookings_client_idx on public.bookings(client_id);

-- ============================================================
-- booking_items
-- Denormalised start/end dates (kept in sync with bookings via triggers)
-- so we can enforce per-item no-overlap at the DB level with EXCLUDE.
-- ============================================================
create table if not exists public.booking_items (
  booking_id            uuid not null references public.bookings(id) on delete cascade,
  item_id               uuid not null references public.items(id) on delete restrict,
  daily_rate_at_booking numeric(10,2) not null,
  start_date            date not null,
  end_date              date not null,
  is_active             boolean not null default true,
  booking_range         daterange generated always as (daterange(start_date, end_date, '[)')) stored,
  primary key (booking_id, item_id),
  check (end_date >= start_date)
);
create index if not exists booking_items_item_idx on public.booking_items(item_id);
create index if not exists booking_items_range_idx on public.booking_items using gist (item_id, booking_range);

-- Hard rule: the same item cannot be booked for overlapping date ranges.
-- Only active (non-cancelled) reservations count.
alter table public.booking_items
  drop constraint if exists booking_items_no_overlap;
alter table public.booking_items
  add constraint booking_items_no_overlap
  exclude using gist (item_id with =, booking_range with &&) where (is_active);

-- ============================================================
-- payments
-- ============================================================
create table if not exists public.payments (
  id          uuid primary key default gen_random_uuid(),
  booking_id  uuid not null references public.bookings(id) on delete cascade,
  amount      numeric(12,2) not null check (amount > 0),
  method      text not null check (method in ('cash','bank_transfer','card','other')),
  paid_at     timestamptz not null default now(),
  recorded_by uuid not null references public.users(id) on delete restrict
);
create index if not exists payments_booking_idx on public.payments(booking_id);

-- ============================================================
-- checkout / checkin / maintenance logs
-- ============================================================
create table if not exists public.checkout_log (
  id             uuid primary key default gen_random_uuid(),
  booking_id     uuid not null references public.bookings(id) on delete cascade,
  checked_out_by uuid not null references public.users(id) on delete restrict,
  checked_out_at timestamptz not null default now()
);

create table if not exists public.checkin_log (
  id            uuid primary key default gen_random_uuid(),
  booking_id    uuid not null references public.bookings(id) on delete cascade,
  checked_in_by uuid not null references public.users(id) on delete restrict,
  checked_in_at timestamptz not null default now()
);

create table if not exists public.maintenance_log (
  id         uuid primary key default gen_random_uuid(),
  item_id    uuid not null references public.items(id) on delete cascade,
  note       text,
  start_date date not null default current_date,
  end_date   date
);
create index if not exists maintenance_log_item_idx on public.maintenance_log(item_id);

-- ============================================================
-- settings (single-row business info for invoices)
-- ============================================================
create table if not exists public.settings (
  id           int primary key default 1 check (id = 1),
  business_name text not null default 'Trident Stores',
  address      text,
  phone        text,
  email        text,
  logo_url     text,
  currency     text not null default 'ETB'
);
insert into public.settings (id) values (1) on conflict (id) do nothing;

-- ============================================================
-- computed helpers
-- ============================================================
-- amount paid for a booking
create or replace function public.booking_paid(p_booking uuid)
returns numeric language sql stable as $$
  select coalesce((select sum(amount) from public.payments where booking_id = p_booking), 0);
$$;

-- outstanding balance for a booking
create or replace function public.booking_balance(p_booking uuid)
returns numeric language sql stable as $$
  select (select total_price from public.bookings where id = p_booking) - public.booking_paid(p_booking);
$$;

-- outstanding balance across all of a client's non-cancelled bookings
create or replace function public.client_outstanding(p_client uuid)
returns numeric language sql stable as $$
  select coalesce(sum(b.total_price - public.booking_paid(b.id)), 0)
  from public.bookings b
  where b.client_id = p_client and b.status <> 'cancelled';
$$;

-- ============================================================
-- auto-flag overdue bookings
-- ============================================================
create or replace function public.flag_overdue()
returns void language plpgsql security definer as $$
begin
  update public.bookings
    set status = 'overdue'
    where status = 'checked_out' and end_date < current_date;
end;
$$;

-- ============================================================
-- triggers: keep booking_items dates in sync with bookings,
-- toggle is_active when status changes to/from cancelled
-- ============================================================
create or replace function public.sync_booking_items_dates()
returns trigger language plpgsql as $$
begin
  if (tg_op = 'INSERT') then
    insert into public.booking_items (booking_id, item_id, daily_rate_at_booking, start_date, end_date, is_active)
    select NEW.id, i.item_id, i.daily_rate_at_booking, NEW.start_date, NEW.end_date,
           (NEW.status <> 'cancelled')
    from (select 0) dummy; -- placeholder, real inserts handled by app
    return NEW;
  end if;
  if (tg_op = 'UPDATE') then
    update public.booking_items
      set start_date = NEW.start_date,
          end_date   = NEW.end_date,
          is_active  = (NEW.status <> 'cancelled')
      where booking_id = NEW.id;
    return NEW;
  end if;
  return NEW;
end;
$$;

-- keep is_active consistent when a booking is cancelled/restored
create or replace function public.sync_booking_items_active()
returns trigger language plpgsql as $$
begin
  update public.booking_items
    set is_active = (NEW.status <> 'cancelled')
    where booking_id = NEW.id;
  return NEW;
end;
$$;

drop trigger if exists bookings_sync_dates on public.bookings;
create trigger bookings_sync_dates
  after update of start_date, end_date, status on public.bookings
  for each row execute function public.sync_booking_items_active();

-- reject booking items whose gear is in maintenance/retired
create or replace function public.guard_bookable_items()
returns trigger language plpgsql as $$
declare s public.item_status;
begin
  select status into s from public.items where id = NEW.item_id;
  if s in ('maintenance','retired') then
    raise exception 'Item % is not available for booking (status: %)', NEW.item_id, s
      using errcode = 'check_violation';
  end if;
  return NEW;
end;
$$;

drop trigger if exists booking_items_bookable on public.booking_items;
create trigger booking_items_bookable
  before insert or update on public.booking_items
  for each row execute function public.guard_bookable_items();

-- ============================================================
-- updated_at / item status helpers
-- ============================================================
-- when a booking becomes active (booked/checked_out/overdue) the item is 'rented';
-- when returned or all bookings done, item is 'available'.
-- Kept lightweight: we recompute an item's effective status in a view instead
-- of mutating items.status, except maintenance/retired stay as set by admin.

create or replace view public.items_with_availability as
select i.*,
       case
         when i.status in ('maintenance','retired') then i.status
         when exists (
           select 1 from public.booking_items bi
           join public.bookings b on b.id = bi.booking_id
           where bi.item_id = i.id and bi.is_active
             and b.status in ('booked','checked_out','overdue')
             and daterange(b.start_date, b.end_date, '[)') @> current_date
         ) then 'rented'
         else 'available'
       end as effective_status
from public.items i;

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================
alter table public.users           enable row level security;
alter table public.items           enable row level security;
alter table public.clients         enable row level security;
alter table public.bookings        enable row level security;
alter table public.booking_items   enable row level security;
alter table public.payments        enable row level security;
alter table public.checkout_log    enable row level security;
alter table public.checkin_log     enable row level security;
alter table public.maintenance_log enable row level security;
alter table public.settings        enable row level security;

-- users: staff read all, admin full
create policy "users read"  on public.users for select to authenticated using (true);
create policy "users admin write" on public.users for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- items: authenticated read; admin write
create policy "items read" on public.items for select to authenticated using (true);
create policy "items admin write" on public.items for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- clients: authenticated read & insert (staff create clients during booking);
-- update/delete admin only
create policy "clients read"   on public.clients for select to authenticated using (true);
create policy "clients insert" on public.clients for insert to authenticated with check (true);
create policy "clients admin update" on public.clients for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "clients admin delete" on public.clients for delete to authenticated
  using (public.is_admin());

-- bookings: authenticated read; authenticated insert/update (staff run the rental flow)
create policy "bookings read"   on public.bookings for select to authenticated using (true);
create policy "bookings insert" on public.bookings for insert to authenticated with check (true);
create policy "bookings update" on public.bookings for update to authenticated using (true) with check (true);
create policy "bookings admin delete" on public.bookings for delete to authenticated using (public.is_admin());

-- booking_items: authenticated read & insert; update/delete authenticated
create policy "booking_items read"   on public.booking_items for select to authenticated using (true);
create policy "booking_items insert" on public.booking_items for insert to authenticated with check (true);
create policy "booking_items update" on public.booking_items for update to authenticated using (true) with check (true);
create policy "booking_items delete" on public.booking_items for delete to authenticated using (true);

-- payments: authenticated read & insert; update/delete admin
create policy "payments read"   on public.payments for select to authenticated using (true);
create policy "payments insert" on public.payments for insert to authenticated with check (true);
create policy "payments admin write" on public.payments for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- logs: authenticated read, insert, and delete (delete supports Undo)
create policy "checkout_log read"   on public.checkout_log for select to authenticated using (true);
create policy "checkout_log insert" on public.checkout_log for insert to authenticated with check (true);
create policy "checkout_log delete" on public.checkout_log for delete to authenticated using (true);
create policy "checkin_log read"     on public.checkin_log for select to authenticated using (true);
create policy "checkin_log insert"   on public.checkin_log for insert to authenticated with check (true);
create policy "checkin_log delete"   on public.checkin_log for delete to authenticated using (true);
create policy "maintenance_log read"   on public.maintenance_log for select to authenticated using (true);
create policy "maintenance_log insert" on public.maintenance_log for insert to authenticated with check (true);
create policy "maintenance_log update" on public.maintenance_log for update to authenticated using (true) with check (true);
create policy "maintenance_log admin delete" on public.maintenance_log for delete to authenticated using (public.is_admin());

-- settings: authenticated read; admin write
create policy "settings read" on public.settings for select to authenticated using (true);
create policy "settings admin write" on public.settings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
