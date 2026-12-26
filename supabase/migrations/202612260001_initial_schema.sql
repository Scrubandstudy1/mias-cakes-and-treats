-- MIA'S CAKES AND TREATS: initial database schema
-- Run this migration in the Supabase SQL Editor for project dpfjzapfxdwgealyywif.

create extension if not exists pgcrypto;

-- Admin identity is restricted to the owner's email.
create or replace function public.is_mia_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((auth.jwt() ->> 'email') = 'miascakesandtreats0@gmail.com', false);
$$;

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  price numeric(10,2) check (price is null or price >= 0),
  image_url text,
  is_available boolean not null default true,
  display_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.booking_settings (
  id integer primary key default 1 check (id = 1),
  bookings_open boolean not null default true,
  minimum_notice_days integer not null default 7 check (minimum_notice_days >= 7),
  updated_at timestamptz not null default now()
);

insert into public.booking_settings (id) values (1)
on conflict (id) do nothing;

-- One row per weekday: 0 = Sunday through 6 = Saturday.
-- time_slots is an array such as ["09:00", "11:00", "14:00"].
create table if not exists public.weekly_availability (
  weekday smallint primary key check (weekday between 0 and 6),
  is_available boolean not null default false,
  time_slots jsonb not null default '[]'::jsonb
    check (jsonb_typeof(time_slots) = 'array'),
  updated_at timestamptz not null default now()
);

insert into public.weekly_availability (weekday, is_available, time_slots)
select d, false, '[]'::jsonb
from generate_series(0, 6) as d
on conflict (weekday) do nothing;

create table if not exists public.blocked_dates (
  blocked_date date primary key,
  reason text,
  created_at timestamptz not null default now()
);

create table if not exists public.customer_orders (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null,
  customer_phone text not null,
  preferred_datetime timestamptz not null,
  order_notes text,
  allergy_information text,
  fulfilment_type text not null default 'collection'
    check (fulfilment_type in ('collection', 'delivery')),
  delivery_address text,
  status text not null default 'pending'
    check (status in ('pending', 'confirmed', 'in_progress', 'ready', 'completed', 'cancelled')),
  created_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.customer_orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  item_name text not null,
  quantity integer not null check (quantity between 1 and 500),
  unit_price numeric(10,2) check (unit_price is null or unit_price >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.customer_reviews (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null default 'Customer',
  review_text text not null check (char_length(review_text) between 3 and 1000),
  is_approved boolean not null default false,
  created_at timestamptz not null default now()
);

-- Validate booking status, the one-week minimum lead time, weekly hours,
-- and date-specific closures before accepting an order.
create or replace function public.validate_mia_order_booking()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  local_booking timestamp;
  booking_day smallint;
  booking_time text;
  day_config public.weekly_availability%rowtype;
  settings_row public.booking_settings%rowtype;
begin
  local_booking := new.preferred_datetime at time zone 'Africa/Lusaka';
  booking_day := extract(dow from local_booking)::smallint;
  booking_time := to_char(local_booking, 'HH24:MI');

  select * into settings_row
  from public.booking_settings
  where id = 1;

  if not coalesce(settings_row.bookings_open, false) then
    raise exception 'Online bookings are temporarily closed.';
  end if;

  if local_booking::date < (now() at time zone 'Africa/Lusaka')::date
      + settings_row.minimum_notice_days then
    raise exception 'Orders must be placed at least one week in advance.';
  end if;

  if exists (
    select 1 from public.blocked_dates
    where blocked_date = local_booking::date
  ) then
    raise exception 'The selected date is unavailable.';
  end if;

  select * into day_config
  from public.weekly_availability
  where weekday = booking_day;

  if not found or not day_config.is_available then
    raise exception 'The selected day is unavailable.';
  end if;

  if not (day_config.time_slots @> to_jsonb(booking_time)) then
    raise exception 'The selected time is unavailable.';
  end if;

  return new;
end;
$$;

drop trigger if exists validate_mia_order_booking on public.customer_orders;
create trigger validate_mia_order_booking
before insert on public.customer_orders
for each row execute function public.validate_mia_order_booking();

-- Enable row-level security on every application table.
alter table public.products enable row level security;
alter table public.booking_settings enable row level security;
alter table public.weekly_availability enable row level security;
alter table public.blocked_dates enable row level security;
alter table public.customer_orders enable row level security;
alter table public.order_items enable row level security;
alter table public.customer_reviews enable row level security;

-- Public website: read available products and booking options.
drop policy if exists "Public can read available products" on public.products;
create policy "Public can read available products"
on public.products for select to anon, authenticated
using (is_available = true or public.is_mia_admin());

drop policy if exists "Admin manages products" on public.products;
create policy "Admin manages products"
on public.products for all to authenticated
using (public.is_mia_admin())
with check (public.is_mia_admin());

drop policy if exists "Public can read booking settings" on public.booking_settings;
create policy "Public can read booking settings"
on public.booking_settings for select to anon, authenticated
using (true);

drop policy if exists "Admin manages booking settings" on public.booking_settings;
create policy "Admin manages booking settings"
on public.booking_settings for all to authenticated
using (public.is_mia_admin())
with check (public.is_mia_admin());

drop policy if exists "Public can read weekly availability" on public.weekly_availability;
create policy "Public can read weekly availability"
on public.weekly_availability for select to anon, authenticated
using (true);

drop policy if exists "Admin manages weekly availability" on public.weekly_availability;
create policy "Admin manages weekly availability"
on public.weekly_availability for all to authenticated
using (public.is_mia_admin())
with check (public.is_mia_admin());

drop policy if exists "Public can read blocked dates" on public.blocked_dates;
create policy "Public can read blocked dates"
on public.blocked_dates for select to anon, authenticated
using (true);

drop policy if exists "Admin manages blocked dates" on public.blocked_dates;
create policy "Admin manages blocked dates"
on public.blocked_dates for all to authenticated
using (public.is_mia_admin())
with check (public.is_mia_admin());

-- Customers may submit orders but cannot read or alter any order records.
drop policy if exists "Public can place orders" on public.customer_orders;
create policy "Public can place orders"
on public.customer_orders for insert to anon, authenticated
with check (
  char_length(trim(customer_name)) between 1 and 120
  and char_length(trim(customer_phone)) between 5 and 40
);

drop policy if exists "Admin manages orders" on public.customer_orders;
create policy "Admin manages orders"
on public.customer_orders for all to authenticated
using (public.is_mia_admin())
with check (public.is_mia_admin());

-- A narrowly scoped security-definer helper lets the public order-item
-- insert policy verify a parent order without granting public order reads.
create or replace function public.mia_order_exists(order_uuid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.customer_orders
    where id = order_uuid
  );
$$;
grant execute on function public.mia_order_exists(uuid) to anon, authenticated;

drop policy if exists "Public can add items to orders" on public.order_items;
create policy "Public can add items to orders"
on public.order_items for insert to anon, authenticated
with check (
  quantity between 1 and 500
  and public.mia_order_exists(order_id)
);

drop policy if exists "Admin manages order items" on public.order_items;
create policy "Admin manages order items"
on public.order_items for all to authenticated
using (public.is_mia_admin())
with check (public.is_mia_admin());

-- Public can submit reviews; only approved reviews are visible publicly.
drop policy if exists "Public can read approved reviews" on public.customer_reviews;
create policy "Public can read approved reviews"
on public.customer_reviews for select to anon, authenticated
using (is_approved = true or public.is_mia_admin());

drop policy if exists "Public can submit reviews" on public.customer_reviews;
create policy "Public can submit reviews"
on public.customer_reviews for insert to anon, authenticated
with check (
  is_approved = false
  and char_length(trim(review_text)) between 3 and 1000
  and char_length(trim(customer_name)) between 1 and 120
);

drop policy if exists "Admin manages reviews" on public.customer_reviews;
create policy "Admin manages reviews"
on public.customer_reviews for all to authenticated
using (public.is_mia_admin())
with check (public.is_mia_admin());

grant usage on schema public to anon, authenticated;
grant select on public.products, public.booking_settings, public.weekly_availability,
  public.blocked_dates, public.customer_reviews to anon, authenticated;
grant insert on public.customer_orders, public.order_items, public.customer_reviews
  to anon, authenticated;
grant select, insert, update, delete on public.products, public.booking_settings,
  public.weekly_availability, public.blocked_dates, public.customer_orders,
  public.order_items, public.customer_reviews to authenticated;

