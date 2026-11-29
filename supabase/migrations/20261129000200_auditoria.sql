-- =============================================================================
-- Fase 0 · Auditoría
--
-- Tabla de solo inserción. Los triggers registran quién cambió qué, cuándo,
-- desde qué IP, con el valor anterior y el nuevo. Nadie, ni el dueño ni el
-- service_role, puede editar o borrar registros de auditoría.
-- =============================================================================

create table public.auditoria (
  id           bigint generated always as identity primary key,
  -- Sin llave foránea a propósito: el historial sobrevive aunque cambie la empresa.
  empresa_id   uuid,
  usuario_id   uuid,
  rol_db       text not null,
  tabla        text not null,
  registro_id  text,
  accion       text not null check (accion in ('INSERT', 'UPDATE', 'DELETE')),
  antes        jsonb,
  despues      jsonb,
  ip           text,
  created_at   timestamptz not null default now()
);
create index auditoria_empresa_fecha_idx on public.auditoria (empresa_id, created_at desc);
create index auditoria_tabla_registro_idx on public.auditoria (tabla, registro_id);
comment on table public.auditoria is 'Registro inmutable de cambios. Solo inserción, por triggers.';

-- Trigger genérico. Se conecta con:
--   create trigger auditar after insert or update or delete on public.<tabla>
--     for each row execute function privado.registrar_auditoria();
create or replace function privado.registrar_auditoria()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_fila      jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  v_empresa   uuid;
  v_headers   jsonb;
  v_ip        text;
begin
  -- En la tabla empresas el id es la empresa; en las demás, la columna empresa_id.
  if tg_table_name = 'empresas' then
    v_empresa := (v_fila ->> 'id')::uuid;
  else
    v_empresa := nullif(v_fila ->> 'empresa_id', '')::uuid;
  end if;

  -- PostgREST expone los encabezados de la petición; fuera de la API no existen.
  begin
    v_headers := nullif(current_setting('request.headers', true), '')::jsonb;
  exception when others then
    v_headers := null;
  end;
  v_ip := split_part(coalesce(v_headers ->> 'x-forwarded-for', v_headers ->> 'x-real-ip', ''), ',', 1);

  insert into public.auditoria (empresa_id, usuario_id, rol_db, tabla, registro_id, accion, antes, despues, ip)
  values (
    v_empresa,
    auth.uid(),
    session_user || '/' || current_setting('role', true),
    tg_table_name,
    coalesce(v_fila ->> 'id', v_fila ->> 'usuario_id'),
    tg_op,
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end,
    nullif(trim(v_ip), '')
  );

  return null;
end;
$$;
revoke all on function privado.registrar_auditoria() from public, authenticated;

-- Bloquea cualquier UPDATE o DELETE sobre auditoria, venga de quien venga.
create or replace function privado.auditoria_inmutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'La auditoría no se puede modificar ni borrar' using errcode = '42501';
end;
$$;

create trigger auditoria_inmutable
  before update or delete on public.auditoria
  for each row execute function privado.auditoria_inmutable();

create trigger auditoria_sin_truncate
  before truncate on public.auditoria
  for each statement execute function privado.auditoria_inmutable();

-- Permisos: solo lectura para usuarios; la inserción la hace el trigger (SECURITY DEFINER).
revoke all on public.auditoria from anon, authenticated, service_role;
grant select on public.auditoria to authenticated;
grant select, insert on public.auditoria to service_role;

alter table public.auditoria enable row level security;

-- Dueño y administrador ven la auditoría de su empresa; el super-admin, toda.
create policy auditoria_select on public.auditoria
  for select to authenticated
  using ((select privado.es_super_admin())
         or (empresa_id is not null and privado.tiene_rol(empresa_id, '{dueno,administrador}')));

-- Conectar auditoría a las tablas base.
create trigger auditar after insert or update or delete on public.planes
  for each row execute function privado.registrar_auditoria();
create trigger auditar after insert or update or delete on public.empresas
  for each row execute function privado.registrar_auditoria();
create trigger auditar after insert or update or delete on public.sedes
  for each row execute function privado.registrar_auditoria();
create trigger auditar after insert or update or delete on public.miembros
  for each row execute function privado.registrar_auditoria();
create trigger auditar after insert or update or delete on public.super_admins
  for each row execute function privado.registrar_auditoria();
