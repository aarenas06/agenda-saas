# Módulo Horarios (Fase 2 · base de la Agenda)

Cuándo atiende el negocio y cuándo trabaja cada profesional. La Agenda y la reserva en línea usan esto
para saber qué horas ofrecer.

- **Horario de atención de la sede**: en la pantalla **Sede**.
- **Horario de cada profesional**: Equipo → abrir el profesional → **Horario y días libres**
  (`/panel/<negocio>/equipo/<id>`). "Igual al de la sede" o uno propio.
- **Bloqueos**: días libres, vacaciones o unas horas en que un profesional no atiende.

## Datos (migración `20261201000100_horarios.sql`)

| Dónde | Qué guarda |
|---|---|
| `sedes.horario` (jsonb) | Horario semanal de atención |
| `profesionales.horario` (jsonb) | Horario propio; `null` = trabaja el de la sede |
| `bloqueos` | `profesional_id`, `inicio`, `fin` (timestamptz), `motivo`, `nota`, `activo` |

Formato del horario (igual en la base y en `src/lib/horario.ts`):

```json
{ "1": [["09:00","12:00"], ["14:00","19:00"]], "2": [...], ..., "7": [] }
```

`1` = lunes … `7` = domingo. Lista vacía = no trabaja. Horas de 15 en 15 minutos, hasta 3 tramos por día.
El almuerzo de todos los días es el hueco entre tramos; un almuerzo puntual es un bloqueo.
La base lo valida con `privado.horario_valido` (CHECK): un horario mal formado no se guarda, ni por la API.

## Permisos

| Rol | Ve | Cambia |
|---|---|---|
| Dueño, administrador | Todo | Horarios y bloqueos |
| Cajero | Bloqueos (para agendar) | No |
| Profesional | Solo sus bloqueos y su horario | No |

Pruebas de base: `supabase/tests/database/090_horarios.test.sql`.

## Reglas

- Hora de Colombia (`America/Bogota`, siempre UTC-5, sin horario de verano). Los bloqueos se guardan con `-05:00`.
- Un bloqueo **no se edita**: se quita (`activo = false`) y se crea otro. Solo se permite actualizar `activo`.
- Un bloqueo dura máximo 62 días y no puede empezar en el pasado.
- La nota del bloqueo la ve recepción: el formulario avisa que no se escriban datos de salud.

## Archivos

```
src/lib/horario.ts                          Tipos, DIAS, HORAS, horaLegible, esquemaHorario, horarioDesdeFormulario
schema.ts                                   esquemaBloqueo (fechas → hora de Colombia), MOTIVOS_BLOQUEO
queries.ts                                  obtenerHorarioSede, obtenerHorarioProfesional (con bloqueos próximos)
actions.ts                                  guardarHorarioSede, guardarHorarioProfesional, crearBloqueo, anularBloqueo
components/editor-horario.tsx               Editor de los 7 días (con "Agregar almuerzo" y "Copiar a lunes–sábado")
components/formulario-horario-sede.tsx      En la pantalla Sede
components/formulario-horario-profesional.tsx  "Igual a la sede" o propio
components/bloqueos.tsx                     Lista y formulario de bloqueos
components/horario-profesional-vista.tsx    Pantalla del profesional
```

Página: `src/app/panel/[empresa]/equipo/[profesional]/page.tsx`. Pruebas: `tests/unit/horarios.test.ts`.

## Trampas

- Formularios con estado propio (este editor) se envían con `enviarSinReiniciar` (`components/ui/formulario.tsx`):
  con `<form action>` React vuelve los campos a su valor inicial después de enviar.
