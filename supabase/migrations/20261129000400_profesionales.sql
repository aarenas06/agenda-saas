-- =============================================================================
-- Fase 1 · Equipo: profesionales
--
-- Un profesional es quien atiende (el barbero) y es una columna de la agenda.
-- Puede existir SIN cuenta: el dueño lo agrega con nombre y celular. Si después
-- se le da acceso, se enlaza con su membresía (miembro_id, rol profesional).
--
-- Quién ve:   dueño, administrador y cajero ven todo el equipo; el profesional
--             solo su propia fila ("no ve otros barberos", plan de seguridad).
-- Quién edita: dueño y administrador, con la empresa activa.
-- Límite:     el plan de la empresa fija cuántos profesionales activos caben.
-- =============================================================================

-- Para enlazar profesionales con una membresía de la MISMA empresa (llave compuesta).
alter table public.miembros add constraint miembros_id_empresa_key unique (id, empresa_id);

-- Invitaciones pendientes (ver 20261129000410): null = invitado que aún no acepta.
-- Las membresías que ya existen quedan aceptadas.
alter table public.miembros
  add column aceptado_at timestamptz default now(),
  add column nombre_invitacion text check (char_length(nombre_invitacion) <= 120);

create table public.profesionales (
  id          uuid primary key default gen_random_uuid(),
  empresa_id  uuid not null references public.empresas (id),
  sede_id     uuid not null,
  nombre      text not null check (char_length(nombre) between 2 and 80),
  celular     text check (celular ~ '^\+?[0-9]{7,15}$'),
  -- Cuenta del profesional (opcional). Una membresía se enlaza a un solo profesional.
  miembro_id  uuid unique,
  activo      boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  created_by  uuid default auth.uid(),
  foreign key (sede_id, empresa_id) references public.sedes (id, empresa_id),
  foreign key (miembro_id, empresa_id) references public.miembros (id, empresa_id)
);
create index profesionales_empresa_idx on public.profesionales (empresa_id, activo);
-- Dos profesionales activos de la misma empresa no se llaman igual (la agenda los mostraría iguales).
create unique index profesionales_nombre_activo_idx
  on public.profesionales (empresa_id, lower(nombre)) where activo;
comment on table public.profesionales is
  'Quienes atienden (columnas de la agenda). Cuenta opcional vía miembro_id. Se desactivan, no se borran.';

-- El profesional enlazado debe tener rol profesional.
-- SECURITY INVOKER: corre con los permisos de quien escribe (así current_user es 'authenticated'
-- y solo cuenta lo que dueño o administrador ya pueden ver).
create or replace function privado.validar_profesional()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_limite int;
  v_activos int;
begin
  -- Permisos primero (igual que la política RLS), para no revelar el límite del plan a quien no puede escribir.
  if current_user in ('authenticated', 'anon') and not (
    privado.tiene_rol(new.empresa_id, '{dueno,administrador}') and privado.empresa_operativa(new.empresa_id)
  ) then
    raise exception 'No tienes permiso para cambiar el equipo de este negocio' using errcode = '42501';
  end if;

  -- Se valida solo cuando cambia el enlace (un enlace viejo no bloquea editar la fila).
  if new.miembro_id is not null
     and (tg_op = 'INSERT' or new.miembro_id is distinct from old.miembro_id)
     and not exists (select 1 from public.miembros m where m.id = new.miembro_id and m.rol = 'profesional') then
    raise exception 'Solo se enlaza una cuenta con rol profesional' using errcode = '23514';
  end if;

  -- Límite del plan: cuenta al activar o crear.
  if new.activo and (tg_op = 'INSERT' or not old.activo) then
    select (p.limites ->> 'profesionales')::int into v_limite
    from public.empresas e join public.planes p on p.id = e.plan_id
    where e.id = new.empresa_id;

    if v_limite is not null then
      -- Serializa altas simultáneas de la misma empresa para que no se pasen del límite.
      perform pg_advisory_xact_lock(hashtext('profesionales:' || new.empresa_id::text));
      select count(*) into v_activos
      from public.profesionales pr
      where pr.empresa_id = new.empresa_id and pr.activo and pr.id <> new.id;
      if v_activos >= v_limite then
        raise exception 'El plan permite % profesionales activos', v_limite using errcode = 'P0001',
          hint = 'limite_plan';
      end if;
    end if;
  end if;
  return new;
end;
$$;
revoke all on function privado.validar_profesional() from public;
grant execute on function privado.validar_profesional() to authenticated;

create trigger validar before insert or update on public.profesionales
  for each row execute function privado.validar_profesional();
create trigger fijar_updated_at before update on public.profesionales
  for each row execute function privado.fijar_updated_at();
create trigger proteger_empresa_id before update on public.profesionales
  for each row execute function privado.proteger_empresa_id();
create trigger auditar after insert or update or delete on public.profesionales
  for each row execute function privado.registrar_auditoria();

-- ¿El usuario actual es la cuenta enlazada a este profesional?
create or replace function privado.es_mi_profesional(p_miembro uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_miembro is not null and exists (
    select 1 from public.miembros m
    where m.id = p_miembro and m.usuario_id = (select auth.uid()) and m.activo and m.aceptado_at is not null
  );
$$;
revoke all on function privado.es_mi_profesional(uuid) from public;
grant execute on function privado.es_mi_profesional(uuid) to authenticated;

revoke all on public.profesionales from anon, authenticated;
grant select, insert, update on public.profesionales to authenticated;

alter table public.profesionales enable row level security;

create policy profesionales_select on public.profesionales
  for select to authenticated
  using (
    privado.tiene_rol(empresa_id, '{dueno,administrador,cajero}')
    or (privado.tiene_rol(empresa_id, '{profesional}') and privado.es_mi_profesional(miembro_id))
  );
create policy profesionales_insert on public.profesionales
  for insert to authenticated
  with check (privado.tiene_rol(empresa_id, '{dueno,administrador}') and privado.empresa_operativa(empresa_id));
create policy profesionales_update on public.profesionales
  for update to authenticated
  using (privado.tiene_rol(empresa_id, '{dueno,administrador}') and privado.empresa_operativa(empresa_id))
  with check (privado.tiene_rol(empresa_id, '{dueno,administrador}') and privado.empresa_operativa(empresa_id));
