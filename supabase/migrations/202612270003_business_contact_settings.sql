-- Store the business WhatsApp destination in the database so Mia can change it
-- from the admin dashboard without editing website code.
create table if not exists public.business_settings (
  id smallint primary key default 1 check (id = 1),
  whatsapp_number text not null
    check (whatsapp_number ~ '^[1-9][0-9]{7,14}$'),
  updated_at timestamptz not null default now()
);

insert into public.business_settings (id, whatsapp_number)
values (1, '260971607591')
on conflict (id) do nothing;

alter table public.business_settings enable row level security;

drop policy if exists "Public can read business contact settings" on public.business_settings;
create policy "Public can read business contact settings"
  on public.business_settings for select
  using (true);

drop policy if exists "Mia admin can manage business contact settings" on public.business_settings;
create policy "Mia admin can manage business contact settings"
  on public.business_settings for all
  using (public.is_mia_admin())
  with check (public.is_mia_admin());
