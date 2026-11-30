-- =============================================================================
-- Fase 1 · Alta de negocios desde el panel de plataforma
--
-- Dos funciones que el panel de super-admin llama por la API (por eso viven en
-- `public` y no en `privado`, que la API no expone):
--
--   * public.crear_empresa(...)      crea empresa + sede principal + dueño en
--                                    una sola transacción. SECURITY INVOKER:
--                                    corre con los permisos del usuario, así
--                                    que RLS sigue aplicando.
--   * public.usuario_por_correo(...) busca el id de un usuario de auth por su
--                                    correo. Solo la puede ejecutar service_role
--                                    (servidor), nunca un usuario ni anon.
-- =============================================================================

create or replace function public.crear_empresa(
  p_nombre          text,
  p_slug            text,
  p_tipo_negocio    text,
  p_ciudad          text,
  p_celular         text,
  p_documento       text,
  p_plan_id         uuid,
  p_sede_nombre     text,
  p_sede_direccion  text,
  p_dueno_id        uuid
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_empresa uuid;
begin
  -- RLS ya lo impide, pero un error claro es mejor que un "violates row-level security".
  if not privado.es_super_admin() then
    raise exception 'Solo el administrador de la plataforma crea negocios' using errcode = '42501';
  end if;

  insert into public.empresas (nombre, slug, tipo_negocio, ciudad, celular, documento, plan_id)
  values (p_nombre, p_slug, p_tipo_negocio, coalesce(p_ciudad, 'Neiva'), p_celular, p_documento, p_plan_id)
  returning id into v_empresa;

  insert into public.sedes (empresa_id, nombre, direccion, ciudad)
  values (v_empresa, coalesce(p_sede_nombre, 'Principal'), p_sede_direccion, coalesce(p_ciudad, 'Neiva'));

  -- El dueño ve todas las sedes (sede_id null).
  insert into public.miembros (empresa_id, usuario_id, rol, sede_id)
  values (v_empresa, p_dueno_id, 'dueno', null);

  return v_empresa;
end;
$$;
comment on function public.crear_empresa is
  'Crea un negocio con su sede principal y su dueño. Solo super-admin (RLS + verificación explícita).';

revoke all on function public.crear_empresa(text, text, text, text, text, text, uuid, text, text, uuid)
  from public, anon;
grant execute on function public.crear_empresa(text, text, text, text, text, text, uuid, text, text, uuid)
  to authenticated;

-- SECURITY DEFINER porque service_role no tiene permisos sobre auth.users.
-- No se expone a usuarios: revelaría qué correos tienen cuenta.
create or replace function public.usuario_por_correo(p_correo text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select u.id from auth.users u where lower(u.email) = lower(trim(p_correo)) limit 1;
$$;
comment on function public.usuario_por_correo is
  'Id del usuario con ese correo, o null. Solo service_role (servidor del panel de plataforma).';

revoke all on function public.usuario_por_correo(text) from public, anon, authenticated;
grant execute on function public.usuario_por_correo(text) to service_role;
