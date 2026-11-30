-- Invitaciones pendientes: una persona con cuenta no queda metida en un negocio
-- ajeno sin aceptar, y su perfil no se expone a quien la invitó.
begin;
create extension if not exists pgtap with schema extensions;
select plan(21);

insert into auth.users (id, email, raw_user_meta_data) values
  ('a0000000-0000-0000-0000-000000000001', 'dueno-a@prueba.local', '{"nombre_completo":"Dueño A"}'),
  ('a0000000-0000-0000-0000-000000000002', 'admin-a@prueba.local', '{"nombre_completo":"Admin A"}'),
  ('a0000000-0000-0000-0000-000000000003', 'cajero-a@prueba.local', '{"nombre_completo":"Cajero A"}'),
  ('a0000000-0000-0000-0000-000000000004', 'pro-a@prueba.local', '{"nombre_completo":"Pro A"}'),
  ('b0000000-0000-0000-0000-000000000001', 'victima@prueba.local', '{"nombre_completo":"Víctima Real"}');
update public.perfiles set celular = '3009998877' where id = 'b0000000-0000-0000-0000-000000000001';

insert into public.empresas (id, nombre, slug) values
  ('e0000000-0000-0000-0000-00000000000a', 'Empresa A', 'empresa-a'),
  ('e0000000-0000-0000-0000-00000000000b', 'Empresa B', 'empresa-b');
insert into public.sedes (id, empresa_id, nombre) values
  ('5ede0000-0000-0000-0000-00000000000a', 'e0000000-0000-0000-0000-00000000000a', 'Sede A');
insert into public.miembros (id, empresa_id, usuario_id, rol) values
  ('0e000000-0000-0000-0000-0000000000a1', 'e0000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000001', 'dueno'),
  ('0e000000-0000-0000-0000-0000000000a2', 'e0000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000002', 'administrador'),
  ('0e000000-0000-0000-0000-0000000000a3', 'e0000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000003', 'cajero'),
  ('0e000000-0000-0000-0000-0000000000a4', 'e0000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000004', 'profesional'),
  ('0e000000-0000-0000-0000-0000000000b1', 'e0000000-0000-0000-0000-00000000000b', 'b0000000-0000-0000-0000-000000000001', 'dueno');
insert into public.profesionales (id, empresa_id, sede_id, nombre, miembro_id) values
  ('9f000000-0000-0000-0000-0000000000a4', 'e0000000-0000-0000-0000-00000000000a', '5ede0000-0000-0000-0000-00000000000a', 'Pro A', '0e000000-0000-0000-0000-0000000000a4');

set local role authenticated;

-- ---------- El administrador de A "invita" a la dueña de B ----------
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000002"}', true);
select lives_ok(
  $$insert into public.miembros (id, empresa_id, usuario_id, rol, nombre_invitacion, aceptado_at)
    values ('0e000000-0000-0000-0000-0000000000f1', 'e0000000-0000-0000-0000-00000000000a',
            'b0000000-0000-0000-0000-000000000001', 'cajero', 'Nombre que escribí', now())$$,
  'El administrador puede invitar a una persona con cuenta');
select is((select aceptado_at from public.miembros where id = '0e000000-0000-0000-0000-0000000000f1'), null,
  'La invitación nace pendiente aunque intente marcarla aceptada');
select is((select count(*)::int from public.perfiles where id = 'b0000000-0000-0000-0000-000000000001'), 0,
  'Quien invita NO ve el nombre ni el celular de la persona invitada');
select throws_ok(
  $$update public.miembros set aceptado_at = now() where id = '0e000000-0000-0000-0000-0000000000f1'$$,
  '42501', null, 'El administrador no acepta la invitación por la otra persona');

-- ---------- La persona invitada ----------
select set_config('request.jwt.claims', '{"sub":"b0000000-0000-0000-0000-000000000001"}', true);
select is((select count(*)::int from public.empresas where id = 'e0000000-0000-0000-0000-00000000000a'), 0,
  'Pendiente: no entra al negocio que la invitó');
select is((select empresa from public.mis_invitaciones()), 'Empresa A', 'Ve la invitación pendiente con el nombre del negocio');
select throws_ok(
  $$select public.responder_invitacion('0e000000-0000-0000-0000-0000000000a3', true)$$,
  'P0002', null, 'No responde invitaciones de otras personas');
select lives_ok(
  $$select public.responder_invitacion('0e000000-0000-0000-0000-0000000000f1', false)$$,
  'Rechaza la invitación');
select is((select count(*)::int from public.mis_invitaciones()), 0, 'Rechazada: ya no aparece');

-- El administrador no puede revivir la invitación rechazada.
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000002"}', true);
select throws_ok(
  $$update public.miembros set activo = true where id = '0e000000-0000-0000-0000-0000000000f1'$$,
  '42501', null, 'Una invitación rechazada no se vuelve a activar');
-- Para el resto de la prueba, como postgres se le crea una invitación nueva que sí acepta.
reset role;
update public.miembros set activo = true where id = '0e000000-0000-0000-0000-0000000000f1';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"b0000000-0000-0000-0000-000000000001"}', true);
select lives_ok($$select public.responder_invitacion('0e000000-0000-0000-0000-0000000000f1', true)$$, 'Acepta la invitación');
select is((select count(*)::int from public.empresas where id = 'e0000000-0000-0000-0000-00000000000a'), 1,
  'Aceptada: ya entra al negocio');

-- ---------- Perfiles por rol ----------
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000002"}', true);
select is((select count(*)::int from public.perfiles), 5, 'El administrador ve los perfiles de quienes aceptaron estar en A');
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000003"}', true);
select is((select count(*)::int from public.perfiles), 1, 'El cajero solo ve su propio perfil');
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000004"}', true);
select is((select count(*)::int from public.perfiles), 1, 'El profesional solo ve su propio perfil');

-- ---------- Cambio de rol desenlaza la ficha de profesional ----------
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000001"}', true);
update public.miembros set rol = 'cajero' where id = '0e000000-0000-0000-0000-0000000000a4';
select is((select miembro_id from public.profesionales where id = '9f000000-0000-0000-0000-0000000000a4'), null,
  'Al dejar de ser profesional, su ficha queda sin cuenta');
select lives_ok(
  $$update public.profesionales set nombre = 'Pro A editado' where id = '9f000000-0000-0000-0000-0000000000a4'$$,
  'La ficha se sigue pudiendo editar');

-- ---------- Membresía nueva creada por el dueño también nace pendiente ----------
reset role;
insert into auth.users (id, email) values ('c0000000-0000-0000-0000-000000000001', 'nuevo@prueba.local');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000001"}', true);
insert into public.miembros (empresa_id, usuario_id, rol)
  values ('e0000000-0000-0000-0000-00000000000a', 'c0000000-0000-0000-0000-000000000001', 'profesional');
select set_config('request.jwt.claims', '{"sub":"c0000000-0000-0000-0000-000000000001"}', true);
select is((select count(*)::int from public.empresas), 0, 'Invitado nuevo sin aceptar: no ve el negocio');

-- Un dueño pendiente no cuenta como "el otro dueño".
reset role;
insert into auth.users (id, email) values ('d0000000-0000-0000-0000-000000000001', 'dueno2@prueba.local');
insert into public.miembros (empresa_id, usuario_id, rol, aceptado_at)
  values ('e0000000-0000-0000-0000-00000000000a', 'd0000000-0000-0000-0000-000000000001', 'dueno', null);
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000001"}', true);
select throws_ok(
  $$update public.miembros set rol = 'administrador' where id = '0e000000-0000-0000-0000-0000000000a1'$$,
  '23514', null, 'El único dueño aceptado no deja el rol aunque haya un dueño pendiente');
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000003"}', true);
select is((select count(*)::int from public.perfiles where id <> 'a0000000-0000-0000-0000-000000000003'), 0,
  'El cajero recibe 0 perfiles ajenos');

reset role;
select is((select aceptado_at is not null from public.miembros where id = '0e000000-0000-0000-0000-0000000000a1'), true,
  'Las membresías creadas por migración o super-admin quedan aceptadas');

select * from finish();
rollback;
