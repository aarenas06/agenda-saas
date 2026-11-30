-- =============================================================================
-- Datos de prueba SOLO para desarrollo local (`npx supabase db reset`).
-- Nunca se aplica en producción.
--
-- Usuarios (contraseña para todos: Demo12345):
--   super@demo.local        super-admin de la plataforma
--   dueno@demo.local        dueño de "Barbería Demo"
--   admin@demo.local        administrador de "Barbería Demo"
--   cajero@demo.local       cajero de "Barbería Demo"
--   profesional@demo.local  profesional de "Barbería Demo"
--   otra@demo.local         dueña de "Salón Otra Empresa" (para probar aislamiento)
-- =============================================================================

do $$
declare
  u record;
begin
  for u in
    select * from (values
      ('00000000-0000-4000-8000-000000000001'::uuid, 'super@demo.local',       'Diego (super-admin)'),
      ('00000000-0000-4000-8000-000000000002'::uuid, 'dueno@demo.local',       'Dueño Demo'),
      ('00000000-0000-4000-8000-000000000003'::uuid, 'admin@demo.local',       'Administradora Demo'),
      ('00000000-0000-4000-8000-000000000004'::uuid, 'cajero@demo.local',      'Cajero Demo'),
      ('00000000-0000-4000-8000-000000000005'::uuid, 'profesional@demo.local', 'Profesional Demo'),
      ('00000000-0000-4000-8000-000000000006'::uuid, 'otra@demo.local',        'Dueña Otra Empresa')
    ) as t(id, email, nombre)
  loop
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change
    ) values (
      '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
      extensions.crypt('Demo12345', extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}', jsonb_build_object('nombre_completo', u.nombre),
      now(), now(), '', '', '', ''
    );
    insert into auth.identities (id, provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (
      gen_random_uuid(), u.id::text, u.id,
      jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
      'email', now(), now(), now()
    );
  end loop;
end;
$$;

insert into public.super_admins (usuario_id) values ('00000000-0000-4000-8000-000000000001');

insert into public.planes (id, codigo, nombre, limites) values
  ('00000000-0000-4000-9000-000000000001', 'piloto', 'Piloto',
   '{"profesionales": 6, "sedes": 1, "mensajes_mes": 0}');

insert into public.empresas (id, nombre, slug, tipo_negocio, ciudad, plan_id) values
  ('00000000-0000-4000-a000-000000000001', 'Barbería Demo', 'barberia-demo', 'barberia', 'Neiva',
   '00000000-0000-4000-9000-000000000001'),
  ('00000000-0000-4000-a000-000000000002', 'Salón Otra Empresa', 'salon-otra-empresa', 'salon_belleza', 'Neiva',
   '00000000-0000-4000-9000-000000000001');

insert into public.sedes (id, empresa_id, nombre, direccion) values
  ('00000000-0000-4000-b000-000000000001', '00000000-0000-4000-a000-000000000001', 'Principal', 'Calle 10 # 5-20'),
  ('00000000-0000-4000-b000-000000000002', '00000000-0000-4000-a000-000000000002', 'Principal', 'Carrera 7 # 12-40');

insert into public.miembros (empresa_id, usuario_id, rol, sede_id) values
  ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-8000-000000000002', 'dueno', null),
  ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-8000-000000000003', 'administrador', null),
  ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-8000-000000000004', 'cajero',
   '00000000-0000-4000-b000-000000000001'),
  ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-8000-000000000005', 'profesional',
   '00000000-0000-4000-b000-000000000001'),
  ('00000000-0000-4000-a000-000000000002', '00000000-0000-4000-8000-000000000006', 'dueno', null);

-- Profesionales de Barbería Demo: Andrés tiene cuenta (profesional@demo.local); Camilo y Johan no.
insert into public.profesionales (empresa_id, sede_id, nombre, celular, miembro_id) values
  ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-b000-000000000001', 'Andrés', '3104567890',
   (select id from public.miembros where usuario_id = '00000000-0000-4000-8000-000000000005')),
  ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-b000-000000000001', 'Camilo', '3156781234', null),
  ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-b000-000000000001', 'Johan', null, null),
  ('00000000-0000-4000-a000-000000000002', '00000000-0000-4000-b000-000000000002', 'Valentina', '3001112233', null);

-- Servicios de Barbería Demo (precios del prototipo). Todos los hacen Andrés, Camilo y Johan;
-- Andrés cobra más el corte (precio propio). El salón tiene uno, para probar el aislamiento.
insert into public.servicios (id, empresa_id, nombre, duracion_min, precio) values
  ('00000000-0000-4000-a100-000000000001', '00000000-0000-4000-a000-000000000001', 'Corte', 30, 25000),
  ('00000000-0000-4000-a100-000000000002', '00000000-0000-4000-a000-000000000001', 'Barba', 20, 15000),
  ('00000000-0000-4000-a100-000000000003', '00000000-0000-4000-a000-000000000001', 'Corte + barba', 45, 35000),
  ('00000000-0000-4000-a100-000000000004', '00000000-0000-4000-a000-000000000001', 'Cejas', 10, 8000),
  ('00000000-0000-4000-a100-000000000005', '00000000-0000-4000-a000-000000000002', 'Manicure', 40, 20000);

insert into public.servicios_profesionales (empresa_id, servicio_id, profesional_id, precio)
select s.empresa_id, s.id, p.id,
       case when p.nombre = 'Andrés' and s.nombre = 'Corte' then 30000 end
from public.servicios s
join public.profesionales p on p.empresa_id = s.empresa_id;

-- Clientes de Barbería Demo, cada uno con su autorización (la base no deja crear uno sin ella).
with nuevos as (
  insert into public.clientes (empresa_id, nombre, celular, nota, profesional_preferido_id) values
    ('00000000-0000-4000-a000-000000000001', 'Juan Pérez', '3001234567', 'Degradado bajo, número 1',
     (select id from public.profesionales where nombre = 'Andrés')),
    ('00000000-0000-4000-a000-000000000001', 'Carlos Gómez', '3109876543', null, null),
    ('00000000-0000-4000-a000-000000000001', 'Miguel Torres', null, 'Solo barba', null),
    ('00000000-0000-4000-a000-000000000002', 'Laura Ríos', '3205551234', null, null)
  returning id, empresa_id
)
insert into public.autorizaciones_datos (empresa_id, cliente_id, otorgada, medio, version, texto)
select empresa_id, id, true, 'presencial', 'seed',
       'Autorización de prueba del seed local: el cliente aceptó el tratamiento de sus datos.'
from nuevos;

-- Horarios: Johan trabaja con almuerzo de 12 a 2 y no trabaja el sábado; Camilo tiene un día libre mañana.
update public.profesionales
   set horario = '{"1":[["09:00","12:00"],["14:00","19:00"]],"2":[["09:00","12:00"],["14:00","19:00"]],"3":[["09:00","12:00"],["14:00","19:00"]],"4":[["09:00","12:00"],["14:00","19:00"]],"5":[["09:00","12:00"],["14:00","19:00"]],"6":[],"7":[]}'
 where nombre = 'Johan';

insert into public.bloqueos (empresa_id, profesional_id, inicio, fin, motivo, nota)
select empresa_id, id,
       (current_date + 1)::timestamp at time zone 'America/Bogota',
       (current_date + 2)::timestamp at time zone 'America/Bogota',
       'dia_libre', 'Diligencia personal'
from public.profesionales where nombre = 'Camilo';

-- Citas de ejemplo de hoy y mañana en Barbería Demo. Si una hora no está disponible
-- (domingo, almuerzo, día libre), esa cita simplemente no se crea.
do $$
declare
  v_empresa uuid := '00000000-0000-4000-a000-000000000001';
  v_cita record;
begin
  for v_cita in
    select p.id as profesional, s.id as servicio, c.id as cliente, x.dia, x.hora, x.estado
      from (values
        ('Andrés', 'Corte', 'Juan Pérez', 0, '09:00', 'atendida'),
        ('Andrés', 'Corte + barba', null, 0, '10:30', 'reservada'),
        ('Andrés', 'Corte', 'Carlos Gómez', 0, '14:00', 'reservada'),
        ('Camilo', 'Barba', 'Miguel Torres', 0, '09:30', 'reservada'),
        ('Camilo', 'Corte', null, 0, '11:00', 'reservada'),
        ('Johan', 'Corte + barba', null, 0, '10:00', 'reservada'),
        ('Johan', 'Cejas', 'Juan Pérez', 0, '15:00', 'reservada'),
        ('Andrés', 'Corte', 'Miguel Torres', 1, '10:00', 'reservada'),
        ('Johan', 'Corte', null, 1, '16:00', 'reservada')
      ) as x(profesional, servicio, cliente, dia, hora, estado)
      join public.profesionales p on p.nombre = x.profesional and p.empresa_id = v_empresa
      join public.servicios s on s.nombre = x.servicio and s.empresa_id = v_empresa
      left join public.clientes c on c.nombre = x.cliente and c.empresa_id = v_empresa
  loop
    begin
      insert into public.citas (empresa_id, profesional_id, servicio_id, cliente_id, inicio, estado)
      values (v_empresa, v_cita.profesional, v_cita.servicio, v_cita.cliente,
              ((current_date + v_cita.dia) + v_cita.hora::time) at time zone 'America/Bogota',
              case when v_cita.estado = 'atendida' then 'en_curso' else 'reservada' end);
      if v_cita.estado = 'atendida' then
        update public.citas set estado = 'atendida'
         where profesional_id = v_cita.profesional
           and inicio = ((current_date + v_cita.dia) + v_cita.hora::time) at time zone 'America/Bogota';
      end if;
    exception when others then
      null; -- hora no disponible ese día: se omite
    end;
  end loop;
end;
$$;
