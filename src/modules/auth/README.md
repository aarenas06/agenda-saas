# Módulo Auth (ingresar y cuentas)

Entrar, salir y activar una cuenta invitada. Lo maneja Supabase Auth; aquí solo están las pantallas y
las reglas propias.

## Rutas

| Ruta | Qué hace |
|---|---|
| `/ingresar` | Correo y contraseña (`ingresar`) |
| `/auth/confirmar` | Botón "Activar mi cuenta" del correo de invitación (`confirmarEnlace`) |
| `/cuenta/contrasena` | Crear la contraseña después de activar (`definirContrasena`) |

## Reglas

- **Invitación por botón, no por enlace directo**: el correo lleva a `/auth/confirmar`, y la sesión se abre
  solo al pulsar el botón (POST). Así un antivirus que abre los enlaces no gasta la invitación.
- Solo se aceptan enlaces de tipo `invite`. Si ya hay una sesión abierta, no se cambia por otra.
- **Crear contraseña** solo dentro de los 15 minutos siguientes a entrar por el enlace del correo
  (`reglas.ts → puedeCrearContrasena`, revisa el `amr` del token). No sirve para cambiar la contraseña de
  una sesión normal sin saber la actual.
- Los errores no dicen si un correo existe.

## Archivos

```
schema.ts         Validaciones de ingreso, confirmación y contraseña
reglas.ts         puedeCrearContrasena (regla pura, con pruebas)
actions.ts        ingresar, salir, confirmarEnlace, definirContrasena
components/       formulario-ingreso, formulario-confirmacion, formulario-contrasena
```

Sesión y membresías: `src/lib/auth/sesion.ts` (`exigirUsuario`, `exigirMembresia`, `exigirSuperAdmin`).
Plantilla del correo: `supabase/templates/invitacion.html`.
