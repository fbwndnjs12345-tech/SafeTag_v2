-- Least-privilege hardening for PostgREST roles.
-- RLS and explicit RPCs remain responsible for application access.
begin;

do $$
declare r record;
begin
  for r in
    select distinct table_name
    from information_schema.role_table_grants
    where grantee in ('anon','authenticated')
      and table_schema='public'
      and privilege_type in ('TRUNCATE','TRIGGER','REFERENCES')
  loop
    execute format(
      'revoke truncate, trigger, references on table public.%I from anon, authenticated',
      r.table_name
    );
  end loop;
end
$$;

commit;
