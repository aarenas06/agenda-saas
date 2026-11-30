# Módulo Agenda (Fase 2 · Citas)

Agenda del día por profesional (`/panel/<negocio>/agenda`, con `?dia=AAAA-MM-DD` para otros días), con el
diseño del prototipo: una columna por profesional, bloques de citas por estado, gris rayado donde no trabaja.

- **Nueva cita**: cliente (general, existente o nuevo con su autorización), servicio, quién atiende y una hora
  libre. Tocar un espacio libre de la grilla abre la cita con ese profesional y esa hora.
- **Llegó sin cita**: se atiende ahora; la cita empieza ya en curso.
- **Estados**: Agendada → Llegó (en curso) → Atendida; o No llegó; o Cancelada con motivo. El cobro llega con Caja.

## Datos (migración `20261201000200_citas.sql`)

`citas`: profesional, servicio, cliente (null = "Cliente general"), `inicio`, `fin`, `precio`, `estado`,
`origen` (`panel`, `sin_cita`, `reserva_web`), nota, motivo de cancelación.

**La base garantiza** (aunque se llame directo a la API):

| Regla | Cómo |
|---|---|
| Dos citas activas del mismo profesional no se cruzan, ni con dos personas agendando al mismo segundo | Restricción de exclusión `citas_sin_cruces` (btree_gist) |
| El profesional hace ese servicio, está en su horario y no tiene bloqueo | Trigger `validar_cita` + `privado.esta_disponible` |
| Fin y precio (con el precio propio del profesional) los calcula la base | Trigger; `fin` y `precio` no tienen permiso de escritura |
| Orden de estados; atendida, cancelada y no llegó son finales; cancelar exige motivo | Trigger |
| Nada en el pasado (15 minutos de margen) | Trigger |
| Un usuario de otro negocio siempre recibe "sin permiso" (los errores no revelan horarios ajenos) | Trigger: el permiso se revisa antes de leer nada |

## Permisos

| Rol | Ve | Agenda y cambia estados |
|---|---|---|
| Dueño, administrador, cajero | Todas las citas, con nombre y celular del cliente | Sí |
| Profesional | Solo sus citas, sin datos del cliente ni notas | No (por ahora) |

En código: `agenda.ver`, `agenda.gestionar` en `src/lib/auth/permisos.ts`.
Pruebas de base: `supabase/tests/database/100_citas.test.sql`.

## Archivos

```
disponibilidad.ts               horasLibres y cabe (cálculo puro; lo reusará la reserva en línea)
schema.ts                       esquemaCita (hora de Colombia), esquemaEstado, días (hoy, sumarDias, leerDia)
queries.ts                      obtenerDia (profesionales con su horario y bloqueos, servicios, citas), rangoDelDia
actions.ts                      agendarCita (incluye sin cita), cambiarEstadoCita
components/agenda-vista.tsx     Pantalla: encabezado, días, grilla y paneles
components/grilla-dia.tsx       Grilla por profesional (colores por estado, no trabaja, bloqueos, hora actual)
components/formulario-cita.tsx  Nueva cita con horas libres
components/selector-cliente.tsx Cliente general / buscar / nuevo (reusa Clientes)
components/detalle-cita.tsx     Detalle y cambios de estado
```

Página: `src/app/panel/[empresa]/agenda/page.tsx`. Pruebas: `tests/unit/agenda.test.ts`.

## Trampas

- La hora local es Colombia (UTC-5 fijo). En la grilla todo va en minutos desde la medianoche.
- El aviso de "listo" se da dentro de la acción (no con un efecto): al cambiar el estado, el botón que esperaba
  la respuesta desaparece.
- La reserva en línea (sin sesión) no puede crear citas con `origen = 'reserva_web'` por el panel: tendrá su
  propia función.
