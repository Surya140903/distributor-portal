-- Distributor Inventory System — initial schema
-- Run this in the Supabase SQL Editor (or via supabase db push)

-- Extensions
create extension if not exists "pgcrypto";

-- Enums
do $$ begin
  create type public.user_role as enum ('admin', 'distributor');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.order_status as enum (
    'pending', 'accepted', 'dispatched', 'delivered', 'rejected', 'cancelled'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.stock_request_status as enum ('open', 'fulfilled', 'closed');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.inventory_reason as enum (
    'restock', 'admin_adjust', 'order_reserve', 'order_restore', 'initial'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.alert_type as enum ('low_stock', 'restock');
exception when duplicate_object then null; end $$;

-- Profiles (1:1 with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.user_role not null default 'distributor',
  full_name text not null,
  phone text,
  email text,
  address text,
  company_name text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Categories
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text,
  created_at timestamptz not null default now()
);

-- Products
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  sku text not null unique,
  category_id uuid references public.categories (id) on delete set null,
  price numeric(12, 2) not null check (price >= 0),
  stock_qty integer not null default 0 check (stock_qty >= 0),
  low_stock_threshold integer not null default 10 check (low_stock_threshold >= 0),
  image_path text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists products_category_idx on public.products (category_id);
create index if not exists products_active_idx on public.products (is_active);
create index if not exists products_sku_idx on public.products (sku);

-- Orders
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  distributor_id uuid not null references public.profiles (id),
  status public.order_status not null default 'pending',
  total_amount numeric(12, 2) not null default 0 check (total_amount >= 0),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  accepted_at timestamptz,
  dispatched_at timestamptz,
  delivered_at timestamptz,
  rejected_at timestamptz,
  cancelled_at timestamptz,
  cancelled_by uuid references public.profiles (id),
  stock_restored boolean not null default false
);

create index if not exists orders_distributor_idx on public.orders (distributor_id);
create index if not exists orders_status_idx on public.orders (status);
create index if not exists orders_created_idx on public.orders (created_at desc);

-- Order items (price/name snapshot at order time)
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  product_name text not null,
  product_sku text not null,
  unit_price numeric(12, 2) not null check (unit_price >= 0),
  quantity integer not null check (quantity > 0),
  line_total numeric(12, 2) not null check (line_total >= 0)
);

create index if not exists order_items_order_idx on public.order_items (order_id);
create index if not exists order_items_product_idx on public.order_items (product_id);

-- Inventory transactions
create table if not exists public.inventory_transactions (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  delta integer not null,
  reason public.inventory_reason not null,
  order_id uuid references public.orders (id) on delete set null,
  actor_id uuid references public.profiles (id) on delete set null,
  note text,
  stock_after integer not null,
  created_at timestamptz not null default now()
);

create index if not exists inventory_tx_product_idx on public.inventory_transactions (product_id, created_at desc);

-- Stock requests (no inventory deduction)
create table if not exists public.stock_requests (
  id uuid primary key default gen_random_uuid(),
  distributor_id uuid not null references public.profiles (id),
  product_id uuid not null references public.products (id),
  requested_qty integer not null check (requested_qty > 0),
  available_qty_at_request integer not null,
  message text,
  status public.stock_request_status not null default 'open',
  created_at timestamptz not null default now(),
  fulfilled_at timestamptz,
  closed_at timestamptz
);

create index if not exists stock_requests_status_idx on public.stock_requests (status);
create index if not exists stock_requests_distributor_idx on public.stock_requests (distributor_id);

-- In-app notifications
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  type text not null,
  title text not null,
  body text not null,
  metadata jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);

-- Deduped stock alerts
create table if not exists public.stock_alert_log (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  alert_type public.alert_type not null,
  threshold integer,
  stock_at_alert integer not null,
  created_at timestamptz not null default now()
);

create index if not exists stock_alert_log_product_idx on public.stock_alert_log (product_id, alert_type, created_at desc);

-- App settings
create table if not exists public.app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

insert into public.app_settings (key, value)
values
  ('currency', '"INR"'::jsonb),
  ('default_low_stock_threshold', '10'::jsonb)
on conflict (key) do nothing;

-- Helpers
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin' and p.is_active = true
  );
$$;

create or replace function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.is_active = true
  );
$$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_updated_at on public.profiles;
create trigger profiles_updated_at before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists products_updated_at on public.products;
create trigger products_updated_at before update on public.products
for each row execute function public.set_updated_at();

drop trigger if exists orders_updated_at on public.orders;
create trigger orders_updated_at before update on public.orders
for each row execute function public.set_updated_at();

-- Auto-create profile on signup (role defaults to distributor; admin seeded separately)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, role, full_name, phone, email)
  values (
    new.id,
    coalesce((new.raw_user_meta_data->>'role')::public.user_role, 'distributor'),
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'phone',
    new.email
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Order number generator
create or replace function public.next_order_number()
returns text
language plpgsql
as $$
declare
  seq text;
begin
  seq := to_char(now(), 'YYMMDD') || lpad((floor(random() * 10000))::int::text, 4, '0');
  return 'ORD-' || seq;
end;
$$;

-- Notify helper
create or replace function public.create_notification(
  p_user_id uuid,
  p_type text,
  p_title text,
  p_body text,
  p_metadata jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  nid uuid;
begin
  insert into public.notifications (user_id, type, title, body, metadata)
  values (p_user_id, p_type, p_title, p_body, p_metadata)
  returning id into nid;
  return nid;
end;
$$;

-- Notify all admins
create or replace function public.notify_admins(
  p_type text,
  p_title text,
  p_body text,
  p_metadata jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  admin_rec record;
begin
  for admin_rec in
    select id from public.profiles where role = 'admin' and is_active = true
  loop
    perform public.create_notification(admin_rec.id, p_type, p_title, p_body, p_metadata);
  end loop;
end;
$$;

-- Notify all active distributors
create or replace function public.notify_distributors(
  p_type text,
  p_title text,
  p_body text,
  p_metadata jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  dist_rec record;
begin
  for dist_rec in
    select id from public.profiles where role = 'distributor' and is_active = true
  loop
    perform public.create_notification(dist_rec.id, p_type, p_title, p_body, p_metadata);
  end loop;
end;
$$;

-- Low / restock alert with dedupe (fires only on threshold crossing)
create or replace function public.maybe_emit_stock_alerts(
  p_product_id uuid,
  p_old_qty integer,
  p_new_qty integer
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  prod record;
  threshold integer;
  sr record;
begin
  select * into prod from public.products where id = p_product_id;
  if not found then return; end if;
  threshold := prod.low_stock_threshold;

  -- Low stock: crossed from above threshold to at/below
  if p_old_qty > threshold and p_new_qty <= threshold then
    insert into public.stock_alert_log (product_id, alert_type, threshold, stock_at_alert)
    values (p_product_id, 'low_stock', threshold, p_new_qty);

    perform public.notify_distributors(
      'low_stock',
      'Stock Alert: ' || prod.name,
      'Stock Alert: Product ' || prod.name || ' is running low. Only ' || p_new_qty ||
        ' units are currently available. Please place your order if required.',
      jsonb_build_object('product_id', p_product_id, 'stock_qty', p_new_qty)
    );
  end if;

  -- Restock: was 0 (or unavailable) and now > 0
  if p_old_qty <= 0 and p_new_qty > 0 then
    insert into public.stock_alert_log (product_id, alert_type, threshold, stock_at_alert)
    values (p_product_id, 'restock', null, p_new_qty);

    perform public.notify_distributors(
      'restock',
      'Back in stock: ' || prod.name,
      'Good News! Product ' || prod.name ||
        ' is back in stock. You can now place your order through the distributor portal.',
      jsonb_build_object('product_id', p_product_id, 'stock_qty', p_new_qty)
    );

    -- Notify distributors who had open stock requests for this product
    for sr in
      select * from public.stock_requests
      where product_id = p_product_id and status = 'open'
    loop
      update public.stock_requests
      set status = 'fulfilled', fulfilled_at = now()
      where id = sr.id;

      perform public.create_notification(
        sr.distributor_id,
        'stock_request_fulfilled',
        'Stock available: ' || prod.name,
        'Your stock request for ' || prod.name ||
          ' can now be fulfilled. Available: ' || p_new_qty || ' units.',
        jsonb_build_object(
          'product_id', p_product_id,
          'stock_qty', p_new_qty,
          'stock_request_id', sr.id
        )
      );
    end loop;
  end if;
end;
$$;

-- Adjust stock (admin restock / manual adjust)
create or replace function public.adjust_product_stock(
  p_product_id uuid,
  p_delta integer,
  p_reason public.inventory_reason,
  p_note text default null
)
returns public.products
language plpgsql
security definer
set search_path = public
as $$
declare
  prod public.products;
  old_qty integer;
  new_qty integer;
begin
  if not public.is_admin() then
    raise exception 'Only admin can adjust stock';
  end if;

  select * into prod from public.products where id = p_product_id for update;
  if not found then
    raise exception 'Product not found';
  end if;

  old_qty := prod.stock_qty;
  new_qty := old_qty + p_delta;
  if new_qty < 0 then
    raise exception 'Stock cannot go negative';
  end if;

  update public.products
  set stock_qty = new_qty
  where id = p_product_id
  returning * into prod;

  insert into public.inventory_transactions (product_id, delta, reason, actor_id, note, stock_after)
  values (p_product_id, p_delta, p_reason, auth.uid(), p_note, new_qty);

  perform public.maybe_emit_stock_alerts(p_product_id, old_qty, new_qty);

  return prod;
end;
$$;

-- Place order with atomic stock reservation
create or replace function public.place_order(
  p_items jsonb,
  p_notes text default null
)
returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  item jsonb;
  prod public.products;
  qty integer;
  order_rec public.orders;
  total numeric(12, 2) := 0;
  line_total numeric(12, 2);
  order_num text;
  dist_name text;
  dist_phone text;
  old_qty integer;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  if not exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'distributor' and is_active = true
  ) then
    raise exception 'Only active distributors can place orders';
  end if;

  if p_items is null or jsonb_array_length(p_items) = 0 then
    raise exception 'Order must contain at least one item';
  end if;

  select full_name, phone into dist_name, dist_phone
  from public.profiles where id = auth.uid();

  order_num := public.next_order_number();

  insert into public.orders (order_number, distributor_id, status, total_amount, notes)
  values (order_num, auth.uid(), 'pending', 0, p_notes)
  returning * into order_rec;

  for item in select * from jsonb_array_elements(p_items)
  loop
    qty := (item->>'quantity')::integer;
    if qty is null or qty <= 0 then
      raise exception 'Invalid quantity';
    end if;

    select * into prod
    from public.products
    where id = (item->>'product_id')::uuid and is_active = true
    for update;

    if not found then
      raise exception 'Product not found or inactive';
    end if;

    if prod.stock_qty < qty then
      raise exception 'Insufficient stock for % (available: %, requested: %)',
        prod.name, prod.stock_qty, qty;
    end if;

    old_qty := prod.stock_qty;

    update public.products
    set stock_qty = stock_qty - qty
    where id = prod.id
    returning * into prod;

    line_total := prod.price * qty;
    total := total + line_total;

    insert into public.order_items (
      order_id, product_id, product_name, product_sku, unit_price, quantity, line_total
    ) values (
      order_rec.id, prod.id, prod.name, prod.sku, prod.price, qty, line_total
    );

    insert into public.inventory_transactions (
      product_id, delta, reason, order_id, actor_id, note, stock_after
    ) values (
      prod.id, -qty, 'order_reserve', order_rec.id, auth.uid(),
      'Reserved for order ' || order_num, prod.stock_qty
    );

    perform public.maybe_emit_stock_alerts(prod.id, old_qty, prod.stock_qty);
  end loop;

  update public.orders set total_amount = total where id = order_rec.id
  returning * into order_rec;

  perform public.notify_admins(
    'new_order',
    'New pending order ' || order_num,
    dist_name || ' placed order ' || order_num || ' for ₹' || total::text || '.',
    jsonb_build_object(
      'order_id', order_rec.id,
      'order_number', order_num,
      'distributor_id', auth.uid(),
      'distributor_name', dist_name,
      'distributor_phone', dist_phone
    )
  );

  return order_rec;
end;
$$;

-- Restore reserved stock for an order (reject / cancel)
create or replace function public.restore_order_stock(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  ord public.orders;
  item record;
  prod public.products;
  old_qty integer;
begin
  select * into ord from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'Order not found';
  end if;

  if ord.stock_restored then
    return;
  end if;

  for item in
    select * from public.order_items where order_id = p_order_id and product_id is not null
  loop
    select * into prod from public.products where id = item.product_id for update;
    if found then
      old_qty := prod.stock_qty;
      update public.products
      set stock_qty = stock_qty + item.quantity
      where id = prod.id
      returning * into prod;

      insert into public.inventory_transactions (
        product_id, delta, reason, order_id, actor_id, note, stock_after
      ) values (
        prod.id, item.quantity, 'order_restore', p_order_id, auth.uid(),
        'Restored from order ' || ord.order_number, prod.stock_qty
      );

      perform public.maybe_emit_stock_alerts(prod.id, old_qty, prod.stock_qty);
    end if;
  end loop;

  update public.orders set stock_restored = true where id = p_order_id;
end;
$$;

-- Admin / distributor order status transitions
create or replace function public.update_order_status(
  p_order_id uuid,
  p_new_status public.order_status
)
returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  ord public.orders;
  is_admin_user boolean;
  is_owner boolean;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  select * into ord from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'Order not found';
  end if;

  is_admin_user := public.is_admin();
  is_owner := (ord.distributor_id = auth.uid());

  -- Distributor may only cancel their own pending orders
  if p_new_status = 'cancelled' and not is_admin_user then
    if not is_owner then
      raise exception 'Not allowed';
    end if;
    if ord.status <> 'pending' then
      raise exception 'Distributors can only cancel pending orders';
    end if;
  elsif not is_admin_user then
    raise exception 'Only admin can update order status';
  end if;

  -- Validate transitions (no partial accept)
  if p_new_status = 'accepted' and ord.status <> 'pending' then
    raise exception 'Only pending orders can be accepted';
  elsif p_new_status = 'rejected' and ord.status <> 'pending' then
    raise exception 'Only pending orders can be rejected';
  elsif p_new_status = 'dispatched' and ord.status <> 'accepted' then
    raise exception 'Only accepted orders can be dispatched';
  elsif p_new_status = 'delivered' and ord.status <> 'dispatched' then
    raise exception 'Only dispatched orders can be marked delivered';
  elsif p_new_status = 'cancelled' then
    if ord.status not in ('pending', 'accepted') then
      raise exception 'Order cannot be cancelled in current status';
    end if;
    if not is_admin_user and ord.status <> 'pending' then
      raise exception 'Distributors can only cancel pending orders';
    end if;
  end if;

  -- Restore stock on reject / cancel (before dispatch); never double-deduct on accept/dispatch
  if p_new_status in ('rejected', 'cancelled') then
    perform public.restore_order_stock(p_order_id);
  end if;

  update public.orders
  set
    status = p_new_status,
    accepted_at = case when p_new_status = 'accepted' then now() else accepted_at end,
    dispatched_at = case when p_new_status = 'dispatched' then now() else dispatched_at end,
    delivered_at = case when p_new_status = 'delivered' then now() else delivered_at end,
    rejected_at = case when p_new_status = 'rejected' then now() else rejected_at end,
    cancelled_at = case when p_new_status = 'cancelled' then now() else cancelled_at end,
    cancelled_by = case when p_new_status = 'cancelled' then auth.uid() else cancelled_by end
  where id = p_order_id
  returning * into ord;

  perform public.create_notification(
    ord.distributor_id,
    'order_status',
    'Order ' || ord.order_number || ' is now ' || p_new_status::text,
    'Your order ' || ord.order_number || ' status changed to ' || initcap(p_new_status::text) || '.',
    jsonb_build_object('order_id', ord.id, 'status', p_new_status)
  );

  return ord;
end;
$$;

-- Create stock request (no inventory change)
create or replace function public.create_stock_request(
  p_product_id uuid,
  p_requested_qty integer,
  p_message text default null
)
returns public.stock_requests
language plpgsql
security definer
set search_path = public
as $$
declare
  prod public.products;
  req public.stock_requests;
  dist_name text;
begin
  if not exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'distributor' and is_active = true
  ) then
    raise exception 'Only active distributors can request stock';
  end if;

  if p_requested_qty is null or p_requested_qty <= 0 then
    raise exception 'Invalid requested quantity';
  end if;

  select * into prod from public.products where id = p_product_id and is_active = true;
  if not found then
    raise exception 'Product not found';
  end if;

  select full_name into dist_name from public.profiles where id = auth.uid();

  insert into public.stock_requests (
    distributor_id, product_id, requested_qty, available_qty_at_request, message
  ) values (
    auth.uid(), p_product_id, p_requested_qty, prod.stock_qty, p_message
  )
  returning * into req;

  perform public.notify_admins(
    'stock_request',
    'Stock request from ' || dist_name,
    dist_name || ' requested ' || p_requested_qty || ' units of ' || prod.name ||
      ' (available: ' || prod.stock_qty || ').',
    jsonb_build_object(
      'stock_request_id', req.id,
      'product_id', p_product_id,
      'product_name', prod.name,
      'requested_qty', p_requested_qty,
      'available_qty', prod.stock_qty,
      'distributor_id', auth.uid(),
      'distributor_name', dist_name
    )
  );

  return req;
end;
$$;

-- RLS
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.inventory_transactions enable row level security;
alter table public.stock_requests enable row level security;
alter table public.notifications enable row level security;
alter table public.stock_alert_log enable row level security;
alter table public.app_settings enable row level security;

-- Profiles policies
drop policy if exists "Users read own profile" on public.profiles;
create policy "Users read own profile" on public.profiles
  for select using (auth.uid() = id or public.is_admin());

drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile" on public.profiles
  for update using (auth.uid() = id or public.is_admin());

drop policy if exists "Admin insert profiles" on public.profiles;
create policy "Admin insert profiles" on public.profiles
  for insert with check (public.is_admin() or auth.uid() = id);

-- Categories
drop policy if exists "Authenticated read categories" on public.categories;
create policy "Authenticated read categories" on public.categories
  for select using (public.is_active_user());

drop policy if exists "Admin manage categories" on public.categories;
create policy "Admin manage categories" on public.categories
  for all using (public.is_admin()) with check (public.is_admin());

-- Products
drop policy if exists "Active users read products" on public.products;
create policy "Active users read products" on public.products
  for select using (
    public.is_admin() or (public.is_active_user() and is_active = true)
  );

drop policy if exists "Admin manage products" on public.products;
create policy "Admin manage products" on public.products
  for all using (public.is_admin()) with check (public.is_admin());

-- Orders
drop policy if exists "Read own or all orders" on public.orders;
create policy "Read own or all orders" on public.orders
  for select using (public.is_admin() or distributor_id = auth.uid());

drop policy if exists "No direct order inserts" on public.orders;
create policy "No direct order inserts" on public.orders
  for insert with check (false);

drop policy if exists "No direct order updates" on public.orders;
create policy "No direct order updates" on public.orders
  for update using (false);

-- Order items
drop policy if exists "Read order items" on public.order_items;
create policy "Read order items" on public.order_items
  for select using (
    public.is_admin() or exists (
      select 1 from public.orders o
      where o.id = order_id and o.distributor_id = auth.uid()
    )
  );

-- Inventory transactions — admin only
drop policy if exists "Admin read inventory tx" on public.inventory_transactions;
create policy "Admin read inventory tx" on public.inventory_transactions
  for select using (public.is_admin());

-- Stock requests
drop policy if exists "Read stock requests" on public.stock_requests;
create policy "Read stock requests" on public.stock_requests
  for select using (public.is_admin() or distributor_id = auth.uid());

drop policy if exists "Admin update stock requests" on public.stock_requests;
create policy "Admin update stock requests" on public.stock_requests
  for update using (public.is_admin());

-- Notifications
drop policy if exists "Read own notifications" on public.notifications;
create policy "Read own notifications" on public.notifications
  for select using (user_id = auth.uid() or public.is_admin());

drop policy if exists "Update own notifications" on public.notifications;
create policy "Update own notifications" on public.notifications
  for update using (user_id = auth.uid());

-- Stock alert log — admin
drop policy if exists "Admin read stock alerts" on public.stock_alert_log;
create policy "Admin read stock alerts" on public.stock_alert_log
  for select using (public.is_admin());

-- App settings
drop policy if exists "Read settings" on public.app_settings;
create policy "Read settings" on public.app_settings
  for select using (public.is_active_user());

drop policy if exists "Admin manage settings" on public.app_settings;
create policy "Admin manage settings" on public.app_settings
  for all using (public.is_admin()) with check (public.is_admin());

-- Storage bucket for product images
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;

drop policy if exists "Public read product images" on storage.objects;
create policy "Public read product images" on storage.objects
  for select using (bucket_id = 'product-images');

drop policy if exists "Admin upload product images" on storage.objects;
create policy "Admin upload product images" on storage.objects
  for insert with check (bucket_id = 'product-images' and public.is_admin());

drop policy if exists "Admin update product images" on storage.objects;
create policy "Admin update product images" on storage.objects
  for update using (bucket_id = 'product-images' and public.is_admin());

drop policy if exists "Admin delete product images" on storage.objects;
create policy "Admin delete product images" on storage.objects
  for delete using (bucket_id = 'product-images' and public.is_admin());

-- Grants for RPC
grant usage on schema public to anon, authenticated;
grant execute on function public.place_order(jsonb, text) to authenticated;
grant execute on function public.update_order_status(uuid, public.order_status) to authenticated;
grant execute on function public.adjust_product_stock(uuid, integer, public.inventory_reason, text) to authenticated;
grant execute on function public.create_stock_request(uuid, integer, text) to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_active_user() to authenticated;
