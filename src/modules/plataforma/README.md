# Módulo Plataforma (super-admin)

Panel del dueño de la plataforma (`/admin`): ver los negocios, crear uno nuevo con su sede e invitar a su
dueño por correo, y suspender o reactivar negocios. Solo entra quien está en la tabla `super_admins`
(se agrega a mano por SQL, nunca desde la app).

## Tablas

| Tabla | Uso aquí |
|---|---|
| `empresas` | El negocio: nombre, `slug` (su enlace), tipo, ciudad, plan, `estado` (activa, suspendida, baja) |
| `sedes` | Se crea la sede principal junto con el negocio |
| `miembros` | El dueño (creado por super-admin: nace aceptado) |
| `planes` | Plan del negocio (límites como `profesionales`) |

Función de base: `public.crear_empresa(...)` crea empresa + sede + dueño en una sola transacción y
verifica que quien llama sea super-admin (migración `20261129000300_alta_de_negocios.sql`).

## Flujo de "crear negocio" (`actions.ts → crearNegocio`)

1. `exigirSuperAdmin()`.
2. Valida el formulario (`esquemaNegocio`) y que el `slug` no esté usado.
3. Invita al dueño por correo (llave secreta). Si ya tiene cuenta activa, solo lo vincula.
4. `crear_empresa` con el cliente del usuario (RLS aplica).
5. Si algo falla después de invitar, se descarta la cuenta nueva (`descartarInvitacion`).
6. Queda rastro en `auditoria` por usar la llave secreta.

## Archivos

```
schema.ts                         esquemaNegocio, esquemaCambioEstado, TIPOS_NEGOCIO
queries.ts                        listarNegocios, listarPlanesActivos
actions.ts                        crearNegocio, cambiarEstadoNegocio
components/formulario-negocio.tsx
components/boton-estado.tsx       Suspender / reactivar
```

Páginas: `src/app/admin/page.tsx`, `src/app/admin/negocios/nuevo/page.tsx`.
Ayudas de invitación compartidas con Equipo: `src/lib/auth/invitaciones.ts`.

## Trampas

- La llave secreta (`SUPABASE_SECRET_KEY`) se crea solo en `lib/supabase/admin.ts` (vía `lib/auth/invitaciones.ts`)
  y se usa en las acciones de invitar de Plataforma y en los pasos de `equipo/invitar.ts`. Se salta RLS: la acción
  que la usa debe revisar el permiso primero.
- Un negocio suspendido queda en solo lectura para todos sus usuarios.
