-- =============================================================================
-- Fase 1 · Invitaciones pendientes y privacidad del equipo
--
-- Hallazgo de la revisión de seguridad: al invitar un correo que ya tenía cuenta,
-- la persona quedaba metida en el negocio sin aceptarlo y su nombre/celular
-- quedaban a la vista de quien invitó (y se revelaba que el correo existía).
--
--   * Una membresía creada por un dueño o administrador nace PENDIENTE
--     (aceptado_at null): no da acceso ni expone el perfil hasta que la persona
--     la acepta al entrar (public.responder_invitacion).
--   * Los perfiles (nombre, celular) de otras personas solo los ven dueño y
--     administrador, y solo de membresías aceptadas.
--   * Al dejar de ser profesional, su ficha de profesional se desenlaza aquí, en
--     la base, para que no dependa de la aplicación.
-- =============================================================================

comment on column public.miembros.aceptado_at is
  'Cuándo la persona aceptó la invitación. null = pendiente: no da acceso ni expone su perfil.';
comment on column public.miembros.nombre_invitacion is
  'Nombre que escribió quien invitó. Se muestra mientras la invitación está pendiente.';

-- ---------- Funciones de autorización: solo membresías aceptadas ----------

create or replace function privado.auth_empresas()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.empresa_id
  from public.miembros m
  join public.empresas e on e.id = m.empresa_id
  where m.usuario_id = (select auth.uid())
    and m.activo
    and m.aceptado_at is not null
    and e.estado <> 'baja';
$$;

create or replace function privado.tiene_rol(p_empresa uuid, p_roles public.rol_miembro[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.miembros m
    join public.empresas e on e.id = m.empresa_id
    where m.empresa_id = p_empresa
      and m.usuario_id = (select auth.uid())
      and m.activo
      and m.aceptado_at is not null
      and m.rol = any (p_roles)
      and e.estado <> 'baja'
  );
$$;

-- Perfiles ajenos: solo dueño o administrador de una empresa en común, y solo
-- de personas que aceptaron estar en ella (activas o que ya salieron).
create or replace function privado.comparte_empresa(p_usuario uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.miembros otro
    join public.miembros yo on yo.empresa_id = otro.empresa_id
    join public.empresas e on e.id = otro.empresa_id
    where otro.usuario_id = p_usuario
      and otro.aceptado_at is not null
      and yo.usuario_id = (select auth.uid())
      and yo.activo
      and yo.aceptado_at is not null
      and yo.rol in ('dueno', 'administrador')
      and e.estado <> 'baja'
  );
$$;

-- ---------- Membresías nuevas nacen pendientes ----------

-- Solo el super-admin (alta de negocio) crea membresías ya aceptadas desde la API.
create or replace function privado.membresia_pendiente()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('authenticated', 'anon') and not privado.es_super_admin() then
    new.aceptado_at := null;
  end if;
  return new;
end;
$$;

create trigger membresia_pendiente before insert on public.miembros
  for each row execute function privado.membresia_pendiente();

-- Nadie marca una invitación como aceptada por otra persona (solo responder_invitacion).
create or replace function privado.proteger_miembro()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.usuario_id is distinct from old.usuario_id then
    raise exception 'No se puede cambiar el usuario de una membresía' using errcode = '42501';
  end if;
  if current_user in ('authenticated', 'anon') and new.aceptado_at is distinct from old.aceptado_at then
    raise exception 'Solo la persona invitada acepta su invitación' using errcode = '42501';
  end if;
  -- Una invitación rechazada (o cancelada) no se revive: evita reenviarla una y otra vez a quien dijo que no.
  if current_user in ('authenticated', 'anon') and old.aceptado_at is null and not old.activo and new.activo then
    raise exception 'Esa invitación fue rechazada o cancelada' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- El último dueño debe ser uno que aceptó (un dueño pendiente no cuenta).
create or replace function privado.exigir_un_dueno()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.rol = 'dueno' and old.activo
     and (new.rol <> 'dueno' or not new.activo)
     and not exists (
       select 1 from public.miembros m
       where m.empresa_id = old.empresa_id and m.rol = 'dueno' and m.activo
         and m.aceptado_at is not null and m.id <> old.id
     ) then
    raise exception 'La empresa debe tener al menos un dueño activo' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function privado.exigir_un_dueno() from public, authenticated;

-- ---------- Responder invitaciones (la persona invitada) ----------

create or replace function public.mis_invitaciones()
returns table (miembro_id uuid, empresa text, rol public.rol_miembro, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select m.id, e.nombre, m.rol, m.created_at
  from public.miembros m
  join public.empresas e on e.id = m.empresa_id
  where m.usuario_id = (select auth.uid())
    and m.aceptado_at is null
    and m.activo
    and e.estado <> 'baja'
  order by m.created_at;
$$;
comment on function public.mis_invitaciones is 'Invitaciones pendientes del usuario actual (nombre del negocio y rol).';

create or replace function public.responder_invitacion(p_miembro uuid, p_aceptar boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.miembros
     set aceptado_at = case when p_aceptar then now() end,
         activo = p_aceptar
   where id = p_miembro
     and usuario_id = (select auth.uid())
     and aceptado_at is null
     and activo;
  if not found then
    raise exception 'Esa invitación ya no está disponible' using errcode = 'P0002';
  end if;
end;
$$;
comment on function public.responder_invitacion is
  'La persona invitada acepta (entra al negocio) o rechaza (queda inactiva) su invitación.';

revoke all on function public.mis_invitaciones() from public, anon;
revoke all on function public.responder_invitacion(uuid, boolean) from public, anon;
grant execute on function public.mis_invitaciones() to authenticated;
grant execute on function public.responder_invitacion(uuid, boolean) to authenticated;

-- ---------- Al dejar de ser profesional, la ficha se desenlaza ----------

create or replace function privado.desenlazar_profesional()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profesionales set miembro_id = null where miembro_id = new.id;
  return null;
end;
$$;
revoke all on function privado.desenlazar_profesional() from public, authenticated;

create trigger desenlazar_profesional after update of rol on public.miembros
  for each row when (new.rol <> 'profesional' and old.rol = 'profesional')
  execute function privado.desenlazar_profesional();
