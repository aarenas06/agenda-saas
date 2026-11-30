-- =============================================================================
-- Fase 1 · Servicios
--
-- Catálogo de lo que el negocio vende como servicio: nombre, duración y precio
-- en pesos (bigint, sin decimales). Un combo (corte + barba) es un servicio más.
--
-- servicios_profesionales dice QUIÉN hace cada servicio y, si quiere, con un
-- precio propio (el barbero senior cobra más). precio null = precio del servicio.
--
-- Quién ve:    todos los roles del negocio (el cajero cobra, el profesional agenda).
-- Quién edita: dueño y administrador, con el negocio activo.
-- No se borra: servicios y asignaciones se desactivan (activo = false).
-- =============================================================================

-- Para enlazar con profesionales de la MISMA empresa (llave compuesta).
alter table public.profesionales add constraint profesionales_id_empresa_key unique (id, empresa_id);

create table public.servicios (
  id            uuid primary key default gen_random_uuid(),
  empresa_id    uuid not null references public.empresas (id),
  nombre        text not null check (char_length(nombre) between 2 and 80),
  duracion_min  int not null check (duracion_min between 5 and 480 and duracion_min % 5 = 0),
  precio        bigint not null check (precio between 0 and 10000000),
  activo        boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  created_by    uuid default auth.uid(),
  unique (id, empresa_id)
);
create index servicios_empresa_idx on public.servicios (empresa_id, activo);
-- Dos servicios activos del mismo negocio no se llaman igual (en la caja se verían iguales).
create unique index servicios_nombre_activo_idx on public.servicios (empresa_id, lower(nombre)) where activo;
comment on table public.servicios is
  'Catálogo de servicios del negocio: duración en minutos y precio en pesos COP. Se desactivan, no se borran.';

create table public.servicios_profesionales (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null references public.empresas (id),
  servicio_id     uuid not null,
  profesional_id  uuid not null,
  -- null = cobra el precio del servicio.
  precio          bigint check (precio between 0 and 10000000),
  activo          boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  created_by      uuid default auth.uid(),
  unique (servicio_id, profesional_id),
  foreign key (servicio_id, empresa_id) references public.servicios (id, empresa_id),
  foreign key (profesional_id, empresa_id) references public.profesionales (id, empresa_id)
);
create index servicios_profesionales_empresa_idx on public.servicios_profesionales (empresa_id, servicio_id);
create index servicios_profesionales_profesional_idx on public.servicios_profesionales (profesional_id);
comment on table public.servicios_profesionales is
  'Quién hace cada servicio y su precio propio (null = precio del servicio). Se desactivan, no se borran.';

-- ---------- Triggers comunes ----------

create trigger fijar_updated_at before update on public.servicios
  for each row execute function privado.fijar_updated_at();
create trigger proteger_empresa_id before update on public.servicios
  for each row execute function privado.proteger_empresa_id();
create trigger auditar after insert or update or delete on public.servicios
  for each row execute function privado.registrar_auditoria();

create trigger fijar_updated_at before update on public.servicios_profesionales
  for each row execute function privado.fijar_updated_at();
create trigger proteger_empresa_id before update on public.servicios_profesionales
  for each row execute function privado.proteger_empresa_id();
create trigger auditar after insert or update or delete on public.servicios_profesionales
  for each row execute function privado.registrar_auditoria();

-- ---------- Permisos y RLS ----------

revoke all on public.servicios from anon, authenticated;
revoke all on public.servicios_profesionales from anon, authenticated;
grant select, insert, update on public.servicios to authenticated;                 -- nunca DELETE
grant select, insert, update on public.servicios_profesionales to authenticated;

alter table public.servicios enable row level security;
alter table public.servicios_profesionales enable row level security;

create policy servicios_select on public.servicios for select to authenticated
  using (empresa_id in (select privado.auth_empresas()));
create policy servicios_insert on public.servicios for insert to authenticated
  with check (privado.tiene_rol(empresa_id, '{dueno,administrador}') and privado.empresa_operativa(empresa_id));
create policy servicios_update on public.servicios for update to authenticated
  using (privado.tiene_rol(empresa_id, '{dueno,administrador}') and privado.empresa_operativa(empresa_id))
  with check (privado.tiene_rol(empresa_id, '{dueno,administrador}') and privado.empresa_operativa(empresa_id));

create policy servicios_profesionales_select on public.servicios_profesionales for select to authenticated
  using (empresa_id in (select privado.auth_empresas()));
create policy servicios_profesionales_insert on public.servicios_profesionales for insert to authenticated
  with check (privado.tiene_rol(empresa_id, '{dueno,administrador}') and privado.empresa_operativa(empresa_id));
create policy servicios_profesionales_update on public.servicios_profesionales for update to authenticated
  using (privado.tiene_rol(empresa_id, '{dueno,administrador}') and privado.empresa_operativa(empresa_id))
  with check (privado.tiene_rol(empresa_id, '{dueno,administrador}') and privado.empresa_operativa(empresa_id));

-- ---------- Guardar un servicio con quién lo hace, todo junto ----------

-- Crea (p_id null) o edita un servicio y deja como asignados exactamente a los
-- profesionales de p_profesionales: [{"profesional_id": uuid, "precio": int | null}].
-- Todo en una transacción: o se guarda todo o nada.
-- SECURITY INVOKER: corre con los permisos de quien llama, así RLS aplica a cada paso.
create or replace function public.guardar_servicio(
  p_empresa       uuid,
  p_id            uuid,
  p_nombre        text,
  p_duracion_min  int,
  p_precio        bigint,
  p_profesionales jsonb
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if jsonb_typeof(p_profesionales) is distinct from 'array' then
    raise exception 'p_profesionales debe ser una lista' using errcode = '22023';
  end if;
  if jsonb_array_length(p_profesionales) > 50 then
    raise exception 'Máximo 50 profesionales por servicio' using errcode = '22023';
  end if;
  if (select count(*) from jsonb_array_elements(p_profesionales) x)
     <> (select count(distinct x ->> 'profesional_id') from jsonb_array_elements(p_profesionales) x) then
    raise exception 'Un profesional aparece dos veces' using errcode = '22023';
  end if;

  if p_id is null then
    insert into public.servicios (empresa_id, nombre, duracion_min, precio)
    values (p_empresa, p_nombre, p_duracion_min, p_precio)
    returning id into v_id;
  else
    update public.servicios
       set nombre = p_nombre, duracion_min = p_duracion_min, precio = p_precio
     where id = p_id and empresa_id = p_empresa
    returning id into v_id;
    if v_id is null then
      raise exception 'Servicio no encontrado' using errcode = 'P0002';
    end if;
  end if;

  -- Quita a los profesionales activos que ya no vienen en la lista.
  -- (Los desactivados conservan su asignación por si vuelven.)
  update public.servicios_profesionales sp
     set activo = false
   where sp.servicio_id = v_id
     and sp.activo
     and exists (select 1 from public.profesionales p where p.id = sp.profesional_id and p.activo)
     and not exists (
       select 1 from jsonb_array_elements(p_profesionales) x
       where (x ->> 'profesional_id')::uuid = sp.profesional_id
     );

  -- Agrega o actualiza a los que vienen.
  insert into public.servicios_profesionales (empresa_id, servicio_id, profesional_id, precio)
  select p_empresa, v_id, (x ->> 'profesional_id')::uuid, (x ->> 'precio')::bigint
  from jsonb_array_elements(p_profesionales) x
  on conflict (servicio_id, profesional_id)
  do update set precio = excluded.precio, activo = true;

  return v_id;
end;
$$;
comment on function public.guardar_servicio is
  'Crea o edita un servicio y fija quién lo hace (con precio propio opcional), en una sola transacción. RLS aplica.';

revoke all on function public.guardar_servicio(uuid, uuid, text, int, bigint, jsonb) from public, anon;
grant execute on function public.guardar_servicio(uuid, uuid, text, int, bigint, jsonb) to authenticated;
