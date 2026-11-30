-- Horarios y bloqueos: formato válido, aislamiento entre empresas, permisos por rol,
-- el profesional ve solo sus bloqueos, los bloqueos solo se anulan.
begin;
create extension if not exists pgtap with schema extensions;
select plan(33);

-- ---------- Validación del horario ----------
select ok(privado.horario_valido('{"1":[["08:00","12:00"],["14:00","19:00"]],"7":[]}'), 'Horario con almuerzo es válido');
select ok(privado.horario_valido(null), 'null (sigue la sede) es válido');
select ok(privado.horario_valido('{"1":[["00:00","24:00"]]}'), 'Todo el día es válido');
select ok(not privado.horario_valido('{"8":[]}'), 'Día 8 no existe');
select ok(not privado.horario_valido('{"1":[["08:10","12:00"]]}'), 'Las horas van de 15 en 15 minutos');
select ok(not privado.horario_valido('{"1":[["12:00","08:00"]]}'), 'El fin va después del inicio');
select ok(not privado.horario_valido('{"1":[["08:00","13:00"],["12:00","19:00"]]}'), 'Los tramos no se cruzan');
select ok(not privado.horario_valido('{"1":[["08:00","24:15"]]}'), 'No pasa de las 24:00');
select ok(not privado.horario_valido('{"1":[["06:00","07:00"],["08:00","09:00"],["10:00","11:00"],["12:00","13:00"]]}'),
  'Máximo 3 tramos por día');
select ok(not privado.horario_valido('[]'), 'Debe ser un objeto por día');
select ok(not privado.horario_valido('{"1":[[null,"12:00"]]}'), 'Una hora vacía (null) no pasa');
select ok(not privado.horario_valido('{"1":[["08:00",null]]}'), 'Una hora final vacía (null) no pasa');
select ok(not privado.horario_valido('{"1":"x"}'), 'Un día que no es lista no pasa');
select ok(not privado.horario_valido('{"1":[["08:00"]]}'), 'Un tramo con una sola hora no pasa');
select ok(not privado.horario_valido('{"1":[[8,12]]}'), 'Las horas son texto, no números');

insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-000000000001', 'dueno-a@prueba.local'),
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
  ('0e000000-0000-0000-0000-0000000000a3', 'e0000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000003', 'cajero'),
  ('0e000000-0000-0000-0000-0000000000a4', 'e0000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000004', 'profesional'),
  ('0e000000-0000-0000-0000-0000000000b1', 'e0000000-0000-0000-0000-00000000000b', 'b0000000-0000-0000-0000-000000000001', 'dueno');
insert into public.profesionales (id, empresa_id, sede_id, nombre, miembro_id) values
  ('9f000000-0000-0000-0000-0000000000a1', 'e0000000-0000-0000-0000-00000000000a', '5ede0000-0000-0000-0000-00000000000a', 'Andrés', '0e000000-0000-0000-0000-0000000000a4'),
  ('9f000000-0000-0000-0000-0000000000a2', 'e0000000-0000-0000-0000-00000000000a', '5ede0000-0000-0000-0000-00000000000a', 'Camilo', null),
  ('9f000000-0000-0000-0000-0000000000b1', 'e0000000-0000-0000-0000-00000000000b', '5ede0000-0000-0000-0000-00000000000b', 'Bruno', null);
insert into public.bloqueos (id, empresa_id, profesional_id, inicio, fin, motivo) values
  ('b1000000-0000-0000-0000-0000000000a1', 'e0000000-0000-0000-0000-00000000000a', '9f000000-0000-0000-0000-0000000000a1',
   '2026-12-24 00:00-05', '2026-12-25 00:00-05', 'dia_libre'),
  ('b1000000-0000-0000-0000-0000000000a2', 'e0000000-0000-0000-0000-00000000000a', '9f000000-0000-0000-0000-0000000000a2',
   '2026-12-26 00:00-05', '2027-01-02 00:00-05', 'vacaciones'),
  ('b1000000-0000-0000-0000-0000000000b1', 'e0000000-0000-0000-0000-00000000000b', '9f000000-0000-0000-0000-0000000000b1',
   '2026-12-24 00:00-05', '2026-12-25 00:00-05', 'dia_libre');

set local role authenticated;

-- ---------- Dueño de A ----------
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000001"}', true);
select lives_ok(
  $$update public.profesionales set horario = '{"1":[["09:00","13:00"],["14:00","18:00"]]}'
    where id = '9f000000-0000-0000-0000-0000000000a2'$$,
  'El dueño pone horario propio a un profesional');
select throws_ok(
  $$update public.sedes set horario = '{"1":[["08:10","12:00"]]}' where id = '5ede0000-0000-0000-0000-00000000000a'$$,
  '23514', null, 'Un horario mal formado no se guarda');
select is((select count(*)::int from public.bloqueos), 2, 'El dueño de A ve solo los bloqueos de A');
select throws_ok(
  $$insert into public.bloqueos (empresa_id, profesional_id, inicio, fin, motivo)
    values ('e0000000-0000-0000-0000-00000000000a', '9f000000-0000-0000-0000-0000000000b1', now(), now() + interval '1 hour', 'otro')$$,
  '23503', null, 'No se bloquea a un profesional de otra empresa');
select throws_ok(
  $$insert into public.bloqueos (empresa_id, profesional_id, inicio, fin, motivo)
    values ('e0000000-0000-0000-0000-00000000000a', '9f000000-0000-0000-0000-0000000000a1', now(), now() - interval '1 hour', 'otro')$$,
  '23514', null, 'El fin del bloqueo va después del inicio');
select throws_ok(
  $$update public.bloqueos set inicio = now() where id = 'b1000000-0000-0000-0000-0000000000a1'$$,
  '42501', null, 'Un bloqueo no se edita: se anula y se crea otro');
select lives_ok(
  $$update public.bloqueos set activo = false where id = 'b1000000-0000-0000-0000-0000000000a1'$$,
  'Un bloqueo se anula');
select throws_ok($$delete from public.bloqueos$$, '42501', null, 'Nadie borra bloqueos');
select throws_ok(
  $$insert into public.bloqueos (empresa_id, profesional_id, inicio, fin, motivo)
    values ('e0000000-0000-0000-0000-00000000000b', '9f000000-0000-0000-0000-0000000000b1', now(), now() + interval '1 hour', 'otro')$$,
  '42501', null, 'A no crea bloqueos en B');
update public.sedes set horario = '{"1":[]}' where id = '5ede0000-0000-0000-0000-00000000000b';

-- ---------- Cajero ----------
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000003"}', true);
select is((select count(*)::int from public.bloqueos), 2, 'El cajero ve los bloqueos (para agendar)');
select throws_ok(
  $$insert into public.bloqueos (empresa_id, profesional_id, inicio, fin, motivo)
    values ('e0000000-0000-0000-0000-00000000000a', '9f000000-0000-0000-0000-0000000000a1', now(), now() + interval '1 hour', 'otro')$$,
  '42501', null, 'El cajero no crea bloqueos');

-- ---------- Profesional ----------
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000004"}', true);
select is((select count(*)::int from public.bloqueos), 1, 'El profesional ve solo sus propios bloqueos');
update public.bloqueos set activo = false where id = 'b1000000-0000-0000-0000-0000000000a2';
update public.sedes set horario = '{"1":[]}' where id = '5ede0000-0000-0000-0000-00000000000a';
update public.profesionales set horario = '{"1":[]}' where id = '9f000000-0000-0000-0000-0000000000a1';
reset role;
select is((select horario from public.profesionales where id = '9f000000-0000-0000-0000-0000000000a1'), null,
  'El profesional no cambia su propio horario');
select is((select horario -> '1' from public.sedes where id = '5ede0000-0000-0000-0000-00000000000a'),
  '[["08:00","19:00"]]'::jsonb, 'El profesional no cambia el horario de la sede');
select is((select activo from public.bloqueos where id = 'b1000000-0000-0000-0000-0000000000a2'), true,
  'El profesional no anula bloqueos');
select is((select horario -> '1' from public.sedes where id = '5ede0000-0000-0000-0000-00000000000b'),
  '[["08:00","19:00"]]'::jsonb, 'A no cambia el horario de la sede de B');

-- ---------- Empresa suspendida ----------
update public.empresas set estado = 'suspendida' where id = 'e0000000-0000-0000-0000-00000000000a';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000001"}', true);
select is((select count(*)::int from public.bloqueos), 2, 'Suspendida: el dueño sigue viendo los bloqueos');
select throws_ok(
  $$insert into public.bloqueos (empresa_id, profesional_id, inicio, fin, motivo)
    values ('e0000000-0000-0000-0000-00000000000a', '9f000000-0000-0000-0000-0000000000a1', now(), now() + interval '1 hour', 'otro')$$,
  '42501', null, 'Suspendida: no se crean bloqueos');
reset role;

select * from finish();
rollback;
