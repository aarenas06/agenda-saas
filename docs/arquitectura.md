# Arquitectura: cómo está armada la app (guía para quien viene de PHP)

Si conoces un framework PHP MVC (como GC Frame), ya conoces esta app: tiene las mismas piezas,
con otros nombres y en otras carpetas. Esta guía las traduce.

## 1. Equivalencias

| En PHP MVC (GC Frame)                  | Aquí (Next.js + Supabase)                        | Qué hace |
|----------------------------------------|--------------------------------------------------|----------|
| `routes.php`                           | La carpeta `src/app/...`                         | **La ruta es la carpeta.** `src/app/panel/[empresa]/equipo/page.tsx` responde a `/panel/<negocio>/equipo`. `[empresa]` es un parámetro. |
| Controlador, métodos GET               | `page.tsx`                                       | Revisa sesión y permiso, pide los datos y pinta la vista. |
| Controlador, métodos POST              | `src/modules/<modulo>/actions.ts`                | Recibe el formulario, valida y guarda. |
| Modelo (`Model/model.php`)             | `src/modules/<modulo>/queries.ts`                | Consultas de lectura. |
| `validar()` del Service                | `src/modules/<modulo>/schema.ts` (Zod)           | Reglas de los campos: obligatorio, largo, formato. |
| Vista (`layout/views/*.php`)           | `src/modules/<modulo>/components/*.tsx`          | El HTML (JSX). |
| `assets/js/script.js`                  | Componentes con `"use client"`                   | El JavaScript va dentro del componente. |
| `AuthContext`, permisos                | `src/lib/auth/sesion.ts`, `src/lib/auth/permisos.ts` | Quién es y qué puede. |
| `BaseModel` (created_by, auditoría)    | Triggers en la base (migraciones)                | Se llenan solos, aunque nadie llame al modelo. |
| `database/schema.sql` + `migrations/`  | `supabase/migrations/*.sql`                      | Igual: un archivo por cambio. |
| `deleted_at` (borrado lógico)          | `activo = false`                                 | Nada se borra. |
| README del módulo                      | `src/modules/<modulo>/README.md`                 | Igual: léelo antes de tocar el módulo. |

## 2. El recorrido de una petición

Ejemplo: el dueño agrega un barbero en **Equipo**.

```
LEER (GET /panel/barberia-demo/equipo)
  src/app/panel/[empresa]/equipo/page.tsx        ← controlador
    exigirMembresia(slug)                         ¿sesión? ¿pertenece a este negocio? (si no: 404)
    puede(rol, "profesionales.gestionar")         ¿su rol puede? (si no: 404)
    obtenerEquipo(membresia)                      ← modelo (queries.ts)
    <EquipoVista datos acciones />                ← vista (components/)

GUARDAR (el formulario llama a la acción directamente; no hay fetch ni ruta que escribir)
  src/modules/equipo/actions.ts → crearProfesional()
    1. exigirPermiso(slug, "profesionales.gestionar")
    2. leerFormulario(esquemaProfesional, formData, campos)    ← schema.ts
    3. supabase.from("profesionales").insert(...)
         └─ la BASE revisa otra vez: RLS (¿es de tu negocio? ¿tu rol puede?),
            trigger de límite del plan, trigger de auditoría
    4. listo(ruta, "Andrés ya está en la agenda.")             ← recarga la página, muestra el aviso
```

## 3. La gran diferencia con PHP: la seguridad está dos veces

En PHP, si el controlador olvida revisar el permiso, el dato queda expuesto.
Aquí la base de datos tiene **RLS** (Row Level Security): cada tabla tiene reglas que dicen quién
puede ver y cambiar cada fila. Aunque la acción tuviera un error, la base dice que no.

**Excepción importante:** el código que usa la llave secreta (`obtenerClienteAdmin`, en `lib/auth/invitaciones.ts`
y `equipo/invitar.ts`) se salta RLS. Ahí la única protección es la revisión de permiso en la acción.

- `actions.ts` revisa el permiso para dar un **mensaje claro**.
- RLS en `supabase/migrations/` es la **seguridad real**. Se prueba en `supabase/tests/database/`.
- Por eso un permiso nuevo se agrega en dos sitios a la vez: `src/lib/auth/permisos.ts` y la política RLS.

## 4. Las 4 líneas de toda acción

Todas las acciones siguen el mismo patrón, con ayudas de `src/lib/acciones.ts` y `src/lib/formularios.ts`:

```ts
export async function editarSede(slug: string, _previo: EstadoFormulario<CampoSede>, formData: FormData) {
  // 1. Permiso
  const { membresia, error: sinPermiso } = await exigirPermiso(slug, "sedes.editar");
  if (!membresia) return { error: sinPermiso };

  // 2. Validar
  const { datos, respuesta } = leerFormulario(esquemaSede, formData, CAMPOS_SEDE);
  if (!datos) return respuesta;
  const { id, ...cambios } = datos;

  // 3. Guardar
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase
    .from("sedes")
    .update(cambios)
    .eq("id", id)
    .eq("empresa_id", membresia.empresa.id)
    .select("id");               // pedir la fila de vuelta: 0 filas = RLS no lo dejó o no es de tu negocio
  if (error || !data.length) {
    registrarError("editarSede", error);
    return conError(formData, CAMPOS_SEDE, MENSAJES.noGuardo);
  }

  // 4. Listo
  return listo(`/panel/${slug}`, "Datos de la sede guardados.");
}
```

| Ayuda | Dónde | Para qué |
|---|---|---|
| `exigirPermiso(slug, permiso)` | `lib/acciones.ts` | Sesión + rol leído de la base + permiso + negocio activo. |
| `leerFormulario(esquema, formData, campos)` | `lib/formularios.ts` | Valida con Zod. Si falla, ya trae los errores por campo y lo escrito. |
| `conError(formData, campos, mensaje, campo?)` | `lib/formularios.ts` | Error que no borra lo que la persona escribió. |
| `listo(ruta, mensaje)` | `lib/acciones.ts` | Recarga los datos de la página y devuelve el aviso de éxito. |
| `registrarError(donde, error)` | `lib/acciones.ts` | Log del servidor sin datos personales. |
| `useAlTerminar`, `ErrorFormulario` | `components/ui/formulario.tsx` | En la pantalla: cerrar el panel al guardar y mostrar el error general. |
| `enviarSinReiniciar` | `components/ui/formulario.tsx` | Formularios con estado propio: que React no los reinicie al enviar. |
| `enviarSinReiniciar` | `components/ui/formulario.tsx` | Formularios con estado propio: que React no los reinicie al enviar. |
| `BotonEstado` | `components/ui/boton-estado.tsx` | Botón Desactivar / Reactivar (no borra, cambia `activo`). |

## 5. Tres trampas que no existen en PHP

1. **Todo lo que se exporta desde un archivo `"use server"` es una URL pública.** Cualquiera, incluso
   sin sesión, puede llamarla: Next no filtra nada antes. Por eso cada acción exportada empieza con `exigirPermiso`, y los pasos internos
   (que no revisan permiso) van en otro archivo con `import "server-only"`, como `equipo/invitar.ts`.
2. **`"use client"` manda el código al navegador.** Ahí no van llaves, consultas ni reglas de negocio:
   solo pantalla. `import "server-only"` hace que la compilación falle si un archivo de servidor se
   cuela al navegador.
3. **El negocio (`empresa_id`) nunca viene del formulario.** Sale de `membresia.empresa.id`, que se lee
   de la base. Un `empresa_id` en un campo oculto se podría cambiar desde el navegador.

## 6. Módulos

| Módulo | Qué es | README |
|---|---|---|
| `plataforma` | Panel del super-admin: crear negocios e invitar al dueño | [README](../src/modules/plataforma/README.md) |
| `auth` | Ingresar, confirmar invitación, crear contraseña | [README](../src/modules/auth/README.md) |
| `invitaciones` | Aceptar o rechazar invitaciones pendientes en `/panel` | [README](../src/modules/invitaciones/README.md) |
| `equipo` | Profesionales y personas con acceso | [README](../src/modules/equipo/README.md) |
| `sedes` | Datos de la sede | [README](../src/modules/sedes/README.md) |
| `clientes` | Ficha del cliente con autorización de datos obligatoria (Ley 1581) | [README](../src/modules/clientes/README.md) |
| `agenda` | Agenda del día: citas sin cruces, llegó sin cita, estados | [README](../src/modules/agenda/README.md) |
| `horarios` | Horario de la sede y de cada profesional; días libres y bloqueos | [README](../src/modules/horarios/README.md) |
| `horarios` | Horario de la sede y de cada profesional; días libres y bloqueos | [README](../src/modules/horarios/README.md) |
| `servicios` | Catálogo con precio y duración; quién hace cada uno y precio propio | [README](../src/modules/servicios/README.md) |
| `demo`, `caja` | Vista previa de Inicio y Caja con datos de ejemplo (no guarda) | [README](../src/modules/demo/README.md) |
| `dev` | Panel `/dev` para probar con cualquier rol (solo local) | [README](../src/modules/dev/README.md) |

## 7. Crear un módulo nuevo

Sigue `.claude/skills/nuevo-modulo/SKILL.md`. Orden: migración con RLS y prueba pgTAP →
`schema.ts` → `queries.ts` → `actions.ts` → `components/` → `page.tsx` → `README.md` del módulo.
