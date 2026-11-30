-- Clientes: aislamiento entre empresas, permisos por rol (el profesional no ve clientes),
-- autorización obligatoria, anonimización solo del dueño, auditoría sin datos personales.
begin;
create extension if not exists pgtap with schema extensions;
select plan(37);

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
insert into public.profesionales (id, empresa_id, sede_id, nombre) values
  ('9f000000-0000-0000-0000-0000000000a1', 'e0000000-0000-0000-0000-00000000000a', '5ede0000-0000-0000-0000-00000000000a', 'Andrés'),
  ('9f000000-0000-0000-0000-0000000000b1', 'e0000000-0000-0000-0000-00000000000b', '5ede0000-0000-0000-0000-00000000000b', 'Bruno');

-- Un cliente en cada empresa (como postgres, en una sola sentencia con su autorización).
with c as (
  insert into public.clientes (id, empresa_id, nombre, celular) values
    ('c1000000-0000-0000-0000-0000000000a1', 'e0000000-0000-0000-0000-00000000000a', 'Juan A', '3001112222'),
    ('c1000000-0000-0000-0000-0000000000b1', 'e0000000-0000-0000-0000-00000000000b', 'Laura B', '3003334444')
  returning id, empresa_id
)
insert into public.autorizaciones_datos (empresa_id, cliente_id, otorgada, medio, version, texto)
select empresa_id, id, true, 'presencial', 'prueba', 'Texto de autorización de prueba para pgTAP.' from c;

-- Sin autorización, un cliente no se puede guardar (aunque sea postgres).
-- La revisión es diferida (al confirmar); aquí se fuerza a revisar en el momento.
set constraints exigir_autorizacion immediate;
select throws_ok(
  $$insert into public.clientes (empresa_id, nombre) values ('e0000000-0000-0000-0000-00000000000a', 'Sin permiso')$$,
  '23514', null, 'Un cliente sin autorización de datos no se guarda');
set constraints exigir_autorizacion deferred;

set local role authenticated;

-- ---------- Dueño de A ----------
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000001"}', true);
select is((select count(*)::int from public.clientes), 1, 'El dueño de A ve solo los clientes de A');
select is((select count(*)::int from public.autorizaciones_datos), 1, 'El dueño de A ve solo las autorizaciones de A');
select throws_ok(
  $$select public.crear_cliente('e0000000-0000-0000-0000-00000000000b', 'Intruso', null, null, null, null, null,
      'presencial')$$,
  '42501', null, 'A no crea clientes en B');
update public.clientes set nota = 'hackeado' where id = 'c1000000-0000-0000-0000-0000000000b1';
select throws_ok(
  $$select public.crear_cliente('e0000000-0000-0000-0000-00000000000a', 'Con barbero ajeno', null, null, null,
      '9f000000-0000-0000-0000-0000000000b1', null, 'presencial')$$,
  '23503', null, 'El barbero preferido debe ser del mismo negocio');
select throws_ok(
  $$select public.anonimizar_cliente('c1000000-0000-0000-0000-0000000000b1')$$,
  'P0002', null, 'A no anonimiza clientes de B');

-- ---------- Crear y reglas ----------
select lives_ok(
  $$select public.crear_cliente('e0000000-0000-0000-0000-00000000000a', 'Pedro A', '3005556666', 'pedro@correo.co',
      '1990-05-10', '9f000000-0000-0000-0000-0000000000a1', 'Degradado', 'whatsapp')$$,
  'El dueño crea un cliente con su autorización');
select is((select medio from public.autorizaciones_datos a join public.clientes c on c.id = a.cliente_id
           where c.nombre = 'Pedro A'), 'whatsapp', 'La autorización queda con su medio');
select ok((select a.texto like 'Autorizo a Empresa A %' and a.version = '2026-11-v1'
                  and a.created_by = 'a0000000-0000-0000-0000-000000000001'
           from public.autorizaciones_datos a join public.clientes c on c.id = a.cliente_id
           where c.nombre = 'Pedro A'),
  'El texto, la versión y el autor los pone la base (texto vigente con el nombre del negocio)');
select throws_ok(
  $$select public.crear_cliente('e0000000-0000-0000-0000-00000000000a', 'Web', null, null, null, null, null, 'reserva_web')$$,
  '23514', null, 'Desde el panel no se registra una autorización como reserva en línea');
select throws_ok(
  $$select public.crear_cliente('e0000000-0000-0000-0000-00000000000a', 'Otro Juan', '3001112222', null, null, null,
      null, 'presencial')$$,
  '23505', null, 'Dos clientes activos no tienen el mismo celular');
select throws_ok(
  $$select public.crear_cliente('e0000000-0000-0000-0000-00000000000a', 'Medio raro', null, null, null, null,
      null, 'telepatia')$$,
  '23514', null, 'El medio de la autorización es uno de la lista');
select throws_ok(
  $$update public.autorizaciones_datos set otorgada = false$$,
  '42501', null, 'Las autorizaciones no se cambian (solo se agregan)');
select throws_ok(
  $$delete from public.clientes where id = 'c1000000-0000-0000-0000-0000000000a1'$$,
  '42501', null, 'Nadie borra clientes (se anonimizan)');

-- ---------- Cajero y administrador ----------
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000003"}', true);
select is((select count(*)::int from public.clientes), 2, 'El cajero ve los clientes (atiende en recepción)');
select lives_ok(
  $$update public.clientes set nota = 'Corte clásico' where id = 'c1000000-0000-0000-0000-0000000000a1'$$,
  'El cajero corrige datos de un cliente');
select throws_ok(
  $$select public.anonimizar_cliente('c1000000-0000-0000-0000-0000000000a1')$$,
  '42501', null, 'El cajero no anonimiza');
select throws_ok(
  $$update public.clientes set anonimizado_at = now(), activo = false where id = 'c1000000-0000-0000-0000-0000000000a1'$$,
  '42501', null, 'El cajero no anonimiza ni esconde clientes con un update directo');
select throws_ok(
  $$update public.clientes set created_by = null where id = 'c1000000-0000-0000-0000-0000000000a1'$$,
  '42501', null, 'Nadie cambia quién creó al cliente');
select throws_ok(
  $$insert into public.autorizaciones_datos (empresa_id, cliente_id, otorgada, medio, version, texto, created_at)
    values ('e0000000-0000-0000-0000-00000000000a', 'c1000000-0000-0000-0000-0000000000a1', true, 'presencial',
            'falsa', 'Una autorización inventada con fecha vieja.', '2020-01-01')$$,
  '42501', null, 'Nadie inserta autorizaciones a mano (no se puede falsificar fecha, autor ni texto)');
select throws_ok(
  $$insert into public.clientes (empresa_id, nombre) values ('e0000000-0000-0000-0000-00000000000a', 'Directo')$$,
  '42501', null, 'Un cliente solo se crea con crear_cliente (con su autorización)');
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000002"}', true);
select throws_ok(
  $$select public.anonimizar_cliente('c1000000-0000-0000-0000-0000000000a1')$$,
  '42501', null, 'El administrador no anonimiza');

-- ---------- Profesional ----------
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000004"}', true);
select is((select count(*)::int from public.clientes), 0, 'El profesional no ve datos de clientes');
select is((select count(*)::int from public.autorizaciones_datos), 0, 'El profesional no ve autorizaciones');
select throws_ok(
  $$select public.crear_cliente('e0000000-0000-0000-0000-00000000000a', 'Del profesional', null, null, null, null,
      null, 'presencial')$$,
  '42501', null, 'El profesional no crea clientes');

-- ---------- Anonimizar (dueño) ----------
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000001"}', true);
select lives_ok($$select public.anonimizar_cliente('c1000000-0000-0000-0000-0000000000a1')$$, 'El dueño anonimiza');
select is((select row(nombre, celular, nota, activo)::text from public.clientes
           where id = 'c1000000-0000-0000-0000-0000000000a1'),
  row('Cliente anonimizado', null::text, null::text, false)::text, 'Quedan sin datos personales e inactivo');
select throws_ok(
  $$update public.clientes set nombre = 'Juan otra vez' where id = 'c1000000-0000-0000-0000-0000000000a1'$$,
  '42501', null, 'Un cliente anonimizado no vuelve a tener datos');
select is((select otorgada from public.autorizaciones_datos
           where cliente_id = 'c1000000-0000-0000-0000-0000000000a1' order by created_at desc, otorgada limit 1),
  false, 'Queda registrada la revocación de la autorización');

-- ---------- Auditoría sin datos personales ----------
reset role;
select is((select count(*)::int from public.auditoria
           where tabla = 'clientes' and (coalesce(antes::text, '') || coalesce(despues::text, '')) ~ '3001112222|Juan A|Corte clásico'),
  0, 'La auditoría de clientes no guarda nombre, celular ni nota');
select ok((select count(*) from public.auditoria where tabla = 'clientes'
           and registro_id = 'c1000000-0000-0000-0000-0000000000a1' and despues ->> 'nota' = '[cambió]') >= 1,
  'La auditoría sí registra que la nota cambió y quién la cambió');
select is((select nota from public.clientes where id = 'c1000000-0000-0000-0000-0000000000b1'), null,
  'El cliente de B sigue intacto');

-- ---------- Empresa suspendida ----------
update public.empresas set estado = 'suspendida' where id = 'e0000000-0000-0000-0000-00000000000a';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000001"}', true);
select ok((select count(*) from public.clientes) > 0, 'Suspendida: el dueño sigue viendo sus clientes');
select throws_ok(
  $$select public.crear_cliente('e0000000-0000-0000-0000-00000000000a', 'Suspendido', null, null, null, null, null, 'presencial')$$,
  '42501', null, 'Suspendida: no se crean clientes');
select throws_ok(
  $$select public.anonimizar_cliente((select id from public.clientes where nombre = 'Pedro A'))$$,
  '42501', null, 'Suspendida: no se anonimiza');
reset role;

-- ---------- anon ----------
set local role anon;
select throws_ok($$select count(*) from public.clientes$$, '42501', null, 'Sin sesión no se leen clientes');
select throws_ok(
  $$select public.crear_cliente('e0000000-0000-0000-0000-00000000000a', 'Anon', null, null, null, null, null, 'presencial')$$,
  '42501', null, 'Sin sesión no se llama crear_cliente');

select * from finish();
rollback;
