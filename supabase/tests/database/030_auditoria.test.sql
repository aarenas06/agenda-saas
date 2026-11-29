-- La auditoría registra cambios y nadie puede alterarla.
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

insert into auth.users (id, email) values ('a0000000-0000-0000-0000-000000000001', 'dueno@prueba.local');
insert into public.empresas (id, nombre, slug) values ('e0000000-0000-0000-0000-00000000000a', 'Empresa A', 'empresa-a');
insert into public.miembros (empresa_id, usuario_id, rol)
  values ('e0000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000001', 'dueno');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000001"}', true);
select set_config('request.headers', '{"x-forwarded-for":"203.0.113.7, 10.0.0.1"}', true);

insert into public.sedes (id, empresa_id, nombre)
  values ('5ede0000-0000-0000-0000-00000000000a', 'e0000000-0000-0000-0000-00000000000a', 'Principal');
update public.sedes set nombre = 'Centro' where id = '5ede0000-0000-0000-0000-00000000000a';

reset role;

select is(
  (select count(*)::int from public.auditoria where tabla = 'sedes' and registro_id = '5ede0000-0000-0000-0000-00000000000a'),
  2, 'Se registran la creación y la edición de la sede');

select is(
  (select usuario_id from public.auditoria where tabla = 'sedes' and accion = 'UPDATE'),
  'a0000000-0000-0000-0000-000000000001'::uuid, 'Queda quién hizo el cambio');

select is(
  (select antes ->> 'nombre' || ' -> ' || (despues ->> 'nombre') from public.auditoria where tabla = 'sedes' and accion = 'UPDATE'),
  'Principal -> Centro', 'Queda el valor anterior y el nuevo');

select is(
  (select ip from public.auditoria where tabla = 'sedes' and accion = 'UPDATE'),
  '203.0.113.7', 'Queda la IP del cliente');

select is(
  (select empresa_id from public.auditoria where tabla = 'sedes' and accion = 'UPDATE'),
  'e0000000-0000-0000-0000-00000000000a'::uuid, 'Queda la empresa del registro');

-- Ni siquiera el dueño de la base puede editar o borrar la auditoría.
select throws_ok($$update public.auditoria set accion = 'INSERT'$$, '42501', null, 'La auditoría no se edita');
select throws_ok($$delete from public.auditoria$$, '42501', null, 'La auditoría no se borra');

select * from finish();
rollback;
