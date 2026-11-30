# Módulo Clientes (datos personales · Ley 1581)

Lista y ficha de cada cliente (`/panel/<negocio>/clientes`): nombre, celular, correo, cumpleaños, barbero
preferido y una nota ("degradado bajo, número 1"). **Ningún cliente se guarda sin su autorización de datos.**

El negocio es el **responsable** de los datos de sus clientes; la plataforma es **encargada**.

## Tablas (migración `20261130000200_clientes.sql`)

| Tabla | Qué guarda |
|---|---|
| `clientes` | Datos del cliente. Celular único entre los activos del negocio. `anonimizado_at` = pidió borrar sus datos |
| `textos_autorizacion` | Texto de la autorización por versión (`{negocio}` = nombre). Solo por migración |
| `autorizaciones_datos` | Prueba de cada autorización: texto exacto aceptado, versión, medio, fecha y quién la registró. **Solo inserción**. `otorgada = false` = la revocó |

Funciones:
- `public.crear_cliente(...)`: crea el cliente **y** su autorización en una transacción. Una regla de la base
  (constraint trigger diferido `exigir_autorizacion`) rechaza cualquier cliente sin autorización.
- `public.anonimizar_cliente(id)`: solo el dueño. Vacía los datos, deja la fila inactiva como
  "Cliente anonimizado" (para que ventas y citas pasadas cuadren) y registra la revocación. No se deshace.

## Permisos

| Rol | Ve | Crea y corrige | Anonimiza |
|---|---|---|---|
| Dueño | Sí | Sí | Sí |
| Administrador, cajero | Sí | Sí | No |
| Profesional | **No** (en la Fase 2 verá nombre y nota de sus citas) | No | No |

En código: `clientes.ver`, `clientes.gestionar`, `clientes.anonimizar` en `src/lib/auth/permisos.ts`.
Pruebas de base: `supabase/tests/database/080_clientes.test.sql`.

## Reglas

- **Autorización obligatoria y a prueba de manipulación**: el texto vive en la tabla `textos_autorizacion`
  (versión vigente; se cambia con una migración nueva). `crear_cliente` copia ese texto con el nombre del negocio,
  y la base pone la fecha y quién la registró. Nadie inserta autorizaciones a mano.
  Pendiente: revisión de un abogado antes del piloto.
- **Permisos por columna**: el UPDATE directo solo puede cambiar los datos de la ficha. Crear (`crear_cliente`) y
  anonimizar (`anonimizar_cliente`) son funciones `security definer` que revisan rol y empresa a mano.
- **Solo los datos necesarios**: el nombre es obligatorio; lo demás es opcional. La nota avisa que no se escriban
  datos de salud.
- **Auditoría sin datos personales**: la auditoría de `clientes` guarda qué campo cambió y quién, pero los valores
  salen como `[oculto]` / `[cambió]` (`privado.registrar_auditoria_sin_datos`). La auditoría no se puede borrar,
  y no debe guardar datos que el cliente pidió borrar.
- Un cliente anonimizado no puede volver a tener datos.
- El buscador va por POST (`buscarClientesAccion`), no en la URL, para que un celular no quede en el historial
  ni en los registros. Acepta solo letras, números y espacios (`limpiarBusqueda`) y trae máximo 50.

## Archivos

```
autorizacion.ts                     Medios (en persona, WhatsApp, llamada) y armarTexto
schema.ts                           esquemaNuevoCliente (con autorización), esquemaEditarCliente, limpiarBusqueda
queries.ts                          buscarClientes (con su última autorización), obtenerTextoAutorizacion
actions.ts                          buscarClientesAccion (POST), crearCliente, editarCliente, anonimizarCliente
components/clientes-vista.tsx       Pantalla: buscador, lista y paneles
components/lista-clientes.tsx
components/formulario-cliente.tsx   Ficha; al crear muestra el texto y la casilla "El cliente aceptó"
components/anonimizar-cliente.tsx   "El cliente pidió borrar sus datos" (solo dueño)
```

Página: `src/app/panel/[empresa]/clientes/page.tsx`. Pruebas: `tests/unit/clientes.test.ts`.

## Pendiente (plan de Ley 1581)

- Registro de solicitudes de los clientes (consultar, corregir, borrar) con sus plazos de respuesta.
- Política de tratamiento de datos publicada y contrato de encargado con cada negocio (Fase 5).
- Historial de visitas en la ficha (llega con Agenda y Caja).
