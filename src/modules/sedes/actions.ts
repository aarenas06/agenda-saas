"use server";

// Acción de Sede: editar nombre, dirección, ciudad y WhatsApp de la sede.

import { MENSAJES, exigirPermiso, listo, registrarError } from "@/lib/acciones";
import { conError, leerFormulario, type EstadoFormulario } from "@/lib/formularios";
import { crearClienteServidor } from "@/lib/supabase/server";
import { CAMPOS_SEDE, esquemaSede, type CampoSede } from "./schema";

export async function editarSede(
  slug: string,
  _previo: EstadoFormulario<CampoSede>,
  formData: FormData,
): Promise<EstadoFormulario<CampoSede>> {
  // 1. Permiso
  const { membresia, error: sinPermiso } = await exigirPermiso(slug, "sedes.editar");
  if (!membresia) return { error: sinPermiso };

  // 2. Validar
  const { datos, respuesta } = leerFormulario(esquemaSede, formData, CAMPOS_SEDE);
  if (!datos) return respuesta;
  const { id, ...cambios } = datos;

  // 3. Guardar (RLS revisa otra vez que la sede sea de este negocio)
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase
    .from("sedes")
    .update(cambios)
    .eq("id", id)
    .eq("empresa_id", membresia.empresa.id)
    .select("id");
  if (error || !data.length) {
    registrarError("editarSede", error);
    if (error?.code === "23505") return conError(formData, CAMPOS_SEDE, "Ya tienes otra sede con ese nombre.", "nombre");
    return conError(formData, CAMPOS_SEDE, MENSAJES.noGuardo);
  }

  // 4. Listo (recarga todo el panel: el nombre de la sede sale en el menú)
  return listo(`/panel/${slug}`, "Datos de la sede guardados.");
}
