"use server";

import { revalidatePath } from "next/cache";

import { registrarError } from "@/lib/auth/invitaciones";
import { puede } from "@/lib/auth/permisos";
import { exigirMembresia } from "@/lib/auth/sesion";
import { crearClienteServidor } from "@/lib/supabase/server";
import { erroresPorCampo, valoresDe, type EstadoFormulario } from "@/modules/equipo/schema";
import { CAMPOS_SEDE, esquemaSede, type CampoSede } from "./schema";

export async function editarSede(
  slug: string,
  _previo: EstadoFormulario<CampoSede>,
  formData: FormData,
): Promise<EstadoFormulario<CampoSede>> {
  const membresia = await exigirMembresia(slug);
  if (!puede(membresia.rol, "sedes.editar")) return { error: "No tienes permiso para editar la sede." };
  if (membresia.empresa.estado !== "activa")
    return { error: "El negocio está suspendido: no se pueden hacer cambios." };

  const datos = esquemaSede.safeParse(Object.fromEntries(formData));
  if (!datos.success)
    return { campos: erroresPorCampo(datos.error, CAMPOS_SEDE), valores: valoresDe(formData, CAMPOS_SEDE) };
  const { id, ...cambios } = datos.data;

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase
    .from("sedes")
    .update(cambios)
    .eq("id", id)
    .eq("empresa_id", membresia.empresa.id)
    .select("id");
  if (error || !data?.length) {
    if (error) registrarError("editarSede", error);
    const valores = valoresDe(formData, CAMPOS_SEDE);
    if (error?.code === "23505") return { campos: { nombre: "Ya tienes otra sede con ese nombre." }, valores };
    return { error: "No se pudo guardar. Intenta de nuevo.", valores };
  }

  revalidatePath(`/panel/${slug}`, "layout");
  return { ok: true, mensaje: "Datos de la sede guardados." };
}
