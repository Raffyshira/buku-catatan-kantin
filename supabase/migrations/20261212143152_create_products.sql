create table public.products (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (name = btrim(name) and char_length(name) between 1 and 120),
  sale_price integer not null check (sale_price between 0 and 999999999),
  cost_price integer not null check (cost_price between 0 and 999999999)
);

create unique index products_owner_name_key on public.products (owner_id, lower(name));
alter table public.products enable row level security;
revoke all on public.products from anon, authenticated;
grant select, insert (name, sale_price, cost_price), update (name, sale_price, cost_price)
  on public.products to authenticated;

create policy products_select on public.products for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy products_insert on public.products for insert to authenticated
  with check ((select auth.uid()) = owner_id);
create policy products_update on public.products for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
