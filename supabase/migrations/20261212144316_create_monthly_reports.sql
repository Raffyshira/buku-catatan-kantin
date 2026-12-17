create table public.monthly_reports (
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 month text not null check (month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
 sheet jsonb not null check (jsonb_typeof(sheet) = 'object' and sheet ? 'items' and jsonb_typeof(sheet->'items') = 'array'),
 revision int not null default 1 check (revision > 0),
 primary key (owner_id, month)
);
alter table public.monthly_reports enable row level security;
revoke all on public.monthly_reports from anon, authenticated;
grant select, insert(month,sheet), update(sheet,revision) on public.monthly_reports to authenticated;
create policy own_reports on public.monthly_reports for all to authenticated using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()));
