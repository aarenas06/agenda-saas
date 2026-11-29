-- Reglas generales que toda tabla nueva debe cumplir.
-- Si agregas una tabla y este archivo falla, revisa el skill migracion-supabase.
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

select is(
  (select coalesce(array_agg(c.relname::text order by c.relname), '{}')
     from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity),
  '{}'::text[],
  'Todas las tablas de public tienen RLS activado'
);

select is(
  (select coalesce(array_agg(distinct table_name::text order by table_name::text), '{}')
     from information_schema.role_table_grants
    where table_schema = 'public' and grantee = 'anon'),
  '{}'::text[],
  'anon no tiene permisos sobre ninguna tabla de public'
);

select is(
  (select coalesce(array_agg(distinct table_name::text order by table_name::text), '{}')
     from information_schema.role_table_grants
    where table_schema = 'public' and grantee = 'authenticated'
      and privilege_type in ('DELETE', 'TRUNCATE')),
  '{}'::text[],
  'authenticated no puede borrar ni truncar (borrado lógico)'
);

select is(
  (select coalesce(array_agg(p.proname::text order by p.proname), '{}')
     from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'privado') and p.prosecdef
      and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) cfg where cfg like 'search_path=%')),
  '{}'::text[],
  'Toda función SECURITY DEFINER fija search_path'
);

-- Toda tabla con empresa_id tiene un índice que empieza por empresa_id.
select is(
  (select coalesce(array_agg(c.table_name::text order by c.table_name::text), '{}')
     from information_schema.columns c
    where c.table_schema = 'public' and c.column_name = 'empresa_id'
      and c.table_name in (select tablename from pg_tables where schemaname = 'public')
      and not exists (
        select 1 from pg_index i
        join pg_class t on t.oid = i.indrelid
        join pg_namespace n on n.oid = t.relnamespace
        join pg_attribute a on a.attrelid = t.oid and a.attnum = i.indkey[0]
        where n.nspname = 'public' and t.relname = c.table_name and a.attname = 'empresa_id')),
  '{}'::text[],
  'Toda tabla con empresa_id tiene índice que empieza por empresa_id'
);

select * from finish();
rollback;
