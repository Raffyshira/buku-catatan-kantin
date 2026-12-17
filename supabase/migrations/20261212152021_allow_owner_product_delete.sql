create policy products_delete on public.products for delete to authenticated
  using ((select auth.uid()) = owner_id);
grant delete on public.products to authenticated;
