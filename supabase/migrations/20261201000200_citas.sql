-- =============================================================================
-- Fase 2 · Citas
--
-- Una cita = un profesional, un servicio, una hora. El cliente es opcional
-- (null = "Cliente general", sin datos personales).
--
-- La base garantiza, venga de donde venga la cita (panel o, después, reserva en línea):
--   * Que dos citas activas del mismo profesional NO se crucen (restricción de exclusión:
--     funciona aunque dos personas agenden al mismo segundo).
--   * Que el profesional haga ese servicio, esté dentro de su horario y no tenga un
--     bloqueo (día libre, vacaciones) a esa hora.
--   * El fin (inicio + duración del servicio) y el precio (precio propio del profesional
--     o el del servicio) los calcula la base: no se pueden mandar desde afuera.
--   * Los estados siguen un orden: reservada → confirmada → en_curso → atendida,
--     o cancelada / no_llego. Atendida, cancelada y no_llego son finales.
--
-- Quién: dueño, administrador y cajero agendan y cambian citas. El profesional ve solo
-- las suyas (sin datos del cliente: la tabla clientes no se los muestra).
-- No se borra: se cancela con motivo.
-- =============================================================================

create extension if not exists btree_gist with schema extensions;

create table public.citas (
  id                  uuid primary key default gen_random_uuid(),
  empresa_id          uuid not null references public.empresas (id),
  sede_id             uuid not null,
  profesional_id      uuid not null,
  servicio_id         uuid not null,
  cliente_id          uuid,
  inicio              timestamptz not null,
  fin                 timestamptz not null,
  -- Precio acordado al agendar (pesos COP). Lo calcula la base.
  precio              bigint not null check (precio between 0 and 10000000),
  estado              text not null default 'reservada'
                        check (estado in ('reservada', 'confirmada', 'en_curso', 'atendida', 'cancelada', 'no_llego')),
  origen              text not null default 'panel' check (origen in ('panel', 'sin_cita', 'reserva_web')),
  nota                text check (char_length(nota) <= 200),
  motivo_cancelacion  text check (char_length(motivo_cancelacion) <= 200),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  created_by          uuid default auth.uid(),
  check (fin > inicio),
  check (extract(epoch from inicio)::bigint % 300 = 0),  -- de 5 en 5 minutos
  foreign key (sede_id, empresa_id) references public.sedes (id, empresa_id),
  foreign key (profesional_id, empresa_id) references public.profesionales (id, empresa_id),
  foreign key (servicio_id, empresa_id) references public.servicios (id, empresa_id),
  foreign key (cliente_id, empresa_id) references public.clientes (id, empresa_id),
  -- Dos citas activas del mismo profesional no se cruzan.
  constraint citas_sin_cruces exclude using gist (
    profesional_id extensions.gist_uuid_ops with =,
    tstzrange(inicio, fin, '[)') with &&
  ) where (estado in ('reservada', 'confirmada', 'en_curso', 'atendida'))
);
create index citas_empresa_inicio_idx on public.citas (empresa_id, inicio);
create index citas_profesional_inicio_idx on public.citas (profesional_id, inicio);
create index citas_cliente_idx on public.citas (cliente_id) where cliente_id is not null;
comment on table public.citas is 'Citas de la agenda. Sin cruces por profesional; se cancelan con motivo, no se borran.';

-- ---------- ¿Está disponible el profesional? ----------

-- true si [inicio, fin) cae completo dentro de un tramo de su horario (propio o el de la sede)
-- ese día, en hora de Colombia, y no choca con un bloqueo activo. NO mira las otras citas
-- (eso lo hace la restricción citas_sin_cruces).
-- SECURITY DEFINER para que la use también la reserva en línea (sin sesión); solo devuelve sí/no.
create or replace function privado.esta_disponible(p_profesional uuid, p_inicio timestamptz, p_fin timestamptz)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_ini     timestamp := p_inicio at time zone 'America/Bogota';
  v_fin     timestamp := p_fin at time zone 'America/Bogota';
  v_min_ini int;
  v_min_fin int;
  v_horario jsonb;
begin
  -- Mismo día (se permite terminar justo a medianoche).
  if v_fin::date <> v_ini::date and not (v_fin = v_ini::date + 1) then
    return false;
  end if;
  v_min_ini := extract(hour from v_ini)::int * 60 + extract(minute from v_ini)::int;
  v_min_fin := case when v_fin::date <> v_ini::date then 1440
                    else extract(hour from v_fin)::int * 60 + extract(minute from v_fin)::int end;

  select coalesce(p.horario, s.horario) into v_horario
    from public.profesionales p
    join public.sedes s on s.id = p.sede_id
   where p.id = p_profesional and p.activo;
  if v_horario is null then
    return false;
  end if;

  if not exists (
    select 1
      from jsonb_array_elements(coalesce(v_horario -> extract(isodow from v_ini)::int::text, '[]'::jsonb)) t
     where (split_part(t ->> 0, ':', 1)::int * 60 + split_part(t ->> 0, ':', 2)::int) <= v_min_ini
       and (split_part(t ->> 1, ':', 1)::int * 60 + split_part(t ->> 1, ':', 2)::int) >= v_min_fin
  ) then
    return false;
  end if;

  return not exists (
    select 1 from public.bloqueos b
     where b.profesional_id = p_profesional and b.activo
       and tstzrange(b.inicio, b.fin, '[)') && tstzrange(p_inicio, p_fin, '[)')
  );
end;
$$;
comment on function privado.esta_disponible is
  'El profesional trabaja ese rato (horario propio o de la sede, hora de Colombia) y no tiene bloqueo. No mira citas.';
-- Nadie la llama desde afuera: el trigger la usa como dueño. La reserva en línea tendrá su
-- propia función pública que filtre por negocio.
revoke all on function privado.esta_disponible(uuid, timestamptz, timestamptz) from public, anon, authenticated;

-- ---------- Reglas de cada cita ----------

create or replace function privado.validar_cita()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_duracion int;
  v_precio   bigint;
  v_sede     uuid;
  v_sesion   boolean;
begin
  -- Primero el permiso: este trigger corre ANTES que RLS y lee sin RLS. Si no se corta aquí,
  -- los mensajes de error (no hace el servicio, fuera de horario) revelarían datos de otra empresa.
  v_sesion := coalesce(current_setting('role', true), '') in ('authenticated', 'anon');
  if v_sesion and not (privado.tiene_rol(new.empresa_id, '{dueno,administrador,cajero}')
                       and privado.empresa_operativa(new.empresa_id)) then
    raise exception 'No tienes permiso para agendar en este negocio' using errcode = '42501';
  end if;

  -- Estados finales: la cita ya no cambia.
  if tg_op = 'UPDATE' and old.estado in ('atendida', 'cancelada', 'no_llego') then
    raise exception 'Esta cita ya terminó (%): no se puede cambiar', old.estado using errcode = '23514';
  end if;

  -- Desde el panel (con sesión) no se crea una cita como si viniera de la reserva en línea.
  if tg_op = 'INSERT' and new.origen = 'reserva_web' and v_sesion then
    raise exception 'Origen no permitido' using errcode = '42501';
  end if;
  if tg_op = 'UPDATE' and new.origen is distinct from old.origen then
    raise exception 'El origen de la cita no cambia' using errcode = '42501';
  end if;

  -- Orden de los estados.
  if tg_op = 'INSERT' then
    if new.estado not in ('reservada', 'confirmada', 'en_curso') then
      raise exception 'Una cita nueva empieza reservada, confirmada o en curso' using errcode = '23514';
    end if;
  elsif new.estado is distinct from old.estado then
    if not (
      (old.estado = 'reservada'  and new.estado in ('confirmada', 'en_curso', 'cancelada', 'no_llego')) or
      (old.estado = 'confirmada' and new.estado in ('en_curso', 'cancelada', 'no_llego')) or
      (old.estado = 'en_curso'   and new.estado in ('atendida', 'cancelada'))
    ) then
      raise exception 'No se puede pasar de % a %', old.estado, new.estado using errcode = '23514';
    end if;
    if new.estado = 'cancelada' and coalesce(trim(new.motivo_cancelacion), '') = '' then
      raise exception 'Para cancelar escribe el motivo' using errcode = '23514';
    end if;
  end if;

  -- Hora, profesional o servicio nuevos: se recalcula todo y se revisa la disponibilidad.
  if tg_op = 'INSERT'
     or new.inicio is distinct from old.inicio
     or new.profesional_id is distinct from old.profesional_id
     or new.servicio_id is distinct from old.servicio_id then

    if v_sesion and new.inicio < now() - interval '15 minutes' then
      raise exception 'No se agenda en el pasado' using errcode = '23514', hint = 'en_el_pasado';
    end if;

    select s.duracion_min, coalesce(sp.precio, s.precio), p.sede_id
      into v_duracion, v_precio, v_sede
      from public.servicios s
      join public.servicios_profesionales sp on sp.servicio_id = s.id and sp.activo
      join public.profesionales p on p.id = sp.profesional_id and p.activo
     where s.id = new.servicio_id and s.activo and s.empresa_id = new.empresa_id
       and p.id = new.profesional_id and p.empresa_id = new.empresa_id;
    if v_duracion is null then
      raise exception 'Ese profesional no hace ese servicio' using errcode = '23514', hint = 'no_hace_servicio';
    end if;

    new.fin := new.inicio + make_interval(mins => v_duracion);
    new.sede_id := v_sede;
    if tg_op = 'INSERT' or new.servicio_id is distinct from old.servicio_id
       or new.profesional_id is distinct from old.profesional_id then
      new.precio := v_precio;
    end if;

    if not privado.esta_disponible(new.profesional_id, new.inicio, new.fin) then
      raise exception 'El profesional no atiende a esa hora' using errcode = '23514', hint = 'fuera_de_horario';
    end if;
  end if;

  return new;
end;
$$;
revoke all on function privado.validar_cita() from public, authenticated;

create trigger validar before insert or update on public.citas
  for each row execute function privado.validar_cita();
create trigger fijar_updated_at before update on public.citas
  for each row execute function privado.fijar_updated_at();
create trigger proteger_empresa_id before update on public.citas
  for each row execute function privado.proteger_empresa_id();
create trigger auditar after insert or update or delete on public.citas
  for each row execute function privado.registrar_auditoria();

-- ---------- Permisos y RLS ----------

-- Por columna: fin, precio y sede los pone la base. Origen: 'panel' o 'sin_cita' (la reserva en línea
-- usará su propia función).
revoke all on public.citas from anon, authenticated;
grant select on public.citas to authenticated;
grant insert (empresa_id, profesional_id, servicio_id, cliente_id, inicio, estado, origen, nota) on public.citas to authenticated;
grant update (profesional_id, servicio_id, cliente_id, inicio, estado, nota, motivo_cancelacion) on public.citas to authenticated;

alter table public.citas enable row level security;

create policy citas_select on public.citas for select to authenticated
  using (
    privado.tiene_rol(empresa_id, '{dueno,administrador,cajero}')
    or (privado.tiene_rol(empresa_id, '{profesional}') and exists (
      select 1 from public.profesionales p
       where p.id = profesional_id and privado.es_mi_profesional(p.miembro_id)))
  );
create policy citas_insert on public.citas for insert to authenticated
  with check (privado.tiene_rol(empresa_id, '{dueno,administrador,cajero}') and privado.empresa_operativa(empresa_id));
create policy citas_update on public.citas for update to authenticated
  using (privado.tiene_rol(empresa_id, '{dueno,administrador,cajero}') and privado.empresa_operativa(empresa_id))
  with check (privado.tiene_rol(empresa_id, '{dueno,administrador,cajero}') and privado.empresa_operativa(empresa_id));
