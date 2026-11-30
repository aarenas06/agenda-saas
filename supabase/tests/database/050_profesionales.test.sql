-- Profesionales: aislamiento entre empresas, permisos por rol, enlace con cuentas,
-- límite del plan, empresa suspendida y auditoría.
begin;
create extension if not exists pgtap with schema extensions;
select plan(22);

insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-000000000001', 'dueno-a@prueba.local'),
  ('a0000000-0000-0000-0000-000000000002', 'admin-a@prueba.local'),
  ('a0000000-0000-0000-0000-000000000003', 'cajero-a@prueba.local'),
  ('a0000000-0000-0000-0000-000000000004', 'pro1-a@prueba.local'),
  ('a0000000-0000-0000-0000-000000000005', 'pro2-a@prueba.local'),
  ('b0000000-0000-0000-0000-000000000001', 'dueno-b@prueba.local'),
  ('b0000000-0000-0000-0000-000000000004', 'pro-b@prueba.local');

insert into public.planes (id, codigo, nombre, limites) values
  ('9a000000-0000-0000-0000-000000000001', 'mini', 'Mini', '{"profesionales": 3}');
insert into public.empresas (id, nombre, slug, plan_id) values
  ('e0000000-0000-0000-0000-00000000000a', 'Empresa A', 'empresa-a', '9a000000-0000-0000-0000-000000000001'),
  ('e0000000-0000-0000-0000-00000000000b', 'Empresa B', 'empresa-b', null);
insert into public.sedes (id, empresa_id, nombre) values
  ('5ede0000-0000-0000-0000-00000000000a', 'e0000000-0000-0000-0000-00000000000a', 'Sede A'),
  ('5ede0000-0000-0000-0000-00000000000b', 'e0000000-0000-0000-0000-00000000000b', 'Sede B');
insert into public.miembros (id, empresa_id, usuario_id, rol) values
  ('0e000000-0000-0000-0000-0000000000a1', 'e0000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000001', 'dueno'),
  ('0e000000-0000-0000-0000-0000000000a2', 'e0000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000002', 'administrador'),
  ('0e000000-0000-0000-0000-0000000000a3', 'e0000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000003', 'cajero'),
  ('0e000000-0000-0000-0000-0000000000a4', 'e0000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000004', 'profesional'),
  ('0e000000-0000-0000-0000-0000000000a5', 'e0000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000005', 'profesional'),
  ('0e000000-0000-0000-0000-0000000000b1', 'e0000000-0000-0000-0000-00000000000b', 'b0000000-0000-0000-0000-000000000001', 'dueno'),
  ('0e000000-0000-0000-0000-0000000000b4', 'e0000000-0000-0000-0000-00000000000b', 'b0000000-0000-0000-0000-000000000004', 'profesional');
insert into public.profesionales (id, empresa_id, sede_id, nombre, miembro_id) values
  ('9f000000-0000-0000-0000-0000000000a1', 'e0000000-0000-0000-0000-00000000000a', '5ede0000-0000-0000-0000-00000000000a', 'Andrés', '0e000000-0000-0000-0000-0000000000a4'),
  ('9f000000-0000-0000-0000-0000000000a2', 'e0000000-0000-0000-0000-00000000000a', '5ede0000-0000-0000-0000-00000000000a', 'Camilo', null),
  ('9f000000-0000-0000-0000-0000000000b1', 'e0000000-0000-0000-0000-00000000000b', '5ede0000-0000-0000-0000-00000000000b', 'Bruno', null);

set local role authenticated;

-- ---------- Dueño de A ----------
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000001"}', true);
select is((select count(*)::int from public.profesionales), 2, 'El dueño de A ve solo los 2 profesionales de A');
select throws_ok(
  $$insert into public.profesionales (empresa_id, sede_id, nombre)
    values ('e0000000-0000-0000-0000-00000000000b', '5ede0000-0000-0000-0000-00000000000b', 'Intruso')$$,
  '42501', null, 'A no crea profesionales en B');
update public.profesionales set nombre = 'Hackeado' where id = '9f000000-0000-0000-0000-0000000000b1';
select throws_ok(
  $$update public.profesionales set empresa_id = 'e0000000-0000-0000-0000-00000000000b'
    where id = '9f000000-0000-0000-0000-0000000000a2'$$,
  '42501', null, 'A no mueve un profesional suyo a B');
select throws_ok(
  $$insert into public.profesionales (empresa_id, sede_id, nombre)
    values ('e0000000-0000-0000-0000-00000000000a', '5ede0000-0000-0000-0000-00000000000b', 'Sede ajena')$$,
  '23503', null, 'No se usa una sede de otra empresa');
select throws_ok(
  $$update public.profesionales set miembro_id = '0e000000-0000-0000-0000-0000000000b4'
    where id = '9f000000-0000-0000-0000-0000000000a2'$$,
  '23514', null, 'No se enlaza la cuenta de un profesional de otra empresa (ni siquiera la ve)');
select throws_ok(
  $$update public.profesionales set miembro_id = '0e000000-0000-0000-0000-0000000000a3'
    where id = '9f000000-0000-0000-0000-0000000000a2'$$,
  '23514', null, 'Solo se enlaza una cuenta con rol profesional');
select lives_ok(
  $$update public.profesionales set miembro_id = '0e000000-0000-0000-0000-0000000000a5'
    where id = '9f000000-0000-0000-0000-0000000000a2'$$,
  'El dueño da acceso a un profesional enlazando su cuenta');
select throws_ok(
  $$insert into public.profesionales (empresa_id, sede_id, nombre)
    values ('e0000000-0000-0000-0000-00000000000a', '5ede0000-0000-0000-0000-00000000000a', 'andrés')$$,
  '23505', null, 'No hay dos profesionales activos con el mismo nombre');
select throws_ok(
  $$delete from public.profesionales where id = '9f000000-0000-0000-0000-0000000000a2'$$,
  '42501', null, 'Nadie borra profesionales (se desactivan)');

-- ---------- Administrador de A ----------
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000002"}', true);
select lives_ok(
  $$insert into public.profesionales (empresa_id, sede_id, nombre, celular)
    values ('e0000000-0000-0000-0000-00000000000a', '5ede0000-0000-0000-0000-00000000000a', 'Johan', '3001234567')$$,
  'El administrador agrega profesionales');
select throws_ok(
  $$insert into public.profesionales (empresa_id, sede_id, nombre)
    values ('e0000000-0000-0000-0000-00000000000a', '5ede0000-0000-0000-0000-00000000000a', 'Cuarto')$$,
  'P0001', null, 'El plan Mini no deja pasar de 3 profesionales activos');
update public.profesionales set activo = false where nombre = 'Johan';
select lives_ok(
  $$insert into public.profesionales (empresa_id, sede_id, nombre)
    values ('e0000000-0000-0000-0000-00000000000a', '5ede0000-0000-0000-0000-00000000000a', 'Cuarto')$$,
  'Al desactivar uno, se libera el cupo');
select throws_ok(
  $$update public.profesionales set activo = true where nombre = 'Johan'$$,
  'P0001', null, 'Reactivar también respeta el límite del plan');

-- ---------- Cajero de A ----------
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000003"}', true);
select is((select count(*)::int from public.profesionales), 4, 'El cajero ve todo el equipo (para la agenda)');
select throws_ok(
  $$insert into public.profesionales (empresa_id, sede_id, nombre)
    values ('e0000000-0000-0000-0000-00000000000a', '5ede0000-0000-0000-0000-00000000000a', 'X')$$,
  '42501', null, 'El cajero no agrega profesionales');

-- ---------- Profesional de A ----------
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000004"}', true);
select is((select array_agg(nombre::text) from public.profesionales), '{Andrés}'::text[],
  'El profesional solo se ve a sí mismo');
update public.profesionales set nombre = 'Andrés Jefe' where id = '9f000000-0000-0000-0000-0000000000a1';

-- ---------- Empresa suspendida ----------
reset role;
update public.empresas set estado = 'suspendida' where id = 'e0000000-0000-0000-0000-00000000000a';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000001"}', true);
select is((select count(*)::int from public.profesionales), 4, 'Suspendida: el dueño sigue viendo su equipo');
select throws_ok(
  $$insert into public.profesionales (empresa_id, sede_id, nombre)
    values ('e0000000-0000-0000-0000-00000000000a', '5ede0000-0000-0000-0000-00000000000a', 'Nuevo')$$,
  '42501', null, 'Suspendida: no agrega profesionales');

-- ---------- anon ----------
set local role anon;
select throws_ok('select * from public.profesionales', '42501', null, 'anon no lee profesionales');

-- ---------- Verificación como postgres ----------
reset role;
select is((select nombre from public.profesionales where id = '9f000000-0000-0000-0000-0000000000b1'),
  'Bruno', 'El profesional de B quedó intacto');
select is((select nombre from public.profesionales where id = '9f000000-0000-0000-0000-0000000000a1'),
  'Andrés', 'El profesional no se cambia el nombre a sí mismo');
select ok(
  (select count(*) from public.auditoria where tabla = 'profesionales'
     and usuario_id = 'a0000000-0000-0000-0000-000000000002' and accion = 'INSERT') >= 2,
  'Las altas del administrador quedan en auditoría');

select * from finish();
rollback;
