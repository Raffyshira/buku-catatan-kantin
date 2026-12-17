-- The existing own_reports policy limits deletes to the signed-in owner.
grant delete on public.monthly_reports to authenticated;
