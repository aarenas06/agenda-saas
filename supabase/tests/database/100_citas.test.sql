-- Citas: sin cruces, dentro del horario y sin bloqueos, el profesional debe hacer el servicio,
-- fin y precio los calcula la base, orden de los estados, aislamiento y permisos por rol.
-- Fechas: lunes 1 y domingo 7 de junio de 2099 (hora de Colombia, -05).
begin;
create extension if not exists pgtap with schema extensions;
select plan(37);

insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-000000000001', 'dueno-a@prueba.local'),
  ('a0000000-0000-0000-0000-000000000003', 'cajero-a@prueba.local'),
  ('a0000000-0000-0000-0000-000000000004', 'pro-a@prueba.local'),
  ('b0000000-0000-0000-0000-000000000001', 'dueno-b@prueba.local');
insert into public.empresas (id, nombre, slug) values
  ('e0000000-0000-0000-0000-00000000000a', 'Empresa A', 'empresa-a'),
  ('e0000000-0000-0000-0000-00000000000b', 'Empresa B', 'empresa-b');
-- Sede A: lunes a sábado 8:00-19:00, domingo cerrado (valor por defecto).
insert into public.sedes (id, empresa_id, nombre) values
  ('5ede0000-0000-0000-0000-00000000000a', 'e0000000-0000-0000-0000-00000000000a', 'Sede A'),
  ('5ede0000-0000-0000-0000-00000000000b', 'e0000000-0000-0000-0000-00000000000b', 'Sede B');
insert into public.miembros (id, empresa_id, usuario_id, rol) values
  ('0e000000-0000-0000-0000-0000000000a1', 'e0000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000001', 'dueno'),
  ('0e000000-0000-0000-0000-0000000000a3', 'e0000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000003', 'cajero'),
  ('0e000000-0000-0000-0000-0000000000a4', 'e0000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000004', 'profesional'),
  ('0e000000-0000-0000-0000-0000000000b1', 'e0000000-0000-0000-0000-00000000000b', 'b0000000-0000-0000-0000-000000000001', 'dueno');
-- Andrés (con cuenta) trabaja el horario de la sede; Camilo almuerza de 12 a 14.
insert into public.profesionales (id, empresa_id, sede_id, nombre, miembro_id, horario) values
  ('9f000000-0000-0000-0000-0000000000a1', 'e0000000-0000-0000-0000-00000000000a', '5ede0000-0000-0000-0000-00000000000a', 'Andrés',
   '0e000000-0000-0000-0000-0000000000a4', null),
  ('9f000000-0000-0000-0000-0000000000a2', 'e0000000-0000-0000-0000-00000000000a', '5ede0000-0000-0000-0000-00000000000a', 'Camilo',
   null, '{"1":[["08:00","12:00"],["14:00","19:00"]]}'),
  ('9f000000-0000-0000-0000-0000000000b1', 'e0000000-0000-0000-0000-00000000000b', '5ede0000-0000-0000-0000-00000000000b', 'Bruno', null, null);
insert into public.servicios (id, empresa_id, nombre, duracion_min, precio) values
  ('5e000000-0000-0000-0000-0000000000a1', 'e0000000-0000-0000-0000-00000000000a', 'Corte', 30, 25000),
  ('5e000000-0000-0000-0000-0000000000a2', 'e0000000-0000-0000-0000-00000000000a', 'Barba', 20, 15000),
  ('5e000000-0000-0000-0000-0000000000b1', 'e0000000-0000-0000-0000-00000000000b', 'Manicure', 40, 20000);
-- Andrés hace Corte (precio propio 30.000) y Barba; Camilo solo Corte; Bruno Manicure.
insert into public.servicios_profesionales (empresa_id, servicio_id, profesional_id, precio) values
  ('e0000000-0000-0000-0000-00000000000a', '5e000000-0000-0000-0000-0000000000a1', '9f000000-0000-0000-0000-0000000000a1', 30000),
  ('e0000000-0000-0000-0000-00000000000a', '5e000000-0000-0000-0000-0000000000a2', '9f000000-0000-0000-0000-0000000000a1', null),
  ('e0000000-0000-0000-0000-00000000000a', '5e000000-0000-0000-0000-0000000000a1', '9f000000-0000-0000-0000-0000000000a2', null),
  ('e0000000-0000-0000-0000-00000000000b', '5e000000-0000-0000-0000-0000000000b1', '9f000000-0000-0000-0000-0000000000b1', null);
-- Andrés tiene un bloqueo el lunes de 15:00 a 16:00.
insert into public.bloqueos (empresa_id, profesional_id, inicio, fin, motivo) values
  ('e0000000-0000-0000-0000-00000000000a', '9f000000-0000-0000-0000-0000000000a1',
   '2099-06-01 15:00-05', '2099-06-01 16:00-05', 'diligencia');
insert into public.citas (id, empresa_id, profesional_id, servicio_id, inicio) values
  ('c0000000-0000-0000-0000-0000000000b1', 'e0000000-0000-0000-0000-00000000000b', '9f000000-0000-0000-0000-0000000000b1',
   '5e000000-0000-0000-0000-0000000000b1', '2099-06-01 10:00-05');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000001"}', true);

-- ---------- Crear: fin y precio los pone la base ----------
-- (La cita de las 9:00 la crea postgres con un id fijo para poder seguirla; nadie más elige el id.)
reset role;
insert into public.citas (id, empresa_id, profesional_id, servicio_id, inicio)
  values ('c0000000-0000-0000-0000-0000000000a1', 'e0000000-0000-0000-0000-00000000000a',
          '9f000000-0000-0000-0000-0000000000a1', '5e000000-0000-0000-0000-0000000000a1', '2099-06-01 09:00-05');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000001"}', true);
select lives_ok(
  $$insert into public.citas (empresa_id, profesional_id, servicio_id, inicio)
    values ('e0000000-0000-0000-0000-00000000000a', '9f000000-0000-0000-0000-0000000000a1',
            '5e000000-0000-0000-0000-0000000000a1', '2099-06-01 11:30-05')$$,
  'El dueño agenda un corte con Andrés el lunes a las 11:30');
select is((select row(fin, precio, estado, origen)::text from public.citas where id = 'c0000000-0000-0000-0000-0000000000a1'),
  row('2099-06-01 09:30-05'::timestamptz, 30000::bigint, 'reservada', 'panel')::text,
  'Termina a las 9:30 y cuesta el precio propio de Andrés (30.000)');

-- ---------- Sin cruces ----------
select throws_ok(
  $$insert into public.citas (empresa_id, profesional_id, servicio_id, inicio)
    values ('e0000000-0000-0000-0000-00000000000a', '9f000000-0000-0000-0000-0000000000a1',
            '5e000000-0000-0000-0000-0000000000a2', '2099-06-01 09:15-05')$$,
  '23P01', null, 'Dos citas de Andrés no se cruzan');
select lives_ok(
  $$insert into public.citas (empresa_id, profesional_id, servicio_id, inicio)
    values ('e0000000-0000-0000-0000-00000000000a', '9f000000-0000-0000-0000-0000000000a1',
            '5e000000-0000-0000-0000-0000000000a2', '2099-06-01 09:30-05')$$,
  'Una cita puede empezar justo cuando termina la anterior');
select lives_ok(
  $$insert into public.citas (empresa_id, profesional_id, servicio_id, inicio)
    values ('e0000000-0000-0000-0000-00000000000a', '9f000000-0000-0000-0000-0000000000a2',
            '5e000000-0000-0000-0000-0000000000a1', '2099-06-01 09:00-05')$$,
  'Otro profesional sí puede atender a la misma hora');

-- ---------- Horario, bloqueos y servicio ----------
select throws_ok(
  $$insert into public.citas (empresa_id, profesional_id, servicio_id, inicio)
    values ('e0000000-0000-0000-0000-00000000000a', '9f000000-0000-0000-0000-0000000000a1',
            '5e000000-0000-0000-0000-0000000000a1', '2099-06-01 18:45-05')$$,
  '23514', null, 'No se agenda si termina después del cierre (19:00)');
select throws_ok(
  $$insert into public.citas (empresa_id, profesional_id, servicio_id, inicio)
    values ('e0000000-0000-0000-0000-00000000000a', '9f000000-0000-0000-0000-0000000000a2',
            '5e000000-0000-0000-0000-0000000000a1', '2099-06-01 12:30-05')$$,
  '23514', null, 'No se agenda en el almuerzo de Camilo');
select throws_ok(
  $$insert into public.citas (empresa_id, profesional_id, servicio_id, inicio)
    values ('e0000000-0000-0000-0000-00000000000a', '9f000000-0000-0000-0000-0000000000a1',
            '5e000000-0000-0000-0000-0000000000a1', '2099-06-07 10:00-05')$$,
  '23514', null, 'No se agenda el domingo (la sede cierra)');
select throws_ok(
  $$insert into public.citas (empresa_id, profesional_id, servicio_id, inicio)
    values ('e0000000-0000-0000-0000-00000000000a', '9f000000-0000-0000-0000-0000000000a1',
            '5e000000-0000-0000-0000-0000000000a1', '2099-06-01 15:30-05')$$,
  '23514', null, 'No se agenda en un bloqueo');
select throws_ok(
  $$insert into public.citas (empresa_id, profesional_id, servicio_id, inicio)
    values ('e0000000-0000-0000-0000-00000000000a', '9f000000-0000-0000-0000-0000000000a2',
            '5e000000-0000-0000-0000-0000000000a2', '2099-06-01 10:00-05')$$,
  '23514', null, 'Camilo no hace barba: no se agenda');
select throws_ok(
  $$insert into public.citas (empresa_id, profesional_id, servicio_id, inicio)
    values ('e0000000-0000-0000-0000-00000000000a', '9f000000-0000-0000-0000-0000000000a1',
            '5e000000-0000-0000-0000-0000000000a1', '2099-06-01 10:07-05')$$,
  '23514', null, 'La hora va de 5 en 5 minutos');

-- ---------- Lo que pone la base no se manda desde afuera ----------
select throws_ok(
  $$insert into public.citas (empresa_id, profesional_id, servicio_id, inicio, precio)
    values ('e0000000-0000-0000-0000-00000000000a', '9f000000-0000-0000-0000-0000000000a1',
            '5e000000-0000-0000-0000-0000000000a1', '2099-06-01 11:00-05', 1)$$,
  '42501', null, 'Nadie fija el precio a mano');
select throws_ok(
  $$update public.citas set fin = '2099-06-01 18:00-05' where id = 'c0000000-0000-0000-0000-0000000000a1'$$,
  '42501', null, 'Nadie alarga una cita a mano');
select throws_ok(
  $$insert into public.citas (empresa_id, profesional_id, servicio_id, inicio, origen)
    values ('e0000000-0000-0000-0000-00000000000a', '9f000000-0000-0000-0000-0000000000a1',
            '5e000000-0000-0000-0000-0000000000a1', '2099-06-01 11:00-05', 'reserva_web')$$,
  '42501', null, 'Desde el panel no se finge una reserva en línea');
select lives_ok(
  $$insert into public.citas (empresa_id, profesional_id, servicio_id, inicio, estado, origen)
    values ('e0000000-0000-0000-0000-00000000000a', '9f000000-0000-0000-0000-0000000000a2',
            '5e000000-0000-0000-0000-0000000000a1', '2099-06-01 10:00-05', 'en_curso', 'sin_cita')$$,
  'Se registra un cliente que llegó sin cita (ya en curso)');

-- ---------- Estados ----------
select throws_ok(
  $$update public.citas set estado = 'atendida' where id = 'c0000000-0000-0000-0000-0000000000a1'$$,
  '23514', null, 'De reservada no se salta a atendida');
select throws_ok(
  $$update public.citas set estado = 'cancelada' where id = 'c0000000-0000-0000-0000-0000000000a1'$$,
  '23514', null, 'Para cancelar hay que escribir el motivo');
select lives_ok(
  $$update public.citas set estado = 'cancelada', motivo_cancelacion = 'El cliente avisó que no puede'
    where id = 'c0000000-0000-0000-0000-0000000000a1'$$,
  'Se cancela con motivo');
select lives_ok(
  $$insert into public.citas (empresa_id, profesional_id, servicio_id, inicio)
    values ('e0000000-0000-0000-0000-00000000000a', '9f000000-0000-0000-0000-0000000000a1',
            '5e000000-0000-0000-0000-0000000000a1', '2099-06-01 09:00-05')$$,
  'Una cita cancelada libera la hora');
select throws_ok(
  $$update public.citas set estado = 'reservada' where id = 'c0000000-0000-0000-0000-0000000000a1'$$,
  '23514', null, 'Una cita cancelada no se revive');
select throws_ok($$delete from public.citas$$, '42501', null, 'Nadie borra citas');

-- ---------- Aislamiento ----------
select is((select count(*)::int from public.citas where empresa_id = 'e0000000-0000-0000-0000-00000000000b'), 0,
  'A no ve las citas de B');
select throws_ok(
  $$insert into public.citas (empresa_id, profesional_id, servicio_id, inicio)
    values ('e0000000-0000-0000-0000-00000000000a', '9f000000-0000-0000-0000-0000000000a1',
            '5e000000-0000-0000-0000-0000000000b1', '2099-06-01 11:00-05')$$,
  '23514', null, 'No se agenda un servicio de otra empresa');
select throws_ok(
  $$insert into public.citas (empresa_id, profesional_id, servicio_id, inicio)
    values ('e0000000-0000-0000-0000-00000000000b', '9f000000-0000-0000-0000-0000000000b1',
            '5e000000-0000-0000-0000-0000000000b1', '2099-06-01 03:00-05')$$,
  '42501', null, 'En otra empresa siempre "sin permiso" (los errores no revelan sus horarios)');
select throws_ok(
  $$insert into public.citas (empresa_id, profesional_id, servicio_id, inicio)
    values ('e0000000-0000-0000-0000-00000000000b', '9f000000-0000-0000-0000-0000000000b1',
            '5e000000-0000-0000-0000-0000000000a1', '2099-06-01 11:00-05')$$,
  '42501', null, 'En otra empresa siempre "sin permiso", aunque el servicio no cuadre');
update public.citas set nota = 'hackeada' where id = 'c0000000-0000-0000-0000-0000000000b1';
select throws_ok(
  $$insert into public.citas (empresa_id, profesional_id, servicio_id, inicio)
    values ('e0000000-0000-0000-0000-00000000000a', '9f000000-0000-0000-0000-0000000000a1',
            '5e000000-0000-0000-0000-0000000000a1', now() - interval '2 days')$$,
  '23514', null, 'No se agenda en el pasado');
select throws_ok(
  $$update public.citas set inicio = '2099-06-01 15:00-05'
    where profesional_id = '9f000000-0000-0000-0000-0000000000a1' and inicio = '2099-06-01 11:30-05'$$,
  '23514', null, 'Mover una cita a un bloqueo no se puede');
select throws_ok(
  $$select privado.esta_disponible('9f000000-0000-0000-0000-0000000000b1', now(), now() + interval '1 hour')$$,
  '42501', null, 'Nadie consulta la disponibilidad de otros por fuera');

-- ---------- Cajero y profesional ----------
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000003"}', true);
select lives_ok(
  $$insert into public.citas (empresa_id, profesional_id, servicio_id, inicio)
    values ('e0000000-0000-0000-0000-00000000000a', '9f000000-0000-0000-0000-0000000000a2',
            '5e000000-0000-0000-0000-0000000000a1', '2099-06-01 14:00-05')$$,
  'El cajero agenda');
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000004"}', true);
select is((select count(distinct profesional_id)::int from public.citas), 1, 'El profesional ve solo sus citas');
select throws_ok(
  $$insert into public.citas (empresa_id, profesional_id, servicio_id, inicio)
    values ('e0000000-0000-0000-0000-00000000000a', '9f000000-0000-0000-0000-0000000000a1',
            '5e000000-0000-0000-0000-0000000000a1', '2099-06-01 11:00-05')$$,
  '42501', null, 'El profesional no agenda (por ahora)');
update public.citas set estado = 'en_curso' where profesional_id = '9f000000-0000-0000-0000-0000000000a1';

reset role;
select is((select nota from public.citas where id = 'c0000000-0000-0000-0000-0000000000b1'), null,
  'A no cambia citas de B');
select is((select count(*)::int from public.citas
           where profesional_id = '9f000000-0000-0000-0000-0000000000a1' and estado = 'en_curso'), 0,
  'El profesional no cambia el estado de sus citas (por ahora)');
set local role authenticated;

-- ---------- Suspendida y sin sesión ----------
reset role;
update public.empresas set estado = 'suspendida' where id = 'e0000000-0000-0000-0000-00000000000a';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000001"}', true);
select ok((select count(*) from public.citas) > 0, 'Suspendida: se siguen viendo las citas');
select throws_ok(
  $$insert into public.citas (empresa_id, profesional_id, servicio_id, inicio)
    values ('e0000000-0000-0000-0000-00000000000a', '9f000000-0000-0000-0000-0000000000a1',
            '5e000000-0000-0000-0000-0000000000a1', '2099-06-01 11:00-05')$$,
  '42501', null, 'Suspendida: no se agenda');
reset role;
set local role anon;
select throws_ok($$select count(*) from public.citas$$, '42501', null, 'Sin sesión no se ven citas');
reset role;
select ok((select count(*) from public.auditoria where tabla = 'citas') >= 5, 'Cada cambio de cita queda en auditoría');

select * from finish();
rollback;
