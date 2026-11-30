# CLAUDE.md

@AGENTS.md

## Qué es

SaaS multiempresa para negocios que trabajan con citas (agenda, caja, inventario, pago a profesionales).
Piloto: una barbería de Neiva, Colombia. Nombre comercial pendiente (se cambia en `src/lib/marca.ts`).

- Especificación: https://claude.ai/artifact/NAmbsQxQjFfrLzFawE9cfc
- Plan de construcción: https://claude.ai/artifact/VV3ysnfXXxaB6pMd73paJQ

El producto es **genérico por dentro**: en código, tablas y textos usa `empresa` (el negocio cliente),
`sede`, `profesional` (nunca "barbero"), `servicio`, `cliente`. Lo específico de barbería va como
configuración o datos, no en el modelo.

## Stack

Next.js 16 (App Router, TypeScript estricto) · Supabase (PostgreSQL + Auth + RLS) · Tailwind v4 +
componentes estilo shadcn/ui · Zod · Vitest · pgTAP · Vercel · GitHub Actions.

Next.js 16 cambió APIs: `middleware` ahora es `src/proxy.ts`, `params`/`searchParams` son promesas.
Antes de usar una API de Next que no conozcas, lee `node_modules/next/dist/docs/`.

## Comandos

```bash
npm run dev            # app en http://localhost:3000
npm run verificar      # lint + tipos + pruebas unitarias (córrelo antes de cada commit)
npm run db:start       # Supabase local (Docker)
npm run db:reset       # reaplica migraciones + seed.sql
npm run db:test        # pruebas pgTAP (RLS, roles, auditoría)
npm run db:tipos       # regenera src/lib/supabase/database.types.ts
npx supabase migration new <nombre>   # nueva migración
```

## Reglas que nunca se rompen

1. **Toda tabla de negocio** tiene `id uuid`, `empresa_id`, `created_at`, `updated_at`, `created_by`
   (y `sede_id` cuando aplique), **RLS activado**, una política por operación, índice que empieza por
   `empresa_id`, trigger de `updated_at`, trigger de auditoría y prueba pgTAP de aislamiento.
   Usa el skill `migracion-supabase`.
2. **Empresa y rol se leen de la base de datos** (`miembros`), nunca de un valor que mande el navegador.
   Las páginas privadas empiezan con `exigirUsuario()` / `exigirMembresia(slug)` de `src/lib/auth/sesion.ts`.
3. **Toda entrada se valida con Zod en el servidor** (Server Actions / Route Handlers). Nada de lógica
   crítica en componentes cliente.
4. **Dinero en `bigint` de pesos colombianos**, sin decimales, nunca `float`. Formato con `formatearCOP`.
5. **No se borra**: caja, inventario y miembros se anulan o desactivan con motivo. `authenticated` no
   tiene permiso DELETE.
6. **Secretos solo en variables de entorno.** La llave secreta de Supabase (`SUPABASE_SECRET_KEY`) jamás
   en el cliente ni con prefijo `NEXT_PUBLIC_`. CI falla si aparece en el paquete del navegador.
7. **Permisos en dos lugares sincronizados**: `src/lib/auth/permisos.ts` (UI) y las políticas RLS
   (seguridad real). Si cambias uno, cambia el otro y sus pruebas en el mismo PR.
8. **Textos en español de Colombia**, cortos y directos ("Cobrar", "Nueva cita"). Errores que dicen
   qué pasó y qué hacer, sin revelar si un correo existe.
9. **Nunca** desactives RLS, uses `security definer` sin `set search_path = ''`, ni armes SQL con texto.

## Estructura

```
src/
  app/                 rutas (ingresar, panel/[empresa], admin)
  modules/<modulo>/    actions.ts · queries.ts · schema.ts · components/ · README.md   ← un módulo de negocio
  lib/                 supabase/ (clientes y tipos), auth/ (sesión y permisos), env, formato
  components/ui/       componentes base (button, input, label)
  proxy.ts             refresca sesión y redirige rutas privadas (no es la autorización real)
supabase/
  migrations/          SQL versionado; se aplica solo por CI en staging/producción
  tests/database/      pruebas pgTAP
  seed.sql             datos de prueba locales (nunca en producción)
tests/unit/            Vitest
.claude/skills/        procedimientos: nuevo-modulo, migracion-supabase, prueba-aislamiento,
                       ui-minimalista, frontend-design
.claude/agents/        revisor-seguridad
```

Guía para quien viene de PHP MVC y patrón de 4 pasos de las acciones: `docs/arquitectura.md`.
Antes de tocar un módulo, lee su `README.md`; al cambiar reglas, tablas o archivos, actualízalo.
Ayudas de acciones: `src/lib/acciones.ts` (`exigirPermiso`, `listo`) y `src/lib/formularios.ts`
(`leerFormulario`, `conError`).

Funciones de autorización SQL en el esquema `privado` (no expuesto por la API):
`privado.auth_empresas()`, `privado.tiene_rol(empresa, roles[])`, `privado.empresa_operativa(empresa)`,
`privado.es_super_admin()`. Auditoría: `privado.registrar_auditoria()`.

## Roles

`dueno` · `administrador` · `cajero` · `profesional` por empresa, y super-admin de plataforma
(tabla `super_admins`, solo por SQL). Empresa `suspendida` = solo lectura.

## Definición de terminado

- `npm run verificar` y `npm run db:test` pasan.
- Tabla nueva: prueba de aislamiento entre empresas y por rol escrita (skill `prueba-aislamiento`).
- Auditoría conectada a las tablas sensibles.
- Pantallas revisadas en tamaño celular (skill `ui-minimalista`).
- Revisado por el subagente `revisor-seguridad` y sin hallazgos críticos abiertos.

## Flujo de trabajo

Una rama y un PR pequeño por tarea; nunca push directo a `main`; merge solo con CI verde y
aprobación de Diego. Diego prefiere ejecutar él mismo los comandos de infraestructura: dáselos paso a
paso en lugar de correrlos contra sus cuentas.
