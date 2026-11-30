-- =============================================================================
-- Fase 2 · Horarios y bloqueos
--
-- Horario semanal (sede y profesional) en una columna jsonb, con este formato:
--   {"1": [["08:00","12:00"], ["14:00","19:00"]], "2": [...], ..., "7": []}
--   1 = lunes ... 7 = domingo (ISO). Lista vacía = cerrado / no trabaja.
--   Cada tramo es [inicio, fin] en horas de 15 en 15 minutos. Hasta 3 tramos por día
--   (el almuerzo de todos los días es el hueco entre tramos).
-- sedes.horario:        horario de atención del local.
-- profesionales.horario: null = trabaja el horario de la sede.
--
-- bloqueos: tiempo puntual en que un profesional NO atiende (día libre, vacaciones,
-- una diligencia). Se anulan (activo = false), no se borran.
--
-- Hora local de Colombia (America/Bogota); los bloqueos se guardan como timestamptz.
-- =============================================================================

-- ¿Es un horario semanal válido? (usada en CHECK; immutable porque solo mira el valor)
create or replace function privado.horario_valido(p jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_dia    text;
  v_tramos jsonb;
  v_tramo  jsonb;
  v_ini    int;
  v_fin    int;
  v_previo int;
begin
  if p is null then
    return true;
  end if;
  if jsonb_typeof(p) is distinct from 'object' then
    return false;
  end if;

  -- Cada regla en su propio IF y con el tipo revisado antes: así un null nunca "pasa"
  -- (en SQL, una comparación con null no es verdadera ni falsa).
  for v_dia, v_tramos in select key, value from jsonb_each(p) loop
    if v_dia not in ('1', '2', '3', '4', '5', '6', '7') then
      return false;
    end if;
    if jsonb_typeof(v_tramos) is distinct from 'array' then
      return false;
    end if;
    if jsonb_array_length(v_tramos) > 3 then
      return false;
    end if;
    v_previo := -1;
    for v_tramo in select value from jsonb_array_elements(v_tramos) loop
      if jsonb_typeof(v_tramo) is distinct from 'array' then
        return false;
      end if;
      if jsonb_array_length(v_tramo) <> 2
         or jsonb_typeof(v_tramo -> 0) is distinct from 'string'
         or jsonb_typeof(v_tramo -> 1) is distinct from 'string' then
        return false;
      end if;
      if not ((v_tramo ->> 0) ~ '^([01][0-9]|2[0-3]):(00|15|30|45)$')
         or not ((v_tramo ->> 1) ~ '^([01][0-9]|2[0-4]):(00|15|30|45)$') then
        return false;
      end if;
      v_ini := split_part(v_tramo ->> 0, ':', 1)::int * 60 + split_part(v_tramo ->> 0, ':', 2)::int;
      v_fin := split_part(v_tramo ->> 1, ':', 1)::int * 60 + split_part(v_tramo ->> 1, ':', 2)::int;
      -- Ordenados, sin cruzarse, y el fin después del inicio (máximo 24:00).
      if v_fin <= v_ini or v_fin > 1440 or v_ini < v_previo then
        return false;
      end if;
      v_previo := v_fin;
    end loop;
  end loop;
  return true;
end;
$$;
comment on function privado.horario_valido is 'Valida un horario semanal: {"1".."7": [[inicio, fin], ...]} de 15 en 15 minutos.';

alter table public.sedes
  add column horario jsonb not null default
    '{"1":[["08:00","19:00"]],"2":[["08:00","19:00"]],"3":[["08:00","19:00"]],"4":[["08:00","19:00"]],"5":[["08:00","19:00"]],"6":[["08:00","19:00"]],"7":[]}'::jsonb
    check (privado.horario_valido(horario));
comment on column public.sedes.horario is 'Horario de atención semanal. Ver privado.horario_valido.';

alter table public.profesionales
  add column horario jsonb check (privado.horario_valido(horario));
comment on column public.profesionales.horario is 'Horario propio semanal; null = trabaja el horario de la sede.';

-- ---------- Bloqueos ----------

create table public.bloqueos (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null references public.empresas (id),
  profesional_id  uuid not null,
  inicio          timestamptz not null,
  fin             timestamptz not null,
  motivo          text not null check (motivo in ('dia_libre', 'vacaciones', 'diligencia', 'otro')),
  nota            text check (char_length(nota) <= 200),
  activo          boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  created_by      uuid default auth.uid(),
  check (fin > inicio and fin - inicio <= interval '62 days'),
  foreign key (profesional_id, empresa_id) references public.profesionales (id, empresa_id)
);
create index bloqueos_empresa_idx on public.bloqueos (empresa_id, profesional_id, inicio) where activo;
comment on table public.bloqueos is
  'Tiempo en que un profesional no atiende (día libre, vacaciones...). Se anulan, no se borran.';

create trigger fijar_updated_at before update on public.bloqueos
  for each row execute function privado.fijar_updated_at();
create trigger proteger_empresa_id before update on public.bloqueos
  for each row execute function privado.proteger_empresa_id();
create trigger auditar after insert or update or delete on public.bloqueos
  for each row execute function privado.registrar_auditoria();

revoke all on public.bloqueos from anon, authenticated;
grant select, insert on public.bloqueos to authenticated;
grant update (activo) on public.bloqueos to authenticated;  -- solo se anulan; para cambiar uno, se crea otro

alter table public.bloqueos enable row level security;

-- Ven: dueño, administrador y cajero (agendan); el profesional, solo los suyos.
create policy bloqueos_select on public.bloqueos for select to authenticated
  using (
    privado.tiene_rol(empresa_id, '{dueno,administrador,cajero}')
    or (privado.tiene_rol(empresa_id, '{profesional}') and exists (
      select 1 from public.profesionales p
      where p.id = profesional_id and privado.es_mi_profesional(p.miembro_id)))
  );
create policy bloqueos_insert on public.bloqueos for insert to authenticated
  with check (privado.tiene_rol(empresa_id, '{dueno,administrador}') and privado.empresa_operativa(empresa_id));
create policy bloqueos_update on public.bloqueos for update to authenticated
  using (privado.tiene_rol(empresa_id, '{dueno,administrador}') and privado.empresa_operativa(empresa_id))
  with check (privado.tiene_rol(empresa_id, '{dueno,administrador}') and privado.empresa_operativa(empresa_id));
