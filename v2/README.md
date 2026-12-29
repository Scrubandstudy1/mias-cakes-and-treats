# Mia's Cakes & Treats — Version 2

A clean rebuild of the bakery website in an isolated application folder.

## Confirmed product decisions
- New visual identity: warm editorial artisan-bakery direction using parchment, cocoa, clay and sage tones.
- Customer orders are requests, not automatically confirmed bookings.
- Customers submit a preferred date and time; Mia manually reviews and confirms or proposes an alternative.
- The existing production website remains untouched during development.

## Stack
- Next.js App Router
- React
- Supabase (database and authentication)
- Vercel (hosting)
- GitHub (source control)

## Local development
Run `npm install` then `npm run dev`.

## Planned build sequence
1. Foundation, environment configuration and Supabase client.
2. Data model and secure admin authentication.
3. Public storefront and dynamic menu.
4. Order request flow and admin order management.
5. Reviews, contact settings and celebration mode.
6. Responsive QA and production launch.

The current first milestone is the visual and application shell only. Database-backed functionality is not yet implemented.
