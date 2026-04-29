-- Cravo Prime multi-tenant schema (apply in Supabase SQL editor)
-- Safe authorization note:
-- - Policies use auth.uid() and tenant membership tables.
-- - No policy relies on user_metadata claims.

create extension if not exists "pgcrypto";

insert into storage.buckets (id, name, public)
values ('menu-images', 'menu-images', true)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('restaurant-branding', 'restaurant-branding', true)
on conflict (id) do nothing;

create table if not exists public.tenants (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  subdomain text not null unique,
  status text not null default 'active' check (status in ('active', 'paused', 'cancelled')),
  created_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  role text not null check (role in ('admin', 'restaurant_owner', 'client')),
  created_at timestamptz not null default now()
);

create table if not exists public.tenant_memberships (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  membership_role text not null check (membership_role in ('owner', 'manager', 'staff')),
  created_at timestamptz not null default now(),
  unique (tenant_id, user_id)
);

create table if not exists public.restaurants (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null unique references public.tenants(id) on delete cascade,
  name text not null,
  phone text,
  email text,
  address text,
  open_hours text,
  delivery_eta_minutes int not null default 35,
  qr_code_url text,
  brand_logo_url text,
  created_at timestamptz not null default now()
);

alter table public.restaurants add column if not exists brand_logo_url text;

create table if not exists public.subscription_plans (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  monthly_price numeric(10, 2) not null default 0
);

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null unique references public.tenants(id) on delete cascade,
  plan_id uuid not null references public.subscription_plans(id),
  status text not null check (status in ('trialing', 'active', 'past_due', 'cancelled')),
  starts_at timestamptz not null default now(),
  ends_at timestamptz
);

create table if not exists public.menu_categories (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  name text not null,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  unique (tenant_id, name)
);

create table if not exists public.menu_items (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  category_id uuid references public.menu_categories(id) on delete set null,
  name text not null,
  description text,
  price numeric(10, 2) not null,
  image_url text,
  is_available boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

alter table public.menu_items add column if not exists sort_order int not null default 0;

create table if not exists public.deals (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  menu_item_id uuid references public.menu_items(id) on delete set null,
  title text not null,
  deal_price numeric(10, 2),
  description text,
  discount_label text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.deals add column if not exists menu_item_id uuid references public.menu_items(id) on delete set null;
alter table public.deals add column if not exists deal_price numeric(10, 2);

create table if not exists public.deal_items (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null references public.deals(id) on delete cascade,
  menu_item_id uuid not null references public.menu_items(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (deal_id, menu_item_id)
);

create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  full_name text not null,
  phone text not null,
  email text,
  address text not null,
  auth_user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  customer_id uuid not null references public.customers(id),
  order_number text not null,
  status text not null check (status in ('confirmed', 'preparing', 'assigned', 'on_the_way', 'delivered', 'cancelled')),
  payment_status text not null check (payment_status in ('pending', 'paid', 'failed', 'refunded')),
  total_amount numeric(10, 2) not null,
  delivery_eta_minutes int not null default 35,
  created_at timestamptz not null default now(),
  unique (tenant_id, order_number)
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  menu_item_id uuid references public.menu_items(id),
  item_name text not null,
  quantity int not null check (quantity > 0),
  unit_price numeric(10, 2) not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_menu_items_tenant on public.menu_items(tenant_id);
create index if not exists idx_deals_tenant on public.deals(tenant_id);
create index if not exists idx_orders_tenant on public.orders(tenant_id);
create index if not exists idx_customers_tenant on public.customers(tenant_id);

alter table public.tenants enable row level security;
alter table public.profiles enable row level security;
alter table public.tenant_memberships enable row level security;
alter table public.restaurants enable row level security;
alter table public.subscription_plans enable row level security;
alter table public.subscriptions enable row level security;
alter table public.menu_categories enable row level security;
alter table public.menu_items enable row level security;
alter table public.deals enable row level security;
alter table public.deal_items enable row level security;
alter table public.customers enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

create or replace function public.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists(
    select 1
    from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  );
$$;

create or replace function public.is_tenant_member(target_tenant uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists(
    select 1
    from public.tenant_memberships tm
    where tm.user_id = auth.uid() and tm.tenant_id = target_tenant
  );
$$;

drop policy if exists tenants_select on public.tenants;
create policy tenants_select on public.tenants
for select
using (public.is_platform_admin() or public.is_tenant_member(id));

drop policy if exists tenants_public_read_active on public.tenants;
create policy tenants_public_read_active on public.tenants
for select
using (status = 'active');

drop policy if exists tenants_insert_authenticated on public.tenants;
create policy tenants_insert_authenticated on public.tenants
for insert
with check (auth.uid() is not null);

drop policy if exists profiles_select_self on public.profiles;
create policy profiles_select_self on public.profiles
for select
using (id = auth.uid() or public.is_platform_admin());

drop policy if exists profiles_update_self on public.profiles;
create policy profiles_update_self on public.profiles
for update
using (id = auth.uid() or public.is_platform_admin())
with check (id = auth.uid() or public.is_platform_admin());

drop policy if exists profiles_insert_self on public.profiles;
create policy profiles_insert_self on public.profiles
for insert
with check (id = auth.uid() or public.is_platform_admin());

drop policy if exists memberships_select on public.tenant_memberships;
create policy memberships_select on public.tenant_memberships
for select
using (public.is_platform_admin() or user_id = auth.uid() or public.is_tenant_member(tenant_id));

drop policy if exists memberships_insert_admin on public.tenant_memberships;
create policy memberships_insert_admin on public.tenant_memberships
for insert
with check (public.is_platform_admin());

drop policy if exists memberships_insert_self_owner on public.tenant_memberships;
create policy memberships_insert_self_owner on public.tenant_memberships
for insert
with check (user_id = auth.uid() and membership_role = 'owner');

drop policy if exists restaurants_select on public.restaurants;
create policy restaurants_select on public.restaurants
for select
using (public.is_platform_admin() or public.is_tenant_member(tenant_id));

drop policy if exists restaurants_public_read on public.restaurants;
create policy restaurants_public_read on public.restaurants
for select
to anon, authenticated
using (
  exists (
    select 1
    from public.tenants t
    where t.id = restaurants.tenant_id
      and t.status = 'active'
  )
);

drop policy if exists restaurants_mutate on public.restaurants;
create policy restaurants_mutate on public.restaurants
for all
using (public.is_platform_admin() or public.is_tenant_member(tenant_id))
with check (public.is_platform_admin() or public.is_tenant_member(tenant_id));

drop policy if exists plans_select_all on public.subscription_plans;
create policy plans_select_all on public.subscription_plans
for select
using (true);

drop policy if exists subscriptions_select on public.subscriptions;
create policy subscriptions_select on public.subscriptions
for select
using (public.is_platform_admin() or public.is_tenant_member(tenant_id));

drop policy if exists subscriptions_mutate_admin on public.subscriptions;
create policy subscriptions_mutate_admin on public.subscriptions
for all
using (public.is_platform_admin())
with check (public.is_platform_admin());

drop policy if exists menu_categories_read on public.menu_categories;
create policy menu_categories_read on public.menu_categories
for select
using (true);

drop policy if exists menu_categories_mutate on public.menu_categories;
create policy menu_categories_mutate on public.menu_categories
for all
using (public.is_platform_admin() or public.is_tenant_member(tenant_id))
with check (public.is_platform_admin() or public.is_tenant_member(tenant_id));

drop policy if exists menu_items_read on public.menu_items;
create policy menu_items_read on public.menu_items
for select
using (is_available = true or public.is_platform_admin() or public.is_tenant_member(tenant_id));

drop policy if exists menu_items_mutate on public.menu_items;
create policy menu_items_mutate on public.menu_items
for all
using (public.is_platform_admin() or public.is_tenant_member(tenant_id))
with check (public.is_platform_admin() or public.is_tenant_member(tenant_id));

drop policy if exists deals_read on public.deals;
create policy deals_read on public.deals
for select
using (is_active = true or public.is_platform_admin() or public.is_tenant_member(tenant_id));

drop policy if exists deals_mutate on public.deals;
create policy deals_mutate on public.deals
for all
using (public.is_platform_admin() or public.is_tenant_member(tenant_id))
with check (public.is_platform_admin() or public.is_tenant_member(tenant_id));

drop policy if exists deal_items_read on public.deal_items;
create policy deal_items_read on public.deal_items
for select
using (
  exists (
    select 1
    from public.deals d
    where d.id = deal_id
      and (
        d.is_active = true
        or public.is_platform_admin()
        or public.is_tenant_member(d.tenant_id)
      )
  )
);

drop policy if exists deal_items_mutate on public.deal_items;
create policy deal_items_mutate on public.deal_items
for all
using (
  exists (
    select 1
    from public.deals d
    where d.id = deal_id
      and (public.is_platform_admin() or public.is_tenant_member(d.tenant_id))
  )
)
with check (
  exists (
    select 1
    from public.deals d
    where d.id = deal_id
      and (public.is_platform_admin() or public.is_tenant_member(d.tenant_id))
  )
);

drop policy if exists customers_select on public.customers;
create policy customers_select on public.customers
for select
using (public.is_platform_admin() or public.is_tenant_member(tenant_id) or auth_user_id = auth.uid());

drop policy if exists customers_insert on public.customers;
create policy customers_insert on public.customers
for insert
to anon, authenticated
with check (true);

drop policy if exists customers_update on public.customers;
create policy customers_update on public.customers
for update
using (public.is_platform_admin() or public.is_tenant_member(tenant_id) or auth_user_id = auth.uid())
with check (public.is_platform_admin() or public.is_tenant_member(tenant_id) or auth_user_id = auth.uid());

drop policy if exists orders_select on public.orders;
create policy orders_select on public.orders
for select
using (
  public.is_platform_admin()
  or public.is_tenant_member(tenant_id)
  or exists (
    select 1 from public.customers c
    where c.id = customer_id and c.auth_user_id = auth.uid()
  )
);

drop policy if exists orders_insert on public.orders;
create policy orders_insert on public.orders
for insert
with check (true);

drop policy if exists orders_update_staff on public.orders;
create policy orders_update_staff on public.orders
for update
using (public.is_platform_admin() or public.is_tenant_member(tenant_id))
with check (public.is_platform_admin() or public.is_tenant_member(tenant_id));

drop policy if exists order_items_select on public.order_items;
create policy order_items_select on public.order_items
for select
using (
  exists (
    select 1
    from public.orders o
    where o.id = order_id
      and (
        public.is_platform_admin()
        or public.is_tenant_member(o.tenant_id)
        or exists (
          select 1
          from public.customers c
          where c.id = o.customer_id and c.auth_user_id = auth.uid()
        )
      )
  )
);

drop policy if exists order_items_insert on public.order_items;
create policy order_items_insert on public.order_items
for insert
to anon, authenticated
with check (true);

create or replace function public.get_guest_order_progress(p_order_number text, p_customer_email text)
returns table (
  order_number text,
  status text,
  payment_status text,
  total_amount numeric,
  delivery_eta_minutes int,
  created_at timestamptz,
  restaurant_phone text,
  items jsonb
)
language sql
stable
security definer
set search_path = public
as $$
  select
    o.order_number,
    o.status,
    o.payment_status,
    o.total_amount,
    o.delivery_eta_minutes,
    o.created_at,
    coalesce(r.phone, '') as restaurant_phone,
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'item_name', oi.item_name,
            'quantity', oi.quantity,
            'unit_price', oi.unit_price
          )
        )
        from public.order_items oi
        where oi.order_id = o.id
      ),
      '[]'::jsonb
    ) as items
  from public.orders o
  join public.customers c on c.id = o.customer_id
  left join public.restaurants r on r.tenant_id = o.tenant_id
  where o.order_number = p_order_number
    and lower(coalesce(c.email, '')) = lower(coalesce(p_customer_email, ''))
  limit 1;
$$;

grant execute on function public.get_guest_order_progress(text, text) to anon, authenticated;

drop policy if exists storage_menu_images_public_read on storage.objects;
create policy storage_menu_images_public_read on storage.objects
for select
using (bucket_id = 'menu-images');

drop policy if exists storage_menu_images_insert_auth on storage.objects;
create policy storage_menu_images_insert_auth on storage.objects
for insert
with check (bucket_id = 'menu-images' and auth.uid() is not null);

drop policy if exists storage_menu_images_update_auth on storage.objects;
create policy storage_menu_images_update_auth on storage.objects
for update
using (bucket_id = 'menu-images' and auth.uid() is not null)
with check (bucket_id = 'menu-images' and auth.uid() is not null);

drop policy if exists storage_restaurant_branding_public_read on storage.objects;
create policy storage_restaurant_branding_public_read on storage.objects
for select
using (bucket_id = 'restaurant-branding');

drop policy if exists storage_restaurant_branding_insert_auth on storage.objects;
create policy storage_restaurant_branding_insert_auth on storage.objects
for insert
with check (bucket_id = 'restaurant-branding' and auth.uid() is not null);

drop policy if exists storage_restaurant_branding_update_auth on storage.objects;
create policy storage_restaurant_branding_update_auth on storage.objects
for update
using (bucket_id = 'restaurant-branding' and auth.uid() is not null)
with check (bucket_id = 'restaurant-branding' and auth.uid() is not null);
