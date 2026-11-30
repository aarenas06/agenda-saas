# Módulo Servicios

Catálogo de lo que el negocio vende como servicio (`/panel/<negocio>/servicios`): nombre, precio en pesos y
duración. Un combo (corte + barba) es un servicio más. Cada servicio dice **quién lo hace**, y un profesional
puede tener **precio propio** (el barbero senior cobra más).

## Tablas (migración `20261130000100_servicios.sql`)

| Tabla | Qué guarda |
|---|---|
| `servicios` | `nombre` (único entre los activos, sin importar mayúsculas), `duracion_min` (5 a 480, de 5 en 5), `precio` (bigint, pesos, 0 a 10.000.000), `activo` |
| `servicios_profesionales` | Quién hace cada servicio. `precio` null = cobra el del servicio. `activo` = false cuando se le quita |

Función `public.guardar_servicio(empresa, id, nombre, duracion, precio, profesionales)`: crea o edita el
servicio y fija quién lo hace **en una sola transacción** (o todo o nada). Es `security invoker`: RLS
revisa cada paso con los permisos de quien llama.

## Permisos

| Rol | Ve | Cambia |
|---|---|---|
| Dueño, administrador | Todo (pantalla Servicios) | Sí |
| Cajero | Por API, para cobrar (pantalla en Caja, Fase 3) | No |
| Profesional | Por API, para agendar (pantalla en Agenda, Fase 2) | No |

En código: `servicios.ver` y `servicios.gestionar` en `src/lib/auth/permisos.ts`. Pruebas de base:
`supabase/tests/database/070_servicios.test.sql`.

## Reglas

- **No se borra**: un servicio se desactiva y deja de salir para agendar y cobrar; las ventas pasadas lo conservan.
- Reactivar un servicio cuyo nombre ya usa otro activo falla con `23505`.
- Al quitar a un profesional de un servicio, su asignación queda con `activo = false`.
- Los profesionales **desactivados** conservan sus asignaciones (por si vuelven); el formulario solo muestra los activos.
- Un servicio que nadie hace sale en ámbar: no se podrá agendar.
- El precio se escribe como la gente lo escribe ("25000", "25.000", "$ 25.000"); sin centavos.

## Archivos

```
schema.ts                         precio, esquemaServicio, esquemaAsignaciones, asignacionesDe, DURACIONES
queries.ts                        obtenerServicios (servicios + quién los hace + profesionales activos)
actions.ts                        guardarServicio (crear o editar), cambiarEstadoServicio
components/servicios-vista.tsx    Pantalla: encabezado, lista y paneles laterales
components/lista-servicios.tsx    Lista con precio, duración y quién lo hace
components/formulario-servicio.tsx Formulario con casillas de quién lo hace y precio propio; textoDuracion
```

Página: `src/app/panel/[empresa]/servicios/page.tsx`. Pruebas: `tests/unit/servicios.test.ts`.

## Trampas

- Las casillas "profesionales" llegan varias veces con el mismo nombre: se leen con `asignacionesDe`
  (`formData.getAll`), no con `leerFormulario` (que usa `Object.fromEntries` y se queda con una sola).
- Los profesionales pueden ver por API el precio propio de sus compañeros (necesario para agendar).
