-- Permisos por rol dentro de una misma empresa y empresa suspendida.
begin;
create extension if not exists pgtap with schema extensions;
select plan(19);

insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-000000000001', 'dueno@prueba.local'),
  ('a0000000-0000-0000-0000-000000000002', 'admin@prueba.local'),
  ('a0000000-0000-0000-0000-000000000003', 'cajero@prueba.local'),
  ('a0000000-0000-0000-0000-000000000004', 'profesional@prueba.local'),
  ('a0000000-0000-0000-0000-000000000005', 'nuevo@prueba.local'),
  ('90000000-0000-0000-0000-000000000001', 'super@prueba.local');

insert into public.super_admins (usuario_id) values ('90000000-0000-0000-0000-000000000001');
insert into public.empresas (id, nombre, slug) values
  ('e0000000-0000-0000-0000-00000000000a', 'Empresa A', 'empresa-a'),
  ('e0000000-0000-0000-0000-00000000000b', 'Empresa B', 'empresa-b');
insert into public.sedes (id, empresa_id, nombre) values
  ('5ede0000-0000-0000-0000-00000000000a', 'e0000000-0000-0000-0000-00000000000a', 'Sede A');
insert into public.miembros (id, empresa_id, usuario_id, rol) values
  ('0e000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000001', 'dueno'),
  ('0e000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000002', 'administrador'),
  ('0e000000-0000-0000-0000-000000000003', 'e0000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000003', 'cajero'),
  ('0e000000-0000-0000-0000-000000000004', 'e0000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000004', 'profesional');

set local role authenticated;

-- ---------- Profesional ----------
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000004"}', true);
select is((select count(*)::int from public.miembros), 1, 'El profesional solo ve su propia membresía');
select is((select count(*)::int from public.perfiles), 1,
  'El profesional solo ve su propio perfil (privacidad: nombre y celular del equipo son de dueño y administrador)');
select throws_ok(
  $$insert into public.sedes (empresa_id, nombre) values ('e0000000-0000-0000-0000-00000000000a', 'Otra')$$,
  '42501', null, 'El profesional no crea sedes');
update public.miembros set rol = 'dueno' where id = '0e000000-0000-0000-0000-000000000004';
select is((select rol::text from public.miembros where id = '0e000000-0000-0000-0000-000000000004'),
  'profesional', 'El profesional no puede subirse de rol');
select is((select count(*)::int from public.auditoria), 0, 'El profesional no ve la auditoría');

-- ---------- Cajero ----------
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000003"}', true);
select is((select count(*)::int from public.miembros), 1, 'El cajero solo ve su propia membresía');
select throws_ok(
  $$insert into public.miembros (empresa_id, usuario_id, rol)
    values ('e0000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000005', 'cajero')$$,
  '42501', null, 'El cajero no agrega usuarios');

-- ---------- Administrador ----------
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000002"}', true);
select is((select count(*)::int from public.miembros), 4, 'El administrador ve todo el equipo');
select lives_ok(
  $$insert into public.miembros (empresa_id, usuario_id, rol)
    values ('e0000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000005', 'profesional')$$,
  'El administrador agrega profesionales');
select throws_ok(
  $$update public.miembros set rol = 'dueno' where usuario_id = 'a0000000-0000-0000-0000-000000000005'$$,
  '42501', null, 'El administrador no convierte a nadie en dueño');
update public.miembros set activo = false where id = '0e000000-0000-0000-0000-000000000001';
select is((select activo from public.miembros where id = '0e000000-0000-0000-0000-000000000001'),
  true, 'El administrador no puede desactivar al dueño');
select throws_ok(
  $$insert into public.sedes (empresa_id, nombre) values ('e0000000-0000-0000-0000-00000000000a', 'Otra')$$,
  '42501', null, 'El administrador no crea sedes (solo el dueño)');
select ok((select count(*) from public.auditoria) > 0, 'El administrador ve la auditoría de su empresa');

-- ---------- Dueño ----------
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000001"}', true);
select throws_ok(
  $$update public.empresas set estado = 'suspendida' where id = 'e0000000-0000-0000-0000-00000000000a'$$,
  '42501', null, 'El dueño no cambia el estado de su empresa');
select throws_ok(
  $$update public.miembros set rol = 'administrador' where id = '0e000000-0000-0000-0000-000000000001'$$,
  '23514', null, 'El único dueño no puede quitarse el rol');
select throws_ok(
  $$update public.super_admins set usuario_id = usuario_id$$,
  '42501', null, 'Nadie se agrega como super-admin desde la API');

-- ---------- Super-admin suspende la empresa ----------
select set_config('request.jwt.claims', '{"sub":"90000000-0000-0000-0000-000000000001"}', true);
select is((select count(*)::int from public.empresas
            where id in ('e0000000-0000-0000-0000-00000000000a', 'e0000000-0000-0000-0000-00000000000b')),
  2, 'El super-admin ve todas las empresas');
update public.empresas set estado = 'suspendida' where id = 'e0000000-0000-0000-0000-00000000000a';

-- ---------- Empresa suspendida: solo lectura ----------
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000001"}', true);
select is((select count(*)::int from public.sedes), 1, 'Empresa suspendida: el dueño sigue leyendo');
select throws_ok(
  $$insert into public.sedes (empresa_id, nombre) values ('e0000000-0000-0000-0000-00000000000a', 'Otra')$$,
  '42501', null, 'Empresa suspendida: no se puede escribir');

select * from finish();
rollback;
