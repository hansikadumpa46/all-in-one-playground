create type public.app_role as enum ('farmer','consumer');
create type public.order_status as enum ('pending','accepted','ready','completed','cancelled');

-- profiles
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  village text not null default '',
  district text not null default '',
  state text not null default '',
  avatar_url text,
  public_phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "Signed-in users can view profiles" on public.profiles for select to authenticated using (true);
create policy "Users insert own profile" on public.profiles for insert to authenticated with check (id = (select auth.uid()));
create policy "Users update own profile" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create table public.profile_private (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  phone text not null default '',
  address text not null default '',
  city text not null default ''
);
grant select, insert, update on public.profile_private to authenticated;
grant all on public.profile_private to service_role;
alter table public.profile_private enable row level security;
create policy "Owner reads private details" on public.profile_private for select to authenticated using (user_id = (select auth.uid()));
create policy "Owner inserts private details" on public.profile_private for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Owner updates private details" on public.profile_private for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- roles
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "Users read own roles" on public.user_roles for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

-- products
create table public.products (
  id uuid primary key default gen_random_uuid(),
  farmer_id uuid references public.profiles(id) on delete cascade,
  farmer_name text not null default '',
  name text not null,
  category text not null,
  description text not null default '',
  image_url text,
  unit text not null default 'kg',
  price numeric(10,2) not null check (price >= 0),
  original_price numeric(10,2) check (original_price is null or original_price >= 0),
  stock numeric(10,2) not null default 0 check (stock >= 0),
  harvest_date date,
  village text not null default '',
  district text not null default '',
  state text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index products_farmer_id_idx on public.products (farmer_id, created_at desc);
create index products_category_idx on public.products (category);
grant select, insert, update, delete on public.products to authenticated;
grant all on public.products to service_role;
alter table public.products enable row level security;
create policy "Signed-in users browse products" on public.products for select to authenticated using (true);
create policy "Farmers add own products" on public.products for insert to authenticated
  with check (farmer_id = (select auth.uid()) and (select public.has_role((select auth.uid()), 'farmer')));
create policy "Farmers edit own products" on public.products for update to authenticated
  using (farmer_id = (select auth.uid())) with check (farmer_id = (select auth.uid()));
create policy "Farmers delete own products" on public.products for delete to authenticated
  using (farmer_id = (select auth.uid()));

create or replace function public.products_before_write()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.farmer_id is not null then
    select full_name into new.farmer_name from public.profiles where id = new.farmer_id;
    new.farmer_name := coalesce(new.farmer_name, '');
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger products_before_write before insert or update on public.products
  for each row execute function public.products_before_write();

-- cart
create table public.cart_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  quantity numeric(10,2) not null check (quantity > 0),
  created_at timestamptz not null default now(),
  unique (user_id, product_id)
);
create index cart_items_product_id_idx on public.cart_items (product_id);
grant select, insert, update, delete on public.cart_items to authenticated;
grant all on public.cart_items to service_role;
alter table public.cart_items enable row level security;
create policy "Users manage own cart" on public.cart_items for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- orders
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  consumer_id uuid not null references public.profiles(id) on delete cascade,
  farmer_id uuid references public.profiles(id) on delete set null,
  farmer_name text not null default '',
  status public.order_status not null default 'pending',
  fulfilment text not null check (fulfilment in ('delivery','pickup')),
  customer_name text not null default '',
  customer_phone text not null default '',
  delivery_address text not null default '',
  total numeric(12,2) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index orders_consumer_idx on public.orders (consumer_id, created_at desc);
create index orders_farmer_idx on public.orders (farmer_id, created_at desc);
grant select on public.orders to authenticated;
grant all on public.orders to service_role;
alter table public.orders enable row level security;
create policy "Order parties view orders" on public.orders for select to authenticated
  using (consumer_id = (select auth.uid()) or farmer_id = (select auth.uid()));

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  unit text not null,
  price numeric(10,2) not null,
  quantity numeric(10,2) not null,
  line_total numeric(12,2) not null
);
create index order_items_order_idx on public.order_items (order_id);
create index order_items_product_idx on public.order_items (product_id);
grant select on public.order_items to authenticated;
grant all on public.order_items to service_role;
alter table public.order_items enable row level security;
create policy "Order parties view items" on public.order_items for select to authenticated
  using (order_id in (select id from public.orders where consumer_id = (select auth.uid()) or farmer_id = (select auth.uid())));

-- notifications
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null,
  order_id uuid references public.orders(id) on delete cascade,
  order_code text not null default '',
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_order_idx on public.notifications (order_id);
grant select on public.notifications to authenticated;
grant update (is_read) on public.notifications to authenticated;
grant all on public.notifications to service_role;
alter table public.notifications enable row level security;
create policy "Users view own notifications" on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy "Users mark own notifications" on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ratings
create table public.ratings (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete cascade,
  farmer_id uuid not null references public.profiles(id) on delete cascade,
  consumer_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  created_at timestamptz not null default now()
);
create index ratings_farmer_idx on public.ratings (farmer_id);
create index ratings_consumer_idx on public.ratings (consumer_id);
grant select, insert on public.ratings to authenticated;
grant all on public.ratings to service_role;
alter table public.ratings enable row level security;
create policy "Signed-in users view ratings" on public.ratings for select to authenticated using (true);
create policy "Consumers rate completed orders" on public.ratings for insert to authenticated
  with check (
    consumer_id = (select auth.uid())
    and exists (select 1 from public.orders o where o.id = order_id and o.consumer_id = (select auth.uid())
                and o.farmer_id = ratings.farmer_id and o.status = 'completed')
  );

-- signup: create profile, private details and role
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  insert into public.profiles (id, full_name, village, district, state)
  values (new.id, left(coalesce(m->>'full_name',''),120), left(coalesce(m->>'village',''),120),
          left(coalesce(m->>'district',''),120), left(coalesce(m->>'state',''),120))
  on conflict (id) do nothing;
  insert into public.profile_private (user_id, phone, address, city)
  values (new.id, left(coalesce(m->>'phone',''),30), left(coalesce(m->>'address',''),400), left(coalesce(m->>'city',''),120))
  on conflict (user_id) do nothing;
  insert into public.user_roles (user_id, role)
  values (new.id, case when m->>'role' = 'farmer' then 'farmer'::public.app_role else 'consumer'::public.app_role end)
  on conflict do nothing;
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- place an order from the caller's cart (one order per farmer)
create or replace function public.place_order(p_fulfilment text, p_address text, p_name text, p_phone text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_group record;
  v_bad text;
  v_order_id uuid;
  v_code text;
  v_total numeric;
  v_out jsonb := '[]'::jsonb;
begin
  if v_uid is null then raise exception 'NOT_SIGNED_IN'; end if;
  if not public.has_role(v_uid, 'consumer') then raise exception 'ONLY_CONSUMERS'; end if;
  if p_fulfilment not in ('delivery','pickup') then raise exception 'BAD_FULFILMENT'; end if;
  if p_fulfilment = 'delivery' and coalesce(trim(p_address),'') = '' then raise exception 'ADDRESS_REQUIRED'; end if;
  if not exists (select 1 from public.cart_items where user_id = v_uid) then raise exception 'CART_EMPTY'; end if;

  perform 1 from public.products p
    where p.id in (select product_id from public.cart_items where user_id = v_uid)
    order by p.id for update;

  select p.name into v_bad from public.cart_items c join public.products p on p.id = c.product_id
    where c.user_id = v_uid and c.quantity > p.stock limit 1;
  if v_bad is not null then raise exception 'INSUFFICIENT_STOCK:%', v_bad; end if;

  for v_group in
    select distinct p.farmer_id, p.farmer_name from public.cart_items c
    join public.products p on p.id = c.product_id where c.user_id = v_uid
  loop
    v_code := 'FC-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,8));
    insert into public.orders (code, consumer_id, farmer_id, farmer_name, fulfilment, customer_name, customer_phone, delivery_address)
    values (v_code, v_uid, v_group.farmer_id, v_group.farmer_name, p_fulfilment,
            left(coalesce(p_name,''),120), left(coalesce(p_phone,''),30), left(coalesce(p_address,''),400))
    returning id into v_order_id;

    insert into public.order_items (order_id, product_id, product_name, unit, price, quantity, line_total)
    select v_order_id, p.id, p.name, p.unit, p.price, c.quantity, round(p.price * c.quantity, 2)
    from public.cart_items c join public.products p on p.id = c.product_id
    where c.user_id = v_uid and p.farmer_id is not distinct from v_group.farmer_id and p.farmer_name = v_group.farmer_name;

    select coalesce(sum(line_total),0) into v_total from public.order_items where order_id = v_order_id;
    update public.orders set total = v_total where id = v_order_id;

    update public.products p set stock = p.stock - c.quantity
    from public.cart_items c
    where c.product_id = p.id and c.user_id = v_uid
      and p.farmer_id is not distinct from v_group.farmer_id and p.farmer_name = v_group.farmer_name;

    if v_group.farmer_id is not null then
      insert into public.notifications (user_id, type, order_id, order_code)
      values (v_group.farmer_id, 'order_new', v_order_id, v_code);
    end if;

    v_out := v_out || jsonb_build_object('id', v_order_id, 'code', v_code, 'total', v_total, 'farmer_name', v_group.farmer_name);
  end loop;

  delete from public.cart_items where user_id = v_uid;
  return v_out;
end $$;
revoke execute on function public.place_order(text, text, text, text) from public, anon;
grant execute on function public.place_order(text, text, text, text) to authenticated;

-- move an order to a new status
create or replace function public.update_order_status(p_order_id uuid, p_status public.order_status)
returns public.order_status language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_o public.orders%rowtype;
  v_ok boolean := false;
  v_notify uuid;
begin
  if v_uid is null then raise exception 'NOT_SIGNED_IN'; end if;
  select * into v_o from public.orders where id = p_order_id for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;

  if v_o.farmer_id is not null and v_uid = v_o.farmer_id then
    v_ok := (v_o.status = 'pending' and p_status in ('accepted','cancelled'))
         or (v_o.status = 'accepted' and p_status = 'ready')
         or (v_o.status = 'ready' and p_status = 'completed');
    v_notify := v_o.consumer_id;
  elsif v_uid = v_o.consumer_id then
    v_ok := (v_o.status = 'pending' and p_status = 'cancelled');
    v_notify := v_o.farmer_id;
  else
    raise exception 'NOT_ALLOWED';
  end if;
  if not v_ok then raise exception 'INVALID_TRANSITION'; end if;

  update public.orders set status = p_status, updated_at = now() where id = p_order_id;

  if p_status = 'cancelled' then
    update public.products p set stock = p.stock + oi.quantity
    from public.order_items oi where oi.order_id = p_order_id and oi.product_id = p.id;
  end if;

  if v_notify is not null then
    insert into public.notifications (user_id, type, order_id, order_code)
    values (v_notify, 'order_' || p_status::text, p_order_id, v_o.code);
  end if;
  return p_status;
end $$;
revoke execute on function public.update_order_status(uuid, public.order_status) from public, anon;
grant execute on function public.update_order_status(uuid, public.order_status) to authenticated;

-- photo uploads: each person writes only inside their own folder
create policy "Users upload own farm media" on storage.objects for insert to authenticated
  with check (bucket_id = 'farm-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Users update own farm media" on storage.objects for update to authenticated
  using (bucket_id = 'farm-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Users delete own farm media" on storage.objects for delete to authenticated
  using (bucket_id = 'farm-media' and (storage.foldername(name))[1] = (select auth.uid())::text);