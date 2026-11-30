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
     components/    componentes; "use client" solo si hay interacción
   ```
5. **Rutas** en `src/app/panel/[empresa]/<modulo>/`. Cada página empieza con
   `const membresia = await exigirMembresia(slug)` y usa `puede(membresia.rol, "<permiso>")`.
6. **Permisos**: agrega los permisos nuevos a `src/lib/auth/permisos.ts` y a `tests/unit/permisos.test.ts`,
   iguales a las políticas RLS.
7. **UI**: skill `ui-minimalista`.
8. **Pruebas**: Vitest para lógica pura (cálculos de dinero, comisiones, kardex) en `tests/unit/`.
9. **Panel /dev**: agrega o actualiza el módulo en `src/modules/dev/catalogo.ts` (estado, rutas y qué probar a mano).
10. **Verifica**: `npm run verificar && npm run db:test`, y pide revisión al `revisor-seguridad`.

## Patrón de Server Action

```ts
"use server";
export async function crearServicio(slug: string, _previo: Estado, formData: FormData): Promise<Estado> {
  const membresia = await exigirMembresia(slug);              // sesión + empresa desde la BD
  if (!puede(membresia.rol, "servicios.crear")) return { error: "No tienes permiso para esto" };
  const datos = esquemaServicio.safeParse(Object.fromEntries(formData));
  if (!datos.success) return { campos: erroresPorCampo(datos.error) };
  const supabase = await crearClienteServidor();               // RLS aplica con el usuario
  const { error } = await supabase.from("servicios").insert({ ...datos.data, empresa_id: membresia.empresa.id });
  if (error) return { error: "No se pudo guardar. Intenta de nuevo." };  // no exponer error.message
  revalidatePath(`/panel/${slug}/servicios`);
  return { ok: true };
}
```

## Reglas

- `empresa_id` siempre sale de la membresía, nunca de `formData` ni de la URL directamente.
- Nunca devuelvas `error.message` de Supabase al usuario; regístralo en el servidor.
- Dinero como entero (`z.coerce.number().int().nonnegative()`), mostrado con `formatearCOP`.
- Vocabulario genérico: `profesional`, `servicio`, `empresa`; nada de "barbero" en código.
