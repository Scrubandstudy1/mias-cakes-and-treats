-- Replace individual time slots with opening and closing hours.
alter table public.weekly_availability
  add column if not exists opens_at time,
  add column if not exists closes_at time;

-- Existing time-slot data is retained for backwards compatibility, but new bookings
-- are validated against the opening/closing range.
create or replace function public.validate_mia_order_booking()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  local_booking timestamp;
  booking_day smallint;
  day_config public.weekly_availability%rowtype;
  settings_row public.booking_settings%rowtype;
begin
  local_booking := new.preferred_datetime at time zone 'Africa/Lusaka';
  booking_day := extract(dow from local_booking)::smallint;

  select * into settings_row
  from public.booking_settings
  where id = 1;

  if not coalesce(settings_row.bookings_open, false) then
    raise exception 'Online bookings are temporarily closed.';
  end if;

  if local_booking::date < (now() at time zone 'Africa/Lusaka')::date
      + coalesce(settings_row.minimum_notice_days, 7) then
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

  if not found or not day_config.is_available
      or day_config.opens_at is null or day_config.closes_at is null then
    raise exception 'The selected day is unavailable.';
  end if;

  if local_booking::time < day_config.opens_at
      or local_booking::time >= day_config.closes_at then
    raise exception 'The selected time is outside Mia''s opening hours.';
  end if;

  return new;
end;
$$;
