-- Servicios: aislamiento entre empresas, permisos por rol, guardar_servicio
-- (todo o nada, con RLS), reglas de precio y duración, empresa suspendida y auditoría.
begin;
create extension if not exists pgtap with schema extensions;
select plan(33);

insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-000000000001', 'dueno-a@prueba.local'),
  ('a0000000-0000-0000-0000-000000000002', 'admin-a@prueba.local'),
  ('a0000000-0000-0000-0000-000000000003', 'cajero-a@prueba.local'),
  ('a0000000-0000-0000-0000-000000000004', 'pro-a@prueba.local'),
  ('b0000000-0000-0000-0000-000000000001', 'dueno-b@prueba.local');

insert into public.empresas (id, nombre, slug) values
  ('e0000000-0000-0000-0000-00000000000a', 'Empresa A', 'empresa-a'),
  ('e0000000-0000-0000-0000-00000000000b', 'Empresa B', 'empresa-b');
insert into public.sedes (id, empresa_id, nombre) values
  ('5ede0000-0000-0000-0000-00000000000a', 'e0000000-0000-0000-0000-00000000000a', 'Sede A'),
  ('5ede0000-0000-0000-0000-00000000000b', 'e0000000-0000-0000-0000-00000000000b', 'Sede B');
insert into public.miembros (id, empresa_id, usuario_id, rol) values
  ('0e000000-0000-0000-0000-0000000000a1', 'e0000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000001', 'dueno'),
  ('0e000000-0000-0000-0000-0000000000a2', 'e0000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000002', 'administrador'),
  ('0e000000-0000-0000-0000-0000000000a3', 'e0000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000003', 'cajero'),
  ('0e000000-0000-0000-0000-0000000000a4', 'e0000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000004', 'profesional'),
  ('0e000000-0000-0000-0000-0000000000b1', 'e0000000-0000-0000-0000-00000000000b', 'b0000000-0000-0000-0000-000000000001', 'dueno');
insert into public.profesionales (id, empresa_id, sede_id, nombre, miembro_id, activo) values
  ('9f000000-0000-0000-0000-0000000000a1', 'e0000000-0000-0000-0000-00000000000a', '5ede0000-0000-0000-0000-00000000000a', 'Andrés', '0e000000-0000-0000-0000-0000000000a4', true),
  ('9f000000-0000-0000-0000-0000000000a2', 'e0000000-0000-0000-0000-00000000000a', '5ede0000-0000-0000-0000-00000000000a', 'Camilo', null, true),
  ('9f000000-0000-0000-0000-0000000000a3', 'e0000000-0000-0000-0000-00000000000a', '5ede0000-0000-0000-0000-00000000000a', 'Retirado', null, false),
  ('9f000000-0000-0000-0000-0000000000b1', 'e0000000-0000-0000-0000-00000000000b', '5ede0000-0000-0000-0000-00000000000b', 'Bruno', null, true);
insert into public.servicios (id, empresa_id, nombre, duracion_min, precio) values
  ('5e000000-0000-0000-0000-0000000000a1', 'e0000000-0000-0000-0000-00000000000a', 'Corte', 30, 25000),
  ('5e000000-0000-0000-0000-0000000000b1', 'e0000000-0000-0000-0000-00000000000b', 'Manicure', 40, 20000);
insert into public.servicios_profesionales (empresa_id, servicio_id, profesional_id) values
  ('e0000000-0000-0000-0000-00000000000a', '5e000000-0000-0000-0000-0000000000a1', '9f000000-0000-0000-0000-0000000000a3');

set local role authenticated;

-- ---------- Aislamiento: el dueño de A ----------
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000001"}', true);
select is((select count(*)::int from public.servicios), 1, 'El dueño de A ve solo los servicios de A');
select throws_ok(
  $$insert into public.servicios (empresa_id, nombre, duracion_min, precio)
    values ('e0000000-0000-0000-0000-00000000000b', 'Intruso', 30, 1000)$$,
  '42501', null, 'A no crea servicios en B');
update public.servicios set precio = 1 where id = '5e000000-0000-0000-0000-0000000000b1';
select throws_ok(
  $$select public.guardar_servicio('e0000000-0000-0000-0000-00000000000b', '5e000000-0000-0000-0000-0000000000b1',
      'Hackeado', 30, 1, '[]')$$,
  'P0002', null, 'A no edita servicios de B con guardar_servicio');
select throws_ok(
  $$select public.guardar_servicio('e0000000-0000-0000-0000-00000000000a', null, 'Con barbero ajeno', 30, 1000,
      '[{"profesional_id":"9f000000-0000-0000-0000-0000000000b1"}]')$$,
  '23503', null, 'No se asigna un profesional de otra empresa');
select is((select count(*)::int from public.servicios where nombre = 'Con barbero ajeno'), 0,
  'Si falla la asignación, el servicio tampoco se crea (todo o nada)');
select throws_ok(
  $$update public.servicios set empresa_id = 'e0000000-0000-0000-0000-00000000000b'
    where id = '5e000000-0000-0000-0000-0000000000a1'$$,
  '42501', null, 'A no mueve un servicio suyo a B');

select throws_ok(
  $$select public.guardar_servicio('e0000000-0000-0000-0000-00000000000a', '5e000000-0000-0000-0000-0000000000b1',
      'Hackeado', 30, 1, '[{"profesional_id":"9f000000-0000-0000-0000-0000000000a1"}]')$$,
  'P0002', null, 'A no edita un servicio de B aunque pase su propia empresa');
select is((select count(*)::int from public.servicios_profesionales), 1,
  'El dueño de A solo ve las asignaciones de A');
select throws_ok(
  $$delete from public.servicios where id = '5e000000-0000-0000-0000-0000000000a1'$$,
  '42501', null, 'Nadie borra servicios (se desactivan)');
select throws_ok(
  $$delete from public.servicios_profesionales$$,
  '42501', null, 'Nadie borra asignaciones (se desactivan)');
select throws_ok(
  $$select public.guardar_servicio('e0000000-0000-0000-0000-00000000000a', null, 'Doble', 30, 1000,
      '[{"profesional_id":"9f000000-0000-0000-0000-0000000000a1"},{"profesional_id":"9f000000-0000-0000-0000-0000000000a1"}]')$$,
  '22023', null, 'Un profesional repetido en la lista se rechaza');

-- ---------- Guardar con quién lo hace ----------
select lives_ok(
  $$select public.guardar_servicio('e0000000-0000-0000-0000-00000000000a', '5e000000-0000-0000-0000-0000000000a1',
      'Corte', 30, 25000,
      '[{"profesional_id":"9f000000-0000-0000-0000-0000000000a1","precio":30000},
        {"profesional_id":"9f000000-0000-0000-0000-0000000000a2","precio":null}]')$$,
  'El dueño guarda el servicio con dos profesionales');
select is((select precio from public.servicios_profesionales
           where profesional_id = '9f000000-0000-0000-0000-0000000000a1'), 30000::bigint,
  'Andrés queda con precio propio');
select lives_ok(
  $$select public.guardar_servicio('e0000000-0000-0000-0000-00000000000a', '5e000000-0000-0000-0000-0000000000a1',
      'Corte', 30, 25000, '[{"profesional_id":"9f000000-0000-0000-0000-0000000000a1","precio":null}]')$$,
  'Quita a Camilo');
select is((select activo from public.servicios_profesionales
           where profesional_id = '9f000000-0000-0000-0000-0000000000a2'), false,
  'Camilo queda desactivado (no se borra)');
select is((select activo from public.servicios_profesionales
           where profesional_id = '9f000000-0000-0000-0000-0000000000a3'), true,
  'Un profesional desactivado conserva su asignación');
select is((select precio from public.servicios_profesionales
           where profesional_id = '9f000000-0000-0000-0000-0000000000a1'), null::bigint,
  'Andrés vuelve al precio del servicio');

-- ---------- Reglas ----------
select throws_ok(
  $$select public.guardar_servicio('e0000000-0000-0000-0000-00000000000a', null, 'corte', 20, 1000, '[]')$$,
  '23505', null, 'No hay dos servicios activos con el mismo nombre (sin importar mayúsculas)');
select throws_ok(
  $$select public.guardar_servicio('e0000000-0000-0000-0000-00000000000a', null, 'Raro', 7, 1000, '[]')$$,
  '23514', null, 'La duración va de 5 en 5 minutos');
select throws_ok(
  $$select public.guardar_servicio('e0000000-0000-0000-0000-00000000000a', null, 'Negativo', 30, -1, '[]')$$,
  '23514', null, 'El precio no es negativo');

-- ---------- Administrador, cajero y profesional ----------
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000002"}', true);
select lives_ok(
  $$select public.guardar_servicio('e0000000-0000-0000-0000-00000000000a', null, 'Barba', 20, 15000, '[]')$$,
  'El administrador crea servicios');

select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000003"}', true);
select is((select count(*)::int from public.servicios), 2, 'El cajero ve los servicios (para cobrar)');
select throws_ok(
  $$select public.guardar_servicio('e0000000-0000-0000-0000-00000000000a', null, 'Del cajero', 20, 1, '[]')$$,
  '42501', null, 'El cajero no crea servicios');
update public.servicios set precio = 1 where id = '5e000000-0000-0000-0000-0000000000a1';

select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000004"}', true);
select is((select count(*)::int from public.servicios_profesionales), 3,
  'El profesional ve quién hace cada servicio (para agendar)');
select throws_ok(
  $$select public.guardar_servicio('e0000000-0000-0000-0000-00000000000a', '5e000000-0000-0000-0000-0000000000a1',
      'Corte', 30, 1, '[]')$$,
  'P0002', null, 'El profesional no edita servicios');
update public.servicios_profesionales set precio = 1 where servicio_id = '5e000000-0000-0000-0000-0000000000a1';

reset role;
select is((select precio from public.servicios where id = '5e000000-0000-0000-0000-0000000000a1'), 25000::bigint,
  'Ni el cajero ni el profesional cambiaron el precio');
select is((select count(*)::int from public.servicios_profesionales where precio = 1), 0,
  'El profesional no cambió precios propios');
select is((select precio from public.servicios where id = '5e000000-0000-0000-0000-0000000000b1'), 20000::bigint,
  'El servicio de B sigue intacto');
select ok((select count(*) from public.auditoria where tabla = 'servicios_profesionales') >= 2,
  'Los cambios de quién hace cada servicio quedan en auditoría');

-- ---------- anon (sin sesión) ----------
set local role anon;
select throws_ok($$select count(*) from public.servicios$$, '42501', null, 'Sin sesión no se leen servicios');
select throws_ok(
  $$select public.guardar_servicio('e0000000-0000-0000-0000-00000000000a', null, 'Anon', 30, 1, '[]')$$,
  '42501', null, 'Sin sesión no se llama guardar_servicio');
reset role;

-- ---------- Empresa suspendida ----------
update public.empresas set estado = 'suspendida' where id = 'e0000000-0000-0000-0000-00000000000a';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000001"}', true);
select is((select count(*)::int from public.servicios), 2, 'Suspendida: el dueño sigue viendo sus servicios');
select throws_ok(
  $$select public.guardar_servicio('e0000000-0000-0000-0000-00000000000a', null, 'Nuevo', 20, 1000, '[]')$$,
  '42501', null, 'Suspendida: no se crean servicios');

select * from finish();
rollback;
