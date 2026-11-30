import "server-only";

import { revalidatePath } from "next/cache";

import { puede, type Permiso } from "@/lib/auth/permisos";
import { exigirMembresia, type Membresia } from "@/lib/auth/sesion";

/**
 * Ayudas para las acciones de servidor (los "controladores" que guardan).
 * Toda acción sigue los mismos 4 pasos:
 *
 *   1. exigirPermiso(slug, "permiso")   ¿quién eres y puedes hacer esto?
 *   2. leerFormulario(esquema, ...)     ¿los datos son válidos? (src/lib/formularios.ts)
 *   3. supabase.from(...).insert(...)   guardar (la base vuelve a revisar todo con RLS)
 *   4. listo(ruta, "mensaje")           recargar la pantalla y avisar
 */

export const MENSAJES = {
  sinPermiso: "No tienes permiso para hacer este cambio.",
  suspendido: "El negocio está suspendido: puedes consultar, pero no hacer cambios.",
  noGuardo: "No se pudo guardar. Intenta de nuevo.",
};

/**
 * Sesión + membresía leída de la base + permiso + negocio activo.
 *
 *   const { membresia, error } = await exigirPermiso(slug, "sedes.editar");
 *   if (!membresia) return { error };
 */
export async function exigirPermiso(
  slug: string,
  permiso: Permiso,
): Promise<{ membresia: Membresia; error?: undefined } | { membresia?: undefined; error: string }> {
  const membresia = await exigirMembresia(slug); // sin sesión o sin acceso a ese negocio: 404
  if (!puede(membresia.rol, permiso)) return { error: MENSAJES.sinPermiso };
  if (membresia.empresa.estado !== "activa") return { error: MENSAJES.suspendido };
  return { membresia };
}

/** Guardó bien: recarga los datos de la página (como un redirect a sí misma) y devuelve el mensaje. */
export function listo(ruta: string, mensaje: string) {
  revalidatePath(ruta, "layout");
  return { ok: true, mensaje };
}

/** Deja el error en el log del servidor. Solo código y mensaje: el detalle puede traer datos personales. */
export function registrarError(
  donde: string,
  error: { code?: string; message?: string; status?: number } | null | undefined,
) {
  console.error(donde, error?.code ?? error?.status ?? "", error?.message ?? "");
}
