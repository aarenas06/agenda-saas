-- Alta de negocios desde el panel de plataforma: solo el super-admin crea
-- negocios, y solo el servidor (service_role) busca usuarios por correo.
begin;
create extension if not exists pgtap with schema extensions;
select plan(21);

insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-000000000001', 'dueno@prueba.local'),
  ('a0000000-0000-0000-0000-000000000002', 'nuevo-dueno@prueba.local'),
  ('a0000000-0000-0000-0000-000000000003', 'admin@prueba.local'),
  ('a0000000-0000-0000-0000-000000000004', 'cajero@prueba.local'),
  ('a0000000-0000-0000-0000-000000000005', 'profesional@prueba.local'),
  ('90000000-0000-0000-0000-000000000001', 'super@prueba.local');

insert into public.super_admins (usuario_id) values ('90000000-0000-0000-0000-000000000001');
insert into public.empresas (id, nombre, slug) values
  ('e0000000-0000-0000-0000-00000000000a', 'Empresa A', 'empresa-a');
insert into public.miembros (empresa_id, usuario_id, rol) values
  ('e0000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000001', 'dueno'),
  ('e0000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000003', 'administrador'),
  ('e0000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000004', 'cajero'),
  ('e0000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000005', 'profesional');

-- ---------- anon ----------
set local role anon;
select throws_ok(
  $$select public.crear_empresa('X', 'x-anon', 'barberia', null, null, null, null, null, null,
      'a0000000-0000-0000-0000-000000000002')$$,
  '42501', null, 'anon no puede crear negocios');
select throws_ok(
  $$select public.usuario_por_correo('dueno@prueba.local')$$,
  '42501', null, 'anon no busca usuarios por correo');

-- ---------- Dueño de otra empresa ----------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000001"}', true);
select throws_ok(
  $$select public.crear_empresa('Mía', 'empresa-mia', 'barberia', null, null, null, null, null, null,
      'a0000000-0000-0000-0000-000000000001')$$,
  '42501', null, 'Un dueño no crea negocios');
select throws_ok(
  $$select public.usuario_por_correo('nuevo-dueno@prueba.local')$$,
  '42501', null, 'Un usuario con sesión no busca correos (no revela quién tiene cuenta)');

select throws_ok(
  $$insert into public.auditoria (usuario_id, rol_db, tabla, accion)
    values ('90000000-0000-0000-0000-000000000001', 'falso', 'empresas', 'INSERT')$$,
  '42501', null, 'Un usuario no escribe en la auditoría, ni a nombre de otro');

-- ---------- Administrador, cajero y profesional ----------
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000003"}', true);
select throws_ok(
  $$select public.crear_empresa('X', 'x-admin', 'barberia', null, null, null, null, null, null,
      'a0000000-0000-0000-0000-000000000003')$$,
  '42501', null, 'Un administrador no crea negocios');
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000004"}', true);
select throws_ok(
  $$select public.crear_empresa('X', 'x-cajero', 'barberia', null, null, null, null, null, null,
      'a0000000-0000-0000-0000-000000000004')$$,
  '42501', null, 'Un cajero no crea negocios');
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000005"}', true);
select throws_ok(
  $$select public.crear_empresa('X', 'x-prof', 'barberia', null, null, null, null, null, null,
      'a0000000-0000-0000-0000-000000000005')$$,
  '42501', null, 'Un profesional no crea negocios');

-- ---------- Super-admin ----------
select set_config('request.jwt.claims', '{"sub":"90000000-0000-0000-0000-000000000001"}', true);
select lives_ok(
  $$select public.crear_empresa('Barbería Nueva', 'barberia-nueva', 'barberia', 'Neiva', '3001234567',
      '900123456', null, 'Centro', 'Calle 1 # 2-3', 'a0000000-0000-0000-0000-000000000002')$$,
  'El super-admin crea un negocio');
select is(
  (select estado::text from public.empresas where slug = 'barberia-nueva'),
  'activa', 'El negocio nace activo');
select is(
  (select count(*)::int from public.sedes s join public.empresas e on e.id = s.empresa_id
    where e.slug = 'barberia-nueva' and s.nombre = 'Centro'),
  1, 'Se crea la sede principal');
select is(
  (select rol::text from public.miembros m join public.empresas e on e.id = m.empresa_id
    where e.slug = 'barberia-nueva' and m.usuario_id = 'a0000000-0000-0000-0000-000000000002'),
  'dueno', 'El usuario invitado queda como dueño');
select is(
  (select count(*)::int from public.auditoria a join public.empresas e on e.id = a.empresa_id
    where e.slug = 'barberia-nueva' and a.accion = 'INSERT'
      and a.usuario_id = '90000000-0000-0000-0000-000000000001'),
  3, 'Empresa, sede y dueño quedan en auditoría a nombre del super-admin');
select throws_ok(
  $$select public.crear_empresa('Otra', 'empresa-a', 'barberia', null, null, null, null, null, null,
      'a0000000-0000-0000-0000-000000000002')$$,
  '23505', null, 'No se repite el enlace (slug) de otro negocio');
select is(
  (select count(*)::int from public.empresas where nombre = 'Otra'),
  0, 'Si algo falla no queda un negocio a medias');
select throws_ok(
  $$select public.crear_empresa('Sin dueño', 'sin-dueno', 'barberia', null, null, null, null, null, null,
      'ffffffff-0000-0000-0000-000000000000')$$,
  '23503', null, 'Falla si el dueño no existe');
select is(
  (select count(*)::int from public.empresas where slug = 'sin-dueno')
    + (select count(*)::int from public.sedes s join public.empresas e on e.id = s.empresa_id where e.slug = 'sin-dueno'),
  0, 'Un dueño inexistente no deja empresa ni sede a medias');

-- ---------- El nuevo dueño ya ve su negocio ----------
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000002"}', true);
select is(
  (select array_agg(slug::text) from public.empresas),
  '{barberia-nueva}'::text[], 'El nuevo dueño ve solo su negocio');
select throws_ok(
  $$update public.empresas set estado = 'suspendida' where slug = 'barberia-nueva'$$,
  '42501', null, 'El nuevo dueño no cambia el estado de su negocio');
select throws_ok(
  $$update public.empresas set slug = 'otro-enlace' where slug = 'barberia-nueva'$$,
  '42501', null, 'El nuevo dueño no cambia el enlace de su negocio');

-- ---------- Servidor (service_role) ----------
reset role;
set local role service_role;
select is(
  public.usuario_por_correo('  Dueno@Prueba.local '),
  'a0000000-0000-0000-0000-000000000001'::uuid,
  'El servidor encuentra el usuario por correo, sin importar mayúsculas ni espacios');

select * from finish();
rollback;
