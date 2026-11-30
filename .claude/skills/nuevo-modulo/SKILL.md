---
name: nuevo-modulo
description: Crear un módulo de negocio completo (ej. servicios, agenda, caja, inventario) con migración, validación, consultas, acciones de servidor, pantallas y pruebas. Úsalo al empezar una funcionalidad nueva.
---

# Nuevo módulo

Un módulo = una carpeta en `src/modules/<modulo>/` + sus tablas + sus rutas + sus pruebas, en un solo PR pequeño.

## Pasos

1. **Lee la especificación** del módulo (enlace en CLAUDE.md) y escribe en el PR qué entra y qué no.
   Si algo cambia el alcance, pregunta a Diego antes de construir.
2. **Amenazas primero**: pide al subagente `revisor-seguridad` una revisión de diseño de 5 líneas
   (quién puede ver/crear/editar cada dato, qué datos personales hay).
3. **Base de datos**: skill `migracion-supabase` + skill `prueba-aislamiento`. Luego `npm run db:tipos`.
4. **Carpeta del módulo**:
   ```
   src/modules/<modulo>/
     schema.ts      esquemas Zod de entrada (crear, editar) y tipos derivados
     queries.ts     lecturas: import "server-only"; reciben la membresía, nunca empresa_id del cliente
     actions.ts     "use server"; validan con Zod, re-verifican sesión y rol, devuelven estado de formulario
     components/    componentes; "use client" solo si hay interacción; un archivo por formulario o lista (~100 líneas)
     README.md      qué hace, tablas, permisos, reglas, archivos y trampas (máximo ~100 líneas)
   ```
   Pasos internos que no revisan permiso van en otro archivo con `import "server-only"`, nunca
   exportados desde `actions.ts` (todo lo exportado de un archivo "use server" es una URL pública).
5. **Rutas** en `src/app/panel/[empresa]/<modulo>/`. Cada página empieza con
   `const membresia = await exigirMembresia(slug)` y usa `puede(membresia.rol, "<permiso>")`.
6. **Permisos**: agrega los permisos nuevos a `src/lib/auth/permisos.ts` y a `tests/unit/permisos.test.ts`,
   iguales a las políticas RLS.
7. **UI**: skill `ui-minimalista`.
8. **Pruebas**: Vitest para lógica pura (cálculos de dinero, comisiones, kardex) en `tests/unit/`.
9. **README.md del módulo** y su fila en la tabla de módulos de `docs/arquitectura.md`.
10. **Panel /dev**: agrega o actualiza el módulo en `src/modules/dev/catalogo.ts` (estado, rutas y qué probar a mano).
11. **Verifica**: `npm run verificar && npm run db:test`, y pide revisión al `revisor-seguridad`.

## Patrón de Server Action (4 pasos, ver docs/arquitectura.md)

```ts
"use server";
import { MENSAJES, exigirPermiso, listo, registrarError } from "@/lib/acciones";
import { conError, leerFormulario, type EstadoFormulario } from "@/lib/formularios";

export async function crearServicio(slug: string, _previo: EstadoFormulario<CampoServicio>, formData: FormData) {
  // 1. Permiso (sesión + rol desde la BD + negocio activo)
  const { membresia, error: sinPermiso } = await exigirPermiso(slug, "servicios.gestionar");
  if (!membresia) return { error: sinPermiso };

  // 2. Validar
  const { datos, respuesta } = leerFormulario(esquemaServicio, formData, CAMPOS_SERVICIO);
  if (!datos) return respuesta;

  // 3. Guardar (RLS aplica con el usuario)
  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("servicios").insert({ ...datos, empresa_id: membresia.empresa.id });
  if (error) {
    registrarError("crearServicio", error);                     // nunca error.message al usuario
    return conError(formData, CAMPOS_SERVICIO, MENSAJES.noGuardo);
  }

  // 4. Listo
  return listo(`/panel/${slug}/servicios`, "Servicio creado.");
}
```

En la pantalla: `useActionState(accion, {})`, `useAlTerminar` y `ErrorFormulario` de
`src/components/ui/formulario.tsx`.

## Reglas

- `empresa_id` siempre sale de la membresía, nunca de `formData` ni de la URL directamente.
- Nunca devuelvas `error.message` de Supabase al usuario; regístralo en el servidor.
- Dinero como entero (`z.coerce.number().int().nonnegative()`), mostrado con `formatearCOP`.
- Vocabulario genérico: `profesional`, `servicio`, `empresa`; nada de "barbero" en código.
