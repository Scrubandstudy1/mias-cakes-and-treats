-- Seasonal celebration controls for MIA'S CAKES AND TREATS.
-- Fixed annual dates are calculated automatically in the website.
-- These flags let Mia independently enable optional lunar-calendar themes.
alter table public.business_settings
  add column if not exists ramadan_theme_enabled boolean not null default false,
  add column if not exists eid_fitr_theme_enabled boolean not null default false,
  add column if not exists eid_adha_theme_enabled boolean not null default false;

update public.business_settings
set ramadan_theme_enabled = coalesce(ramadan_theme_enabled, false),
    eid_fitr_theme_enabled = coalesce(eid_fitr_theme_enabled, false),
    eid_adha_theme_enabled = coalesce(eid_adha_theme_enabled, false)
where id = 1;
