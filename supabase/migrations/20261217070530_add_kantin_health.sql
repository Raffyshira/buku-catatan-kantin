-- Read-only connectivity check for the scheduled GitHub Actions workflow.
create function public.kantin_health()
returns integer
language sql
stable
security invoker
set search_path = ''
as $$ select 1 $$;

revoke all on function public.kantin_health() from public, anon, authenticated;
grant execute on function public.kantin_health() to anon;
