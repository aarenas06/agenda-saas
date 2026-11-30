# Módulo Invitaciones

La persona invitada acepta o rechaza en `/panel` ("Tus negocios"). Mientras no acepte, no entra al
negocio y quien la invitó no ve su nombre real ni su celular.

## Base de datos (migración `20261129000410_invitaciones_pendientes.sql`)

- `public.mis_invitaciones()`: invitaciones pendientes de la persona (negocio y rol).
- `public.responder_invitacion(miembro, aceptar)`: acepta (`aceptado_at = now()`) o rechaza (`activo = false`).
  Solo funciona con invitaciones propias; si no, error `P0002`.
- Nadie puede marcar como aceptada la invitación de otra persona (trigger `proteger_miembro`).

## Archivos

```
actions.ts                          responderInvitacion
components/invitacion-pendiente.tsx Tarjeta con Aceptar / Rechazar
```

Página: `src/app/panel/page.tsx`. Las invitaciones se crean en el módulo Equipo (y Plataforma para dueños).
