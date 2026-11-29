---
name: prueba-aislamiento
description: Escribir pruebas pgTAP que verifican que una empresa no ve ni modifica datos de otra y que cada rol solo hace lo permitido. Úsalo al crear o cambiar una tabla o política RLS.
---

# Prueba de aislamiento (pgTAP)

Archivo nuevo en `supabase/tests/database/NNN_<tabla>.test.sql` (NNN = siguiente número de 10 en 10).
Ejemplos completos: `010_aislamiento_empresas.test.sql` y `020_roles.test.sql`.

## Qué debe probar (mínimo)

Con dos empresas A y B y un usuario por rol:

1. A **no ve** filas de B (`select count(*) ... = 0`).
2. A **no inserta** en B (`throws_ok(..., '42501')`).
3. A **no actualiza** filas de B (el UPDATE no falla pero no cambia nada: verifícalo después como postgres).
4. A **no mueve** una fila suya a B (cambiar `empresa_id` falla).
5. Cada rol sin permiso falla al escribir (`42501`), y cada rol con permiso puede (`lives_ok`).
6. Empresa suspendida: lee pero no escribe.
7. `anon` no lee la tabla.
8. Si la tabla es sensible: la auditoría registra el cambio.

## Esqueleto

```sql
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

-- Datos (como postgres, sin RLS). UUIDs fijos y legibles.
insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-000000000001', 'dueno-a@prueba.local'),
  ('b0000000-0000-0000-0000-000000000001', 'dueno-b@prueba.local');
insert into public.empresas (id, nombre, slug) values
  ('e0000000-0000-0000-0000-00000000000a', 'Empresa A', 'empresa-a'),
  ('e0000000-0000-0000-0000-00000000000b', 'Empresa B', 'empresa-b');
insert into public.miembros (empresa_id, usuario_id, rol) values
  ('e0000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000001', 'dueno'),
  ('e0000000-0000-0000-0000-00000000000b', 'b0000000-0000-0000-0000-000000000001', 'dueno');
-- + filas de la tabla nueva en A y en B

-- Actuar como un usuario
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000001"}', true);

select is((select count(*)::int from public.<tabla> where empresa_id = 'e0000000-0000-0000-0000-00000000000b'),
  0, 'A no ve <tabla> de B');
select throws_ok($$insert into public.<tabla> (empresa_id, ...) values ('e0000000-0000-0000-0000-00000000000b', ...)$$,
  '42501', null, 'A no inserta <tabla> en B');

-- Volver a postgres para verificar que nada cambió
reset role;
select is(..., 'B quedó intacta');

select * from finish();
rollback;
```

## Reglas

- Siempre `begin; ... rollback;`: las pruebas no dejan datos.
- No dependas de `seed.sql`: crea tus propios datos y filtra por tus ids (las pruebas corren con y sin seed).
- Mensajes de cada prueba en español, diciendo la regla de negocio.
- Ejecuta `npm run db:test`. Una prueba roja bloquea el merge.
