# Vesta Store — production backend

The current GitHub Pages site is a static front-end. It cannot safely store shared products/orders or process online payments by itself. This folder adds a Supabase backend foundation.

## What this backend provides
- Shared product catalog and stock
- Central order and order-item records
- Admin-only product/order access through Supabase Auth + RLS
- Server-side order validation and stock checks

## Setup required once (owner action)
1. Create a free project at https://supabase.com/dashboard
2. In SQL Editor, run `schema.sql`.
3. Create an Auth user for the store owner (Authentication → Users).
4. Copy that user's UUID and run the INSERT statement at the bottom of `schema.sql`.
5. Deploy the Edge Function in `functions/create-order/index.ts` as `create-order`.
6. Set the function secrets `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in Supabase. Never put the service-role key in the website.
7. Provide the project URL and anon/public key for the front-end connection.

## Important
- Payment gateway integration is not included yet. A real Iranian gateway requires a merchant account and provider credentials.
- Do not use the old browser-only admin password for real customer data.
- The order function currently records orders and decrements stock. For high-volume production, replace the sequential stock update with a single PostgreSQL transaction/RPC to guarantee concurrency safety.
