# V2 data model

## Core records
- **categories**: customer-facing menu groupings.
- **products**: individual menu products, optionally assigned to a category.
- **product_variations**: unlimited rows per product, each with its own label, optional size/flavour, price and availability.
- **orders**: customer contact details, requested date/time, notes and manual-confirmation status.
- **order_items**: immutable order-time snapshots of product name, variation, unit price and quantity.
- **reviews**: customer feedback, published by an admin.
- **site_settings**: editable business profile, contact details and celebration settings.
- **admin_users**: allow-listed Supabase Auth user IDs authorised to manage the dashboard.

## Order lifecycle
1. Customer submits a request. It starts as `pending`.
2. Mia reviews the requested date/time and details.
3. Mia marks it `confirmed`, `declined`, or suggests another date through direct customer contact.
4. After fulfilment, Mia marks it `completed`.
5. Customers do not get automatic booking confirmation.

## Security
Row Level Security is enabled on all application tables. Public users can read active menu data and published reviews, and insert pending order requests. Only allow-listed authenticated administrators can read/manage orders and write to the administration tables.

The order submission UI should use a server-side endpoint that validates product/variation IDs, current prices and availability, calculates totals server-side, then inserts the order and item snapshots. Do not trust client-submitted prices or totals.

## Setup still required
- Create a new Supabase project for V2.
- Run `supabase/migrations/0001_initial_schema.sql` in its SQL editor.
- Add the Supabase URL and anon/publishable key to the Vercel V2 project's environment variables.
- Create Mia's Auth account, then add that account UUID to `public.admin_users`.
- Configure email/WhatsApp notification delivery separately; no notification provider is configured yet.
