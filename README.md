# Cravo Prime - Multi-tenant Restaurant Ordering (React + Vite + Supabase)

Modern starter scaffold for:
- **Restaurant app**: subscription onboarding, setup, dashboard, QR/subdomain management
- **Client app**: menu browsing, profile capture, checkout, order status tracking
- **Admin app**: platform-level restaurant and subscription monitoring

## Tech
- React + TypeScript + Vite
- Tailwind CSS (v4 via `@tailwindcss/vite`)
- Supabase client (`@supabase/supabase-js`)
- React Router

## Start
1. Install dependencies:
   - `npm install`
2. Add env vars:
   - copy `.env.example` to `.env`
3. Run:
   - `npm run dev`

## Project Structure
```text
src/
  components/ui/          # shared premium UI blocks
  data/                   # mock data for initial screens
  features/
    admin/pages/          # admin dashboard pages
    client/pages/         # menu, auth prompt, checkout, status
    restaurant/pages/     # onboarding and operations dashboard
  lib/                    # Supabase client and service helpers
  routes/                 # route map
  types/                  # domain entities
  App.tsx
  index.css
  main.tsx
```

## Next Supabase Steps
- Create tables: `tenants`, `restaurants`, `menu_items`, `deals`, `customers`, `orders`, `order_items`, `subscriptions`.
- Enable RLS on all exposed tables.
- Add role-aware policies for `admin`, `restaurant`, and `client`.
- Add edge function/webhook for subscription billing events.
- Add subdomain routing strategy and tenant resolution middleware at hosting layer.

## Added in this resume
- `supabase/schema.sql` now includes:
  - Full multi-tenant schema
  - Restaurant/client/admin-friendly entities
  - RLS enabled on all exposed tables
  - Policies for tenant-member access and public menu reads
- Frontend tenant/session scaffold:
  - `src/context/AppSessionContext.tsx`
  - `src/lib/tenant.ts`
  - `src/lib/api.ts`
  - Header now shows active tenant slug from subdomain
- Role-based auth UI and guards:
  - `src/features/auth/pages/LoginPage.tsx`
  - `src/features/auth/pages/SignupPage.tsx`
  - `src/routes/RouteGuards.tsx`
  - Protected routes for `client`, `restaurant`, and `admin`
- Auto bootstrap for restaurant signup:
  - Creates tenant + owner membership + restaurant shell record
- Client order flow now persists:
  - Auth prompt saves profile data
  - Checkout creates `customers`, `orders`, and `order_items`
  - Status page displays generated order number

## Applying SQL
Run `supabase/schema.sql` in your Supabase SQL editor, then seed `tenants`, `restaurants`, `subscription_plans`, and menu data.

## Storage for menu images
- The schema now creates bucket `menu-images` and related storage policies.
- If upload says **Bucket not found**, re-run `supabase/schema.sql` in Supabase SQL editor to apply latest storage setup.
