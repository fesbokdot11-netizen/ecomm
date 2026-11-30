create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null default '',
  display_name text not null default '',
  role text not null default 'customer' check (role in ('customer', 'seller', 'admin')),
  seller_status text check (seller_status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);

alter table public.profiles
  add column if not exists email text not null default '';

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  description text not null default '',
  category text not null,
  price numeric(10, 2) not null check (price > 0),
  stock integer not null default 0 check (stock >= 0),
  pre_order boolean not null default false,
  image_url text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles(id),
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'shipped', 'completed', 'cancelled')),
  total numeric(10, 2) not null default 0 check (total >= 0),
  is_preorder boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid not null references public.products(id),
  quantity integer not null check (quantity > 0),
  unit_price numeric(10, 2) not null check (unit_price > 0)
);

create table if not exists public.cart_items (
  user_id uuid not null references public.profiles(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  quantity integer not null check (quantity > 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

create index if not exists products_seller_id_idx on public.products(seller_id);
create index if not exists orders_customer_id_idx on public.orders(customer_id);
create index if not exists order_items_order_id_idx on public.order_items(order_id);
create index if not exists order_items_product_id_idx on public.order_items(product_id);

create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_role text := new.raw_user_meta_data ->> 'role';
begin
  if requested_role is null or requested_role not in ('customer', 'seller') then
    requested_role := 'customer';
  end if;
  insert into public.profiles (id, email, display_name, role, seller_status)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'display_name', ''),
    requested_role,
    case when requested_role = 'seller' then 'pending' else null end
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.create_profile_for_new_user();

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

create or replace function public.is_order_seller(target_order_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.order_items oi
    join public.products p on p.id = oi.product_id
    where oi.order_id = target_order_id
      and p.seller_id = (select auth.uid())
  );
$$;

create or replace function public.can_access_order(target_order_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.orders o
    where o.id = target_order_id
      and (
        o.customer_id = (select auth.uid())
        or (select public.is_admin())
        or (select public.is_order_seller(o.id))
      )
  );
$$;

create or replace function public.place_order(items jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_order_id uuid := gen_random_uuid();
  order_total numeric(10, 2) := 0;
  contains_preorder boolean := false;
  item jsonb;
  product_row public.products%rowtype;
  item_quantity integer;
begin
  if auth.uid() is null then
    raise exception 'Sign in before placing an order.';
  end if;
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'customer') then
    raise exception 'Only customer accounts can place orders.';
  end if;
  if jsonb_typeof(items) <> 'array' or jsonb_array_length(items) = 0 then
    raise exception 'Add at least one product to your order.';
  end if;

  insert into public.orders (id, customer_id, total)
  values (new_order_id, auth.uid(), 0);

  for item in select value from jsonb_array_elements(items)
  loop
    if (item ->> 'product_id') is null or (item ->> 'quantity') !~ '^[1-9][0-9]*$' then
      raise exception 'Order items must include a product and a positive quantity.';
    end if;
    item_quantity := (item ->> 'quantity')::integer;
    select * into product_row
      from public.products
      where id = (item ->> 'product_id')::uuid and active
      for update;
    if not found then
      raise exception 'A product in your order is no longer available.';
    end if;
    if not exists (
      select 1 from public.profiles
      where id = product_row.seller_id and role = 'seller' and seller_status = 'approved'
    ) then
      raise exception 'A product seller is not currently approved.';
    end if;
    if product_row.stock < item_quantity then
      if not product_row.pre_order then
        raise exception 'Not enough stock for %.', product_row.name;
      end if;
      contains_preorder := true;
    else
      update public.products set stock = stock - item_quantity where id = product_row.id;
    end if;
    order_total := order_total + (product_row.price * item_quantity);
    insert into public.order_items (order_id, product_id, quantity, unit_price)
    values (new_order_id, product_row.id, item_quantity, product_row.price);
  end loop;

  update public.orders
    set total = order_total, is_preorder = contains_preorder
    where id = new_order_id;
  delete from public.cart_items where user_id = auth.uid();
  return new_order_id;
end;
$$;

alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.cart_items enable row level security;

drop policy if exists "Profiles visible to owner or admin" on public.profiles;
create policy "Profiles visible to owner or admin" on public.profiles
  for select to authenticated using (id = (select auth.uid()) or (select public.is_admin()));
drop policy if exists "Admins manage profiles" on public.profiles;
create policy "Admins manage profiles" on public.profiles
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

drop policy if exists "Active products are public" on public.products;
create policy "Active products are public" on public.products
  for select to anon, authenticated using (active or seller_id = (select auth.uid()) or (select public.is_admin()));
drop policy if exists "Approved sellers create their products" on public.products;
create policy "Approved sellers create their products" on public.products
  for insert to authenticated with check (
    (select public.is_admin()) or (
      seller_id = (select auth.uid()) and exists (
        select 1 from public.profiles
        where id = (select auth.uid()) and role = 'seller' and seller_status = 'approved'
      )
    )
  );
drop policy if exists "Sellers and admins update products" on public.products;
create policy "Sellers and admins update products" on public.products
  for update to authenticated using (
    (select public.is_admin()) or (
      seller_id = (select auth.uid()) and exists (
        select 1 from public.profiles
        where id = (select auth.uid()) and role = 'seller' and seller_status = 'approved'
      )
    )
  )
  with check (
    (select public.is_admin()) or (
      seller_id = (select auth.uid()) and exists (
        select 1 from public.profiles
        where id = (select auth.uid()) and role = 'seller' and seller_status = 'approved'
      )
    )
  );
drop policy if exists "Sellers and admins delete products" on public.products;
drop policy if exists "Approved sellers and admins delete products" on public.products;
create policy "Approved sellers and admins delete products" on public.products
  for delete to authenticated using (
    (select public.is_admin()) or (
      seller_id = (select auth.uid()) and exists (
        select 1 from public.profiles
        where id = (select auth.uid()) and role = 'seller' and seller_status = 'approved'
      )
    )
  );

drop policy if exists "Customers sellers and admins read orders" on public.orders;
create policy "Customers sellers and admins read orders" on public.orders
  for select to authenticated using ((select public.can_access_order(orders.id)));
drop policy if exists "Admins and sellers update orders" on public.orders;
create policy "Admins and sellers update orders" on public.orders
  for update to authenticated using (
    (select public.is_admin()) or (select public.is_order_seller(orders.id))
  ) with check (
    (select public.is_admin()) or (select public.is_order_seller(orders.id))
  );

drop policy if exists "Order items visible to order participants" on public.order_items;
create policy "Order items visible to order participants" on public.order_items
  for select to authenticated using ((select public.can_access_order(order_id)));

drop policy if exists "Customers manage their own cart" on public.cart_items;
create policy "Customers manage their own cart" on public.cart_items
  for all to authenticated
  using (
    user_id = (select auth.uid()) and exists (
      select 1 from public.profiles where id = (select auth.uid()) and role = 'customer'
    )
  )
  with check (
    user_id = (select auth.uid()) and exists (
      select 1 from public.profiles where id = (select auth.uid()) and role = 'customer'
    )
  );

create or replace view public.seller_directory with (security_invoker = false) as
  select id, display_name
  from public.profiles
  where role = 'seller' and seller_status = 'approved';

grant usage on schema public to anon, authenticated;
grant select on public.products to anon, authenticated;
grant select on public.seller_directory to anon, authenticated;
grant select, insert, update, delete on public.products to authenticated;
grant select, update on public.profiles to authenticated;
grant select, update on public.orders to authenticated;
grant select on public.order_items to authenticated;
grant select, insert, update, delete on public.cart_items to authenticated;
grant execute on function public.place_order(jsonb) to authenticated;
revoke all on function public.is_order_seller(uuid), public.can_access_order(uuid) from public, anon;
grant execute on function public.is_order_seller(uuid), public.can_access_order(uuid) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'product-images',
  'product-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Approved sellers and admins upload product images" on storage.objects;
create policy "Approved sellers and admins upload product images" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'product-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (
      select 1 from public.profiles
      where id = (select auth.uid())
        and (role = 'admin' or (role = 'seller' and seller_status = 'approved'))
    )
  );

drop policy if exists "Approved sellers and admins remove product images" on storage.objects;
create policy "Approved sellers and admins remove product images" on storage.objects
  for delete to authenticated using (
    bucket_id = 'product-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (
      select 1 from public.profiles
      where id = (select auth.uid())
        and (role = 'admin' or (role = 'seller' and seller_status = 'approved'))
    )
  );
