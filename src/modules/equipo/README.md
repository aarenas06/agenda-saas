# Módulo Equipo

Quién trabaja en el negocio. Dos listas en una pantalla (`/panel/<negocio>/equipo`):

- **Profesionales**: las columnas de la agenda (nombre y celular). Pueden existir **sin cuenta**.
- **Personas con acceso**: cuentas que entran a la app con un rol (dueño, administrador, cajero, profesional).

Un profesional "con acceso" es una fila de `profesionales` enlazada a una de `miembros` (`miembro_id`).

## Tablas

| Tabla | Qué guarda | Migración |
|---|---|---|
| `profesionales` | Nombre, celular, sede, `miembro_id` (cuenta, opcional), `activo` | `20261129000400_profesionales.sql` |
| `miembros` | Persona + negocio + rol. `aceptado_at` null = invitación pendiente; `nombre_invitacion` = nombre que escribió quien invitó | `20261129000100_*`, `…0400`, `…0410` |
| `perfiles` | Nombre y celular de cada cuenta (solo los ven dueño y administrador) | Fase 0 |

## Permisos

| Rol | Ve | Cambia |
|---|---|---|
| Dueño | Todo | Profesionales y cuentas, menos otros dueños |
| Administrador | Todo | Profesionales; invita y cambia cajeros y profesionales |
| Cajero | Profesionales (para cobrar) | Nada (no entra a esta pantalla) |
| Profesional | Solo su propia ficha | Nada (no entra a esta pantalla) |

En código: `profesionales.ver` y `profesionales.gestionar` en `src/lib/auth/permisos.ts`; `puedeAsignarRol` en `schema.ts`.
La seguridad real está en las políticas RLS; se prueban en `supabase/tests/database/050_*` y `060_*`.

## Reglas (las aplica la base de datos)

- **Límite del plan**: no se pasa de `planes.limites.profesionales` activos (trigger `validar_profesional`, error `P0001`).
- **Nombre único** entre los activos del negocio (error `23505`).
- **Invitación pendiente**: toda membresía creada por un dueño o administrador nace con `aceptado_at` null.
  No da acceso ni muestra el perfil hasta que la persona acepta en `/panel` (`responder_invitacion`).
- **Siempre un dueño** aceptado y activo (error `23514`).
- **No se borra**: profesionales y cuentas se desactivan (`activo = false`) y se pueden reactivar.
- Al cambiar el rol de un profesional a otro rol, su ficha queda sin cuenta (trigger `desenlazar_profesional`).
- Máximo **20 invitaciones por negocio al día** (`invitar.ts`, cuenta en `auditoria`).
- Una invitación rechazada no se puede revivir.

## Invitar (paso a paso, en `actions.ts → invitarMiembro`)

1. Permiso y validación del formulario.
2. `revisarLimiteDiario`: máximo 20 al día.
3. `obtenerCuenta`: usa la cuenta que ya existe o manda correo para crearla.
4. `yaEstaEnElEquipo`: evita invitar dos veces.
5. `crearMembresia`: membresía pendiente (si falla y la cuenta era nueva, la descarta).
6. `enlazarProfesional`: solo al "Darle acceso" a un profesional existente.
7. `auditarUsoDeLlave`: queda rastro por usar la llave secreta.

El mensaje final es el mismo tenga o no cuenta la persona, para no revelar qué correos existen.

## Archivos

```
schema.ts                       Validaciones (Zod), CAMPOS_*, puedeAsignarRol
queries.ts                      obtenerEquipo (profesionales + cuentas + límite), obtenerSedePrincipal
actions.ts                      "use server": crear/editar/activar profesional; invitar, cambiar rol, quitar acceso
invitar.ts                      Pasos de invitar (server-only, NO públicos: no revisan permiso)
components/equipo-vista.tsx     Pantalla: encabezado, listas y qué panel lateral está abierto
components/lista-profesionales.tsx
components/lista-cuentas.tsx
components/formulario-profesional.tsx
components/formulario-invitacion.tsx
components/formulario-rol.tsx
components/piezas.tsx           Inicial (círculo), BotonEstado (desactivar/reactivar)
```

Página: `src/app/panel/[empresa]/equipo/page.tsx`. Pruebas: `tests/unit/equipo.test.ts`.

## Trampas

- Nunca exportes desde `actions.ts` una función que no empiece con `exigirPermiso`: sería una URL pública.
- El nombre de una cuenta pendiente es `nombre_invitacion`, no el perfil real (que aún no es visible).
- El cajero puede leer el celular de los profesionales por API (decisión hasta la Agenda de la Fase 2).
