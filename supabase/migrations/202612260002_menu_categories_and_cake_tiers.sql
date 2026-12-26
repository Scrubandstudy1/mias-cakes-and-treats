-- Expand MIA'S CAKES AND TREATS menu to support all treats and configurable cake tiers.
alter table public.products
  add column if not exists category text not null default 'Other Treats',
  add column if not exists tier_options jsonb not null default '[]'::jsonb;

alter table public.products
  drop constraint if exists products_tier_options_is_array;
alter table public.products
  add constraint products_tier_options_is_array
  check (jsonb_typeof(tier_options) = 'array');

-- Existing products remain visible in the menu under a sensible category.
update public.products
set category = case
  when lower(name) like '%cake%' then 'Cakes'
  when lower(name) like '%cupcake%' then 'Cupcakes'
  else coalesce(nullif(category, ''), 'Other Treats')
end
where category is null or category = 'Other Treats';

