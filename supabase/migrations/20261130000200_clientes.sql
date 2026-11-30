-- =============================================================================
-- Fase 1 · Clientes y autorización de datos (Ley 1581 de 2012)
--
-- El negocio es RESPONSABLE de los datos de sus clientes y la plataforma es
-- ENCARGADA. Por eso:
--   * Ningún cliente se crea sin autorización previa, expresa e informada, guardada
--     con fecha, medio, texto aceptado y quién la registró (autorizaciones_datos).
--     La base lo exige: un cliente sin autorización no se puede guardar.
--   * Solo se piden los datos necesarios: nombre (y celular, correo, cumpleaños opcionales).
--   * Si el cliente pide borrar sus datos, el dueño lo ANONIMIZA: se vacían sus datos y
--     queda una fila sin nombre para que ventas y citas pasadas sigan cuadrando.
--   * La auditoría de clientes registra qué campos cambiaron y quién, pero NO los valores:
--     la auditoría no se puede borrar y no debe guardar datos que el cliente pidió borrar.
--
-- Quién ve y edita: dueño, administrador y cajero (atienden en recepción).
-- El profesional NO ve clientes (en la Fase 2 verá solo nombre y nota de sus citas).
-- Anonimizar: solo el dueño.
-- =============================================================================

create table public.clientes (
  id                       uuid primary key default gen_random_uuid(),
  empresa_id               uuid not null references public.empresas (id),
  nombre                   text not null check (char_length(nombre) between 2 and 120),
  celular                  text check (celular ~ '^\+?[0-9]{7,15}$'),
  correo                   text check (char_length(correo) <= 254 and correo ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  cumpleanos               date check (cumpleanos between '1900-01-01' and '2100-12-31'),
  profesional_preferido_id uuid,
  nota                     text check (char_length(nota) <= 500),
  activo                   boolean not null default true,
  anonimizado_at           timestamptz,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now(),
  created_by               uuid default auth.uid(),
  unique (id, empresa_id),
  foreign key (profesional_preferido_id, empresa_id) references public.profesionales (id, empresa_id)
);
create index clientes_empresa_nombre_idx on public.clientes (empresa_id, lower(nombre));
-- Un celular identifica a un cliente activo dentro del negocio (así la reserva en línea lo reconoce).
create unique index clientes_celular_activo_idx on public.clientes (empresa_id, celular)
  where activo and celular is not null;
comment on table public.clientes is
  'Clientes del negocio (datos personales, Ley 1581). Se anonimizan a pedido, nunca se borran.';

create table public.autorizaciones_datos (
  id          uuid primary key default gen_random_uuid(),
  empresa_id  uuid not null references public.empresas (id),
  cliente_id  uuid not null,
  otorgada    boolean not null,               -- false = la revocó
  medio       text not null check (medio in ('presencial', 'whatsapp', 'llamada', 'reserva_web')),
  version     text not null check (char_length(version) between 1 and 40),
  texto       text not null check (char_length(texto) between 20 and 2000),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  created_by  uuid default auth.uid(),
  foreign key (cliente_id, empresa_id) references public.clientes (id, empresa_id)
);
create index autorizaciones_datos_empresa_idx on public.autorizaciones_datos (empresa_id, cliente_id, created_at desc);
comment on table public.autorizaciones_datos is
  'Prueba de la autorización de cada cliente: texto aceptado, medio, fecha y quién la registró. Solo inserción.';

-- ---------- Auditoría sin datos personales ----------

-- Igual que privado.registrar_auditoria, pero las columnas que se pasan como
-- argumentos se guardan como "[oculto]" (o "[cambió]" si cambiaron): queda quién
-- cambió qué campo y cuándo, sin el valor.
create or replace function privado.registrar_auditoria_sin_datos()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_antes   jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  v_despues jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
  v_fila    jsonb := coalesce(v_despues, v_antes);
  v_col     text;
  v_headers jsonb;
  v_ip      text;
begin
  foreach v_col in array tg_argv loop
    if v_antes ? v_col and v_antes -> v_col <> 'null'::jsonb then
      v_antes := jsonb_set(v_antes, array[v_col], '"[oculto]"');
    end if;
    if v_despues ? v_col and v_despues -> v_col <> 'null'::jsonb then
      v_despues := jsonb_set(v_despues, array[v_col],
        case when tg_op = 'UPDATE' and (to_jsonb(old) -> v_col) is distinct from (to_jsonb(new) -> v_col)
             then '"[cambió]"'::jsonb else '"[oculto]"'::jsonb end);
    end if;
  end loop;

  begin
    v_headers := nullif(current_setting('request.headers', true), '')::jsonb;
  exception when others then
    v_headers := null;
  end;
  v_ip := split_part(coalesce(v_headers ->> 'x-forwarded-for', v_headers ->> 'x-real-ip', ''), ',', 1);

  insert into public.auditoria (empresa_id, usuario_id, rol_db, tabla, registro_id, accion, antes, despues, ip)
  values (
    nullif(v_fila ->> 'empresa_id', '')::uuid,
    auth.uid(),
    session_user || '/' || current_setting('role', true),
    tg_table_name,
    v_fila ->> 'id',
    tg_op,
    v_antes,
    v_despues,
    nullif(trim(v_ip), '')
  );
  return null;
end;
$$;
revoke all on function privado.registrar_auditoria_sin_datos() from public, authenticated;

-- ---------- Triggers ----------

create trigger fijar_updated_at before update on public.clientes
  for each row execute function privado.fijar_updated_at();
create trigger proteger_empresa_id before update on public.clientes
  for each row execute function privado.proteger_empresa_id();
create trigger auditar after insert or update or delete on public.clientes
  for each row execute function privado.registrar_auditoria_sin_datos('nombre', 'celular', 'correo', 'cumpleanos', 'nota');

create trigger auditar after insert or update or delete on public.autorizaciones_datos
  for each row execute function privado.registrar_auditoria();

-- Un cliente anonimizado no vuelve a tener datos ni a activarse.
create or replace function privado.proteger_cliente_anonimizado()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.anonimizado_at is not null then
    raise exception 'Este cliente fue anonimizado a su pedido: sus datos no se pueden volver a llenar'
      using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger proteger_anonimizado before update on public.clientes
  for each row execute function privado.proteger_cliente_anonimizado();

-- Todo cliente nuevo debe tener su autorización en la misma transacción.
-- Se revisa al confirmar (constraint trigger diferido), por eso se crea con crear_cliente().
create or replace function privado.exigir_autorizacion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.autorizaciones_datos a
    where a.cliente_id = new.id and a.empresa_id = new.empresa_id and a.otorgada
  ) then
    raise exception 'Falta la autorización de datos del cliente' using errcode = '23514';
  end if;
  return null;
end;
$$;
revoke all on function privado.exigir_autorizacion() from public, authenticated;

create constraint trigger exigir_autorizacion after insert on public.clientes
  deferrable initially deferred
  for each row execute function privado.exigir_autorizacion();

-- ---------- Textos de autorización (versionados, solo por migración) ----------

-- El texto que acepta el cliente vive aquí, no en el navegador ni en la app:
-- así nadie puede guardar una "prueba" con un texto inventado. {negocio} se
-- reemplaza por el nombre de la empresa. Para cambiarlo: nueva versión en una migración.
create table public.textos_autorizacion (
  version     text primary key check (char_length(version) between 1 and 40),
  plantilla   text not null check (char_length(plantilla) between 20 and 2000),
  vigente     boolean not null default false,
  created_at  timestamptz not null default now()
);
create unique index textos_autorizacion_vigente_idx on public.textos_autorizacion (vigente) where vigente;
comment on table public.textos_autorizacion is
  'Textos de la autorización de datos por versión. Se agregan solo por migración. {negocio} = nombre de la empresa.';

insert into public.textos_autorizacion (version, plantilla, vigente) values (
  '2026-11-v1',
  'Autorizo a {negocio} a guardar y usar mi nombre, celular y los datos de mis visitas para agendar mis citas, '
  || 'recordármelas, cobrar y llevar mi historial. Mis datos no se venden ni se comparten con otros negocios. '
  || 'Puedo pedir en cualquier momento que me muestren, corrijan o borren mis datos, hablando con el negocio.',
  true
);

revoke all on public.textos_autorizacion from anon, authenticated;
grant select on public.textos_autorizacion to authenticated;
alter table public.textos_autorizacion enable row level security;
-- Texto general para quien tiene sesión (no es dato de ningún negocio).
create policy textos_autorizacion_select on public.textos_autorizacion for select to authenticated using (true);

-- ---------- Permisos y RLS ----------

-- clientes: se crean y anonimizan SOLO con las funciones de abajo. El UPDATE directo
-- solo puede tocar los datos de la ficha (no activo, anonimizado_at, created_by ni empresa).
-- autorizaciones_datos: solo lectura; las filas las crean las funciones (fecha y autor fijos).
revoke all on public.clientes from anon, authenticated;
revoke all on public.autorizaciones_datos from anon, authenticated;
grant select on public.clientes to authenticated;
grant update (nombre, celular, correo, cumpleanos, profesional_preferido_id, nota) on public.clientes to authenticated;
grant select on public.autorizaciones_datos to authenticated;

alter table public.clientes enable row level security;
alter table public.autorizaciones_datos enable row level security;

create policy clientes_select on public.clientes for select to authenticated
  using (privado.tiene_rol(empresa_id, '{dueno,administrador,cajero}'));
create policy clientes_update on public.clientes for update to authenticated
  using (privado.tiene_rol(empresa_id, '{dueno,administrador,cajero}') and privado.empresa_operativa(empresa_id))
  with check (privado.tiene_rol(empresa_id, '{dueno,administrador,cajero}') and privado.empresa_operativa(empresa_id));

create policy autorizaciones_datos_select on public.autorizaciones_datos for select to authenticated
  using (privado.tiene_rol(empresa_id, '{dueno,administrador,cajero}'));

-- ---------- Crear cliente con su autorización, todo junto ----------

-- SECURITY DEFINER (para poder escribir la autorización, que nadie más puede insertar).
-- Por eso revisa a mano lo que haría RLS: rol en la empresa y empresa activa.
-- El texto sale de textos_autorizacion (versión vigente) con el nombre de la empresa;
-- la fecha y el autor los pone la base.
create or replace function public.crear_cliente(
  p_empresa     uuid,
  p_nombre      text,
  p_celular     text,
  p_correo      text,
  p_cumpleanos  date,
  p_profesional uuid,
  p_nota        text,
  p_medio       text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id      uuid;
  v_version text;
  v_texto   text;
begin
  if not (privado.tiene_rol(p_empresa, '{dueno,administrador,cajero}') and privado.empresa_operativa(p_empresa)) then
    raise exception 'No tienes permiso para crear clientes en este negocio' using errcode = '42501';
  end if;
  -- Desde el panel: en persona, WhatsApp o llamada. La reserva en línea tendrá su propia función.
  if p_medio is null or p_medio not in ('presencial', 'whatsapp', 'llamada') then
    raise exception 'Medio de autorización no válido' using errcode = '23514';
  end if;

  select t.version, replace(t.plantilla, '{negocio}', e.nombre)
    into v_version, v_texto
    from public.textos_autorizacion t, public.empresas e
   where t.vigente and e.id = p_empresa;
  if v_texto is null then
    raise exception 'No hay texto de autorización vigente' using errcode = 'P0002';
  end if;

  insert into public.clientes (empresa_id, nombre, celular, correo, cumpleanos, profesional_preferido_id, nota, created_by)
  values (p_empresa, p_nombre, p_celular, p_correo, p_cumpleanos, p_profesional, p_nota, auth.uid())
  returning id into v_id;

  insert into public.autorizaciones_datos (empresa_id, cliente_id, otorgada, medio, version, texto, created_at, created_by)
  values (p_empresa, v_id, true, p_medio, v_version, v_texto, now(), auth.uid());

  return v_id;
end;
$$;
comment on function public.crear_cliente is
  'Crea un cliente con su autorización de datos (Ley 1581): texto vigente, fecha y autor los pone la base.';

-- ---------- Anonimizar (el cliente pidió borrar sus datos) ----------

-- Solo el dueño. SECURITY DEFINER para poder cambiar activo y anonimizado_at (nadie más puede);
-- revisa a mano empresa, rol y que la empresa esté activa.
create or replace function public.anonimizar_cliente(p_cliente uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_empresa uuid;
begin
  select c.empresa_id into v_empresa
    from public.clientes c
   where c.id = p_cliente and c.anonimizado_at is null;
  -- Igual que RLS: si no es un cliente que puedes ver, "no existe".
  if v_empresa is null or not privado.tiene_rol(v_empresa, '{dueno,administrador,cajero}') then
    raise exception 'Cliente no encontrado' using errcode = 'P0002';
  end if;
  if not (privado.tiene_rol(v_empresa, '{dueno}') and privado.empresa_operativa(v_empresa)) then
    raise exception 'Solo el dueño puede anonimizar clientes' using errcode = '42501';
  end if;

  update public.clientes
     set nombre = 'Cliente anonimizado', celular = null, correo = null, cumpleanos = null,
         profesional_preferido_id = null, nota = null, activo = false, anonimizado_at = now()
   where id = p_cliente and empresa_id = v_empresa;

  insert into public.autorizaciones_datos (empresa_id, cliente_id, otorgada, medio, version, texto, created_at, created_by)
  values (v_empresa, p_cliente, false, 'presencial', 'anonimizacion',
          'El titular pidió suprimir sus datos. Se anonimizaron y se revocó la autorización.', now(), auth.uid());
end;
$$;
comment on function public.anonimizar_cliente is
  'Suprime los datos de un cliente a su pedido (Ley 1581). Solo el dueño. No se puede deshacer.';

revoke all on function public.crear_cliente(uuid, text, text, text, date, uuid, text, text) from public, anon;
revoke all on function public.anonimizar_cliente(uuid) from public, anon;
grant execute on function public.crear_cliente(uuid, text, text, text, date, uuid, text, text) to authenticated;
grant execute on function public.anonimizar_cliente(uuid) to authenticated;
