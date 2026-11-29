-- =============================================================================
-- Fase 0 · Base de la plataforma multiempresa
--
-- Crea las tablas de plataforma y organización: planes, empresas, sedes,
-- perfiles, miembros (usuario + empresa + rol) y super_admins, con:
--   * RLS activado en todas las tablas y una política explícita por operación.
--   * Permisos de tabla explícitos (nada expuesto a `anon`, sin DELETE).
--   * Funciones auxiliares en el esquema `privado`, que no expone la API.
--
-- Vocabulario genérico: "empresa" es el negocio que contrata el SaaS
-- (barbería, salón, spa, consultorio...), "profesional" es quien atiende.
-- =============================================================================

create extension if not exists pgcrypto with schema extensions;

-- Esquema para funciones internas. PostgREST no lo expone, así que no se
-- puede llamar por la API; solo lo usan las políticas RLS y los triggers.
create schema if not exists privado;
revoke all on schema privado from public;
grant usage on schema privado to authenticated, service_role;
-- Toda función nueva en `privado` nace sin permiso de ejecución para public.
alter default privileges in schema privado revoke execute on functions from public;

-- -----------------------------------------------------------------------------
-- Tipos
-- -----------------------------------------------------------------------------

create type public.rol_miembro as enum ('dueno', 'administrador', 'cajero', 'profesional');
comment on type public.rol_miembro is
  'Rol de un usuario dentro de una empresa. El super-admin es aparte (tabla super_admins).';

create type public.estado_empresa as enum ('activa', 'suspendida', 'baja');
comment on type public.estado_empresa is
  'activa: operación normal. suspendida: solo lectura. baja: sin acceso.';

-- -----------------------------------------------------------------------------
-- Funciones genéricas
-- -----------------------------------------------------------------------------

create or replace function privado.fijar_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- Tablas
-- -----------------------------------------------------------------------------

create table public.planes (
  id          uuid primary key default gen_random_uuid(),
  codigo      text not null unique check (codigo ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  nombre      text not null check (char_length(nombre) between 2 and 80),
  -- Límites del plan: {"profesionales": 4, "sedes": 1, "mensajes_mes": 500, "modulos": [...]}
  limites     jsonb not null default '{}'::jsonb check (jsonb_typeof(limites) = 'object'),
  activo      boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  created_by  uuid default auth.uid()
);
comment on table public.planes is 'Planes del SaaS. Solo el super-admin escribe aquí. Precios: pendiente.';

create table public.empresas (
  id            uuid primary key default gen_random_uuid(),
  nombre        text not null check (char_length(nombre) between 2 and 120),
  -- Identificador público para el enlace de reservas (ej. /reservar/la-barberia-de-juan).
  slug          text not null unique
                  check (char_length(slug) between 3 and 60 and slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  tipo_negocio  text not null default 'barberia'
                  check (tipo_negocio ~ '^[a-z0-9]+(_[a-z0-9]+)*$'),
  documento     text check (char_length(documento) <= 30),   -- NIT o cédula
  ciudad        text not null default 'Neiva' check (char_length(ciudad) <= 80),
  celular       text check (celular ~ '^\+?[0-9]{7,15}$'),
  estado        public.estado_empresa not null default 'activa',
  plan_id       uuid references public.planes (id),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  created_by    uuid default auth.uid()
);
comment on table public.empresas is 'Cada negocio cliente del SaaS (tenant). Todo dato de negocio cuelga de una empresa.';

create table public.sedes (
  id            uuid primary key default gen_random_uuid(),
  empresa_id    uuid not null references public.empresas (id),
  nombre        text not null check (char_length(nombre) between 2 and 120),
  direccion     text check (char_length(direccion) <= 200),
  ciudad        text check (char_length(ciudad) <= 80),
  celular       text check (celular ~ '^\+?[0-9]{7,15}$'),
  zona_horaria  text not null default 'America/Bogota',
  activa        boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  created_by    uuid default auth.uid(),
  unique (empresa_id, nombre),
  -- Permite llaves foráneas compuestas (sede_id, empresa_id) que garantizan
  -- que una sede referenciada pertenece a la misma empresa.
  unique (id, empresa_id)
);
create index sedes_empresa_idx on public.sedes (empresa_id);
comment on table public.sedes is 'Sedes de una empresa. Agenda, caja e inventario van por sede.';

create table public.perfiles (
  id               uuid primary key references auth.users (id) on delete cascade,
  nombre_completo  text check (char_length(nombre_completo) <= 120),
  celular          text check (celular ~ '^\+?[0-9]{7,15}$'),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
comment on table public.perfiles is 'Datos visibles de cada usuario. Se crea solo al crear el usuario en auth.';

create table public.miembros (
  id          uuid primary key default gen_random_uuid(),
  empresa_id  uuid not null references public.empresas (id),
  usuario_id  uuid not null references public.perfiles (id) on delete cascade,
  rol         public.rol_miembro not null,
  -- null = todas las sedes de la empresa.
  sede_id     uuid,
  activo      boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  created_by  uuid default auth.uid(),
  unique (empresa_id, usuario_id),
  foreign key (sede_id, empresa_id) references public.sedes (id, empresa_id)
);
create index miembros_usuario_idx on public.miembros (usuario_id) where activo;
create index miembros_empresa_idx on public.miembros (empresa_id, rol);
comment on table public.miembros is
  'Pertenencia de un usuario a una empresa con un rol. La empresa y el rol activos se leen siempre de aquí, nunca del navegador.';

create table public.super_admins (
  usuario_id  uuid primary key references public.perfiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  created_by  uuid default auth.uid()
);
comment on table public.super_admins is
  'Administradores de la plataforma. Solo se agregan por SQL (migración o consola de Supabase), nunca por la API.';

-- -----------------------------------------------------------------------------
-- Funciones de autorización (usadas por las políticas RLS)
--
-- SECURITY DEFINER para poder leer `miembros` y `super_admins` sin recursión
-- de RLS. Todas fijan search_path vacío y usan nombres calificados.
-- -----------------------------------------------------------------------------

create or replace function privado.es_super_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.super_admins s where s.usuario_id = (select auth.uid())
  );
$$;

-- Empresas a las que pertenece el usuario actual (membresía activa y empresa no dada de baja).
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
    and e.estado <> 'baja';
$$;

-- ¿El usuario actual tiene alguno de estos roles en la empresa?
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
      and m.rol = any (p_roles)
      and e.estado <> 'baja'
  );
$$;

-- ¿La empresa puede operar (escribir)? Una empresa suspendida queda en solo lectura.
create or replace function privado.empresa_operativa(p_empresa uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.empresas e where e.id = p_empresa and e.estado = 'activa'
  );
$$;

-- ¿El usuario actual comparte alguna empresa con p_usuario? (para ver nombres de compañeros)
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
    where otro.usuario_id = p_usuario
      and otro.empresa_id in (select privado.auth_empresas())
  );
$$;

revoke all on all functions in schema privado from public;
grant execute on all functions in schema privado to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Triggers de integridad
-- -----------------------------------------------------------------------------

-- Crea el perfil al crear un usuario en Supabase Auth.
create or replace function privado.crear_perfil_de_usuario()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.perfiles (id, nombre_completo)
  values (new.id, nullif(left(new.raw_user_meta_data ->> 'nombre_completo', 120), ''));
  return new;
end;
$$;
revoke all on function privado.crear_perfil_de_usuario() from public, authenticated;

create trigger al_crear_usuario
  after insert on auth.users
  for each row execute function privado.crear_perfil_de_usuario();

-- Solo el super-admin cambia estado, plan o slug de una empresa.
-- (La verificación aplica a peticiones de usuarios; migraciones y service_role pasan.)
create or replace function privado.proteger_campos_empresa()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('authenticated', 'anon') and not privado.es_super_admin() then
    if new.estado is distinct from old.estado
       or new.plan_id is distinct from old.plan_id
       or new.slug is distinct from old.slug then
      raise exception 'Solo el administrador de la plataforma puede cambiar estado, plan o enlace de la empresa'
        using errcode = '42501';
    end if;
  end if;
  if new.id is distinct from old.id or new.created_at is distinct from old.created_at then
    raise exception 'No se puede cambiar el id ni la fecha de creación' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger proteger_campos
  before update on public.empresas
  for each row execute function privado.proteger_campos_empresa();

-- Columnas inmutables de tablas por empresa: un registro nunca cambia de empresa.
create or replace function privado.proteger_empresa_id()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.id is distinct from old.id
     or new.empresa_id is distinct from old.empresa_id
     or new.created_at is distinct from old.created_at then
    raise exception 'No se puede cambiar id, empresa_id ni created_at' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger proteger_empresa_id before update on public.sedes
  for each row execute function privado.proteger_empresa_id();
create trigger proteger_empresa_id before update on public.miembros
  for each row execute function privado.proteger_empresa_id();

-- En miembros, tampoco cambia el usuario.
create or replace function privado.proteger_miembro()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.usuario_id is distinct from old.usuario_id then
    raise exception 'No se puede cambiar el usuario de una membresía' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger proteger_miembro before update on public.miembros
  for each row execute function privado.proteger_miembro();

-- Toda empresa con miembros debe conservar al menos un dueño activo.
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
       where m.empresa_id = old.empresa_id and m.rol = 'dueno' and m.activo and m.id <> old.id
     ) then
    raise exception 'La empresa debe tener al menos un dueño activo' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function privado.exigir_un_dueno() from public, authenticated;

create trigger exigir_un_dueno before update on public.miembros
  for each row execute function privado.exigir_un_dueno();

-- updated_at automático
create trigger fijar_updated_at before update on public.planes
  for each row execute function privado.fijar_updated_at();
create trigger fijar_updated_at before update on public.empresas
  for each row execute function privado.fijar_updated_at();
create trigger fijar_updated_at before update on public.sedes
  for each row execute function privado.fijar_updated_at();
create trigger fijar_updated_at before update on public.perfiles
  for each row execute function privado.fijar_updated_at();
create trigger fijar_updated_at before update on public.miembros
  for each row execute function privado.fijar_updated_at();

-- -----------------------------------------------------------------------------
-- Permisos de tabla: nada para anon; sin DELETE para nadie desde la API
-- (los registros se desactivan, no se borran).
-- -----------------------------------------------------------------------------

revoke all on public.planes, public.empresas, public.sedes, public.perfiles,
              public.miembros, public.super_admins
  from anon, authenticated;

grant select, insert, update on public.planes     to authenticated;
grant select, insert, update on public.empresas   to authenticated;
grant select, insert, update on public.sedes      to authenticated;
grant select, update         on public.perfiles   to authenticated;
grant select, insert, update on public.miembros   to authenticated;
grant select                 on public.super_admins to authenticated;

-- -----------------------------------------------------------------------------
-- RLS
-- -----------------------------------------------------------------------------

alter table public.planes       enable row level security;
alter table public.empresas     enable row level security;
alter table public.sedes        enable row level security;
alter table public.perfiles     enable row level security;
alter table public.miembros     enable row level security;
alter table public.super_admins enable row level security;

-- planes: cualquiera con sesión los lee; solo el super-admin escribe.
create policy planes_select on public.planes
  for select to authenticated using (true);
create policy planes_insert on public.planes
  for insert to authenticated with check ((select privado.es_super_admin()));
create policy planes_update on public.planes
  for update to authenticated
  using ((select privado.es_super_admin()))
  with check ((select privado.es_super_admin()));

-- empresas: los miembros ven la suya; el super-admin ve todas.
create policy empresas_select on public.empresas
  for select to authenticated
  using (id in (select privado.auth_empresas()) or (select privado.es_super_admin()));
create policy empresas_insert on public.empresas
  for insert to authenticated
  with check ((select privado.es_super_admin()));
-- El dueño edita datos básicos de su empresa activa (estado, plan y slug los protege un trigger).
create policy empresas_update on public.empresas
  for update to authenticated
  using ((select privado.es_super_admin())
         or (privado.tiene_rol(id, '{dueno}') and privado.empresa_operativa(id)))
  with check ((select privado.es_super_admin())
              or (privado.tiene_rol(id, '{dueno}') and privado.empresa_operativa(id)));

-- sedes
create policy sedes_select on public.sedes
  for select to authenticated
  using (empresa_id in (select privado.auth_empresas()) or (select privado.es_super_admin()));
create policy sedes_insert on public.sedes
  for insert to authenticated
  with check ((select privado.es_super_admin())
              or (privado.tiene_rol(empresa_id, '{dueno}') and privado.empresa_operativa(empresa_id)));
create policy sedes_update on public.sedes
  for update to authenticated
  using ((select privado.es_super_admin())
         or (privado.tiene_rol(empresa_id, '{dueno,administrador}') and privado.empresa_operativa(empresa_id)))
  with check ((select privado.es_super_admin())
              or (privado.tiene_rol(empresa_id, '{dueno,administrador}') and privado.empresa_operativa(empresa_id)));

-- perfiles: el propio, los de compañeros de empresa y (super-admin) todos.
create policy perfiles_select on public.perfiles
  for select to authenticated
  using (id = (select auth.uid())
         or privado.comparte_empresa(id)
         or (select privado.es_super_admin()));
create policy perfiles_update on public.perfiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- miembros
-- Dueño y administrador ven todo el equipo; los demás solo su propia membresía.
create policy miembros_select on public.miembros
  for select to authenticated
  using (usuario_id = (select auth.uid())
         or privado.tiene_rol(empresa_id, '{dueno,administrador}')
         or (select privado.es_super_admin()));
-- El dueño agrega cualquier rol; el administrador solo cajeros y profesionales.
create policy miembros_insert on public.miembros
  for insert to authenticated
  with check (
    (select privado.es_super_admin())
    or (privado.empresa_operativa(empresa_id) and (
          privado.tiene_rol(empresa_id, '{dueno}')
          or (privado.tiene_rol(empresa_id, '{administrador}') and rol in ('cajero', 'profesional'))
       ))
  );
create policy miembros_update on public.miembros
  for update to authenticated
  using (
    (select privado.es_super_admin())
    or (privado.empresa_operativa(empresa_id) and (
          privado.tiene_rol(empresa_id, '{dueno}')
          or (privado.tiene_rol(empresa_id, '{administrador}') and rol in ('cajero', 'profesional'))
       ))
  )
  with check (
    (select privado.es_super_admin())
    or (privado.empresa_operativa(empresa_id) and (
          privado.tiene_rol(empresa_id, '{dueno}')
          or (privado.tiene_rol(empresa_id, '{administrador}') and rol in ('cajero', 'profesional'))
       ))
  );

-- super_admins: cada uno ve solo su propia fila (para que la app sepa si lo es).
create policy super_admins_select on public.super_admins
  for select to authenticated
  using (usuario_id = (select auth.uid()));
