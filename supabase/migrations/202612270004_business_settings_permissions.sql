-- Allow the public ordering page to read the business WhatsApp setting.
-- Authenticated admins can also manage it, subject to the existing RLS policy.
grant select on public.business_settings to anon, authenticated;
grant insert, update, delete on public.business_settings to authenticated;
