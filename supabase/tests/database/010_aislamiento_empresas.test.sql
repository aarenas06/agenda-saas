-- Aislamiento entre empresas: un usuario de la empresa A nunca ve ni toca datos de B.
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

-- ---------- Datos de prueba (como postgres, sin RLS) ----------
insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-000000000001', 'dueno-a@prueba.local'),
  ('b0000000-0000-0000-0000-000000000001', 'dueno-b@prueba.local'),
  ('c0000000-0000-0000-0000-000000000001', 'sin-empresa@prueba.local');

insert into public.empresas (id, nombre, slug) values
  ('e0000000-0000-0000-0000-00000000000a', 'Empresa A', 'empresa-a'),
  ('e0000000-0000-0000-0000-00000000000b', 'Empresa B', 'empresa-b');

insert into public.sedes (id, empresa_id, nombre) values
  ('5ede0000-0000-0000-0000-00000000000a', 'e0000000-0000-0000-0000-00000000000a', 'Sede A'),
  ('5ede0000-0000-0000-0000-00000000000b', 'e0000000-0000-0000-0000-00000000000b', 'Sede B');

insert into public.miembros (empresa_id, usuario_id, rol) values
  ('e0000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000001', 'dueno'),
  ('e0000000-0000-0000-0000-00000000000b', 'b0000000-0000-0000-0000-000000000001', 'dueno');

-- ---------- Como dueño de A ----------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

select results_eq(
  'select id from public.empresas',
  $$values ('e0000000-0000-0000-0000-00000000000a'::uuid)$$,
  'A solo ve su empresa'
);
select results_eq(
  'select id from public.sedes',
  $$values ('5ede0000-0000-0000-0000-00000000000a'::uuid)$$,
  'A solo ve sus sedes'
);
select is(
  (select count(*)::int from public.miembros where empresa_id = 'e0000000-0000-0000-0000-00000000000b'),
  0, 'A no ve miembros de B'
);
select is(
  (select count(*)::int from public.perfiles where id = 'b0000000-0000-0000-0000-000000000001'),
  0, 'A no ve el perfil del dueño de B'
);
select is(
  (select count(*)::int from public.auditoria where empresa_id = 'e0000000-0000-0000-0000-00000000000b'),
  0, 'A no ve la auditoría de B'
);

select throws_ok(
  $$insert into public.sedes (empresa_id, nombre) values ('e0000000-0000-0000-0000-00000000000b', 'Intrusa')$$,
  '42501', null, 'A no puede crear sedes en B'
);
select throws_ok(
  $$insert into public.miembros (empresa_id, usuario_id, rol)
    values ('e0000000-0000-0000-0000-00000000000b', 'a0000000-0000-0000-0000-000000000001', 'dueno')$$,
  '42501', null, 'A no puede hacerse miembro de B'
);
-- Un UPDATE sobre filas invisibles no falla: simplemente no toca nada.
update public.empresas set nombre = 'Hackeada' where id = 'e0000000-0000-0000-0000-00000000000b';
update public.sedes set nombre = 'Hackeada' where empresa_id = 'e0000000-0000-0000-0000-00000000000b';
select throws_ok(
  $$update public.sedes set empresa_id = 'e0000000-0000-0000-0000-00000000000b'
     where id = '5ede0000-0000-0000-0000-00000000000a'$$,
  '42501', null, 'A no puede mover su sede a la empresa B'
);
select throws_ok(
  $$insert into public.sedes (empresa_id, nombre) values ('e0000000-0000-0000-0000-00000000000a', 'Sede A2'),
                                                          ('e0000000-0000-0000-0000-00000000000b', 'Sede B2')$$,
  '42501', null, 'Una inserción mixta A+B falla completa'
);
select throws_ok(
  $$insert into public.empresas (nombre, slug) values ('Nueva', 'nueva-empresa')$$,
  '42501', null, 'Un dueño no puede crear empresas (solo super-admin)'
);
select throws_ok(
  $$delete from public.sedes where id = '5ede0000-0000-0000-0000-00000000000a'$$,
  '42501', null, 'Nadie borra sedes desde la API'
);

-- ---------- Como usuario sin empresa ----------
select set_config('request.jwt.claims', '{"sub":"c0000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is((select count(*)::int from public.empresas), 0, 'Usuario sin membresía no ve empresas');
select is((select count(*)::int from public.sedes), 0, 'Usuario sin membresía no ve sedes');

-- ---------- Como anónimo ----------
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select throws_ok('select * from public.empresas', '42501', null, 'anon no puede leer empresas');

-- ---------- Verificación final como postgres ----------
reset role;
select is(
  (select nombre from public.empresas where id = 'e0000000-0000-0000-0000-00000000000b'),
  'Empresa B', 'B quedó intacta'
);
select is(
  (select count(*)::int from public.sedes where empresa_id = 'e0000000-0000-0000-0000-00000000000b' and nombre = 'Sede B'),
  1, 'La sede de B quedó intacta'
);

select * from finish();
rollback;
