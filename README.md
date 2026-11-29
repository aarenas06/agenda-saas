# Agenda SaaS (nombre comercial pendiente)

SaaS multiempresa para negocios que trabajan con citas: agenda, caja, inventario y pago a profesionales.
Piloto con una barbería de Neiva. Reglas del proyecto para Claude Code en [CLAUDE.md](CLAUDE.md).

**Estado: Fase 0 (cimientos).** Incluye base de datos multiempresa con RLS y auditoría, roles,
ingreso con correo y contraseña, selección de negocio, panel mínimo de plataforma, PWA y CI.

## Requisitos

- Node.js 22 o superior
- Docker Desktop (para Supabase local)
- Git

## Arrancar en tu computador (paso a paso)

```bash
# 1. Clonar e instalar
git clone https://github.com/aarenas06/agenda-saas.git
cd agenda-saas
npm install

# 2. Levantar Supabase local (la primera vez descarga imágenes, tarda unos minutos)
npm run db:start

# 3. Ver las llaves locales
npx supabase status
#    Copia "API URL" y "Publishable key"

# 4. Variables de entorno
cp .env.example .env.local
#    Abre .env.local y pega NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

# 5. Correr las pruebas de la base de datos
npm run db:test

# 6. Correr la app
npm run dev
#    Abre http://localhost:3000 y entra con dueno@demo.local / Demo12345
```

Usuarios de prueba (todos con contraseña `Demo12345`, solo en local):

| Correo | Rol |
|---|---|
| super@demo.local | Super-admin de la plataforma |
| dueno@demo.local | Dueño de Barbería Demo |
| admin@demo.local | Administrador de Barbería Demo |
| cajero@demo.local | Cajero de Barbería Demo |
| profesional@demo.local | Profesional de Barbería Demo |
| otra@demo.local | Dueña de Salón Otra Empresa (para probar aislamiento) |

Para ver el celular: abre `http://<ip-de-tu-computador>:3000` desde el teléfono en la misma red wifi.

## Comandos

| Comando | Qué hace |
|---|---|
| `npm run dev` | App en modo desarrollo |
| `npm run verificar` | Lint + tipos + pruebas unitarias |
| `npm run build` | Compilación de producción |
| `npm run db:start` / `db:stop` | Encender / apagar Supabase local |
| `npm run db:reset` | Borrar la base local y reaplicar migraciones + datos de prueba |
| `npm run db:test` | Pruebas pgTAP de RLS, roles y auditoría |
| `npm run db:tipos` | Regenerar tipos TypeScript desde la base local |

## Configurar las cuentas (cuando estés listo)

### Supabase

1. Crea cuenta en https://supabase.com y dos proyectos: `agenda-staging` y `agenda-produccion`
   (región: la más cercana disponible, ej. São Paulo o East US). Guarda la contraseña de la base en tu gestor de contraseñas.
2. En cada proyecto: **Authentication > Sign In / Providers**: desactiva "Allow new users to sign up"
   (los usuarios se crean por invitación). **Authentication > Policies (Passwords)**: mínimo 10 caracteres,
   letras y números, y activa la protección contra contraseñas filtradas (plan Pro).
3. **Authentication > URL Configuration**: Site URL = la URL de Vercel del entorno (staging o producción).
4. Aplicar migraciones a staging desde tu computador (más adelante lo hará CI):
   ```bash
   npx supabase login
   npx supabase link --project-ref <ref-de-staging>
   npx supabase db push
   ```
5. Crear tu usuario super-admin: en **Authentication > Users > Add user** crea tu usuario con correo
   y contraseña. Luego en **SQL Editor**:
   ```sql
   insert into public.super_admins (usuario_id)
   select id from auth.users where email = 'tu-correo@ejemplo.com';
   ```
6. Crear el negocio piloto (SQL Editor, mientras llega el panel de plataforma):
   ```sql
   -- 1) Crea el usuario del dueño en Authentication > Users, luego:
   with e as (
     insert into public.empresas (nombre, slug, tipo_negocio, ciudad)
     values ('Nombre de la barbería', 'nombre-de-la-barberia', 'barberia', 'Neiva')
     returning id
   ), s as (
     insert into public.sedes (empresa_id, nombre) select id, 'Principal' from e returning empresa_id
   )
   insert into public.miembros (empresa_id, usuario_id, rol)
   select s.empresa_id, u.id, 'dueno' from s, auth.users u where u.email = 'correo-del-dueno@ejemplo.com';
   ```

### Vercel

1. Crea cuenta en https://vercel.com con tu GitHub e importa el repositorio `agenda-saas`.
2. En **Settings > Environment Variables** agrega:
   - `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` de **staging** para *Preview*.
   - Las mismas de **producción** para *Production*.
   - (Aún no hace falta `SUPABASE_SECRET_KEY`.)
3. Cada pull request tendrá su vista previa; `main` es producción.

### GitHub

1. **Settings > Branches**: protege `main` (exigir PR y que pasen los checks "App" y "Base de datos").
2. **Settings > Code security**: activa Dependabot alerts, Secret scanning y Push protection.

## Seguridad

- RLS en todas las tablas; empresa y rol siempre se leen de la base (`miembros`).
- Auditoría inmutable de cambios (quién, qué, antes/después, IP).
- Validación con Zod en el servidor; encabezados de seguridad (CSP, HSTS, X-Frame-Options).
- CI falla si una llave secreta aparece en el código del navegador.

Pendiente para fases siguientes: MFA obligatoria para dueños y super-admin, límite de intentos de ingreso
por IP en la app, invitaciones por correo, recuperación de contraseña, Sentry.
