---
name: migracion-supabase
description: Crear o cambiar tablas, columnas, políticas RLS o funciones SQL en Supabase. Úsalo siempre que toques supabase/migrations.
---

# Migración de Supabase

Toda tabla nace segura: RLS, permisos explícitos, auditoría y prueba de aislamiento en el mismo PR.

## Pasos

1. Crea el archivo: `npx supabase migration new <verbo_sustantivo>` (ej. `crear_servicios`).
   Nunca edites una migración que ya está en `main`; crea una nueva.
2. Escribe la tabla con la plantilla de abajo. Nombres en español, `snake_case`, plural.
3. Agrega la prueba con el skill `prueba-aislamiento`.
4. Corre `npm run db:reset && npm run db:test`. Las pruebas de `000_estructura.test.sql`
   fallan si olvidaste RLS, un índice por `empresa_id`, `search_path` o diste permisos de más.
5. Regenera tipos: `npm run db:tipos`.
6. Si cambiaste permisos por rol, actualiza `src/lib/auth/permisos.ts` y `tests/unit/permisos.test.ts`.

## Plantilla de tabla por empresa

```sql
create table public.<tabla> (
  id          uuid primary key default gen_random_uuid(),
  empresa_id  uuid not null references public.empresas (id),
  sede_id     uuid,                                   -- si aplica
  -- columnas propias, con CHECK de longitud y formato
  -- dinero: bigint (pesos COP, sin decimales), nunca numeric/float
  activo      boolean not null default true,          -- borrado lógico
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  created_by  uuid default auth.uid(),
  foreign key (sede_id, empresa_id) references public.sedes (id, empresa_id)  -- sede de la misma empresa
);
create index <tabla>_empresa_idx on public.<tabla> (empresa_id /*, columna de búsqueda */);

create trigger fijar_updated_at before update on public.<tabla>
  for each row execute function privado.fijar_updated_at();
create trigger proteger_empresa_id before update on public.<tabla>
  for each row execute function privado.proteger_empresa_id();
create trigger auditar after insert or update or delete on public.<tabla>
  for each row execute function privado.registrar_auditoria();

revoke all on public.<tabla> from anon, authenticated;
grant select, insert, update on public.<tabla> to authenticated;   -- nunca DELETE

alter table public.<tabla> enable row level security;

create policy <tabla>_select on public.<tabla> for select to authenticated
  using (empresa_id in (select privado.auth_empresas()));
create policy <tabla>_insert on public.<tabla> for insert to authenticated
  with check (privado.tiene_rol(empresa_id, '{dueno,administrador}') and privado.empresa_operativa(empresa_id));
create policy <tabla>_update on public.<tabla> for update to authenticated
  using (privado.tiene_rol(empresa_id, '{dueno,administrador}') and privado.empresa_operativa(empresa_id))
  with check (privado.tiene_rol(empresa_id, '{dueno,administrador}') and privado.empresa_operativa(empresa_id));
```

## Reglas

- Una política por operación. Nunca `for all`. Nunca `using (true)` en tablas por empresa.
- Escrituras siempre exigen `privado.empresa_operativa(empresa_id)` (empresa suspendida = solo lectura).
- Datos que un profesional solo debe ver si son suyos: añade `or (privado.tiene_rol(empresa_id,'{profesional}') and profesional_id = <id del profesional del usuario>)`.
- El super-admin **no** lee datos de negocio (clientes, ventas) por RLS; eso irá por "modo soporte" auditado.
- Funciones nuevas: en esquema `privado`, `security definer` solo si hace falta, siempre `set search_path = ''` y nombres calificados (`public.tabla`).
- Movimientos de caja/inventario: tabla de solo inserción (sin grant UPDATE) y anulación con movimiento contrario.
- Jamás `disable row level security`, `grant ... to anon` sin una razón escrita en el PR, ni SQL dinámico con texto del usuario.
