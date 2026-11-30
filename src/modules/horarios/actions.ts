"use server";

// Acciones de Horarios (los POST). Cada función exportada es una URL pública:
// todas empiezan revisando el permiso.

import { MENSAJES, exigirPermiso, listo, registrarError } from "@/lib/acciones";
import { conError, leerFormulario, type EstadoFormulario } from "@/lib/formularios";
import { esquemaHorario, horarioDesdeFormulario, type HorarioSemanal } from "@/lib/horario";
import { crearClienteServidor } from "@/lib/supabase/server";
import {
  CAMPOS_BLOQUEO,
  esquemaAnularBloqueo,
  esquemaBloqueo,
  esquemaModoHorario,
  esquemaSedeId,
  type CampoBloqueo,
} from "./schema";

const rutaProfesional = (slug: string, id: string) => `/panel/${slug}/equipo/${id}`;

/** Lee y valida el editor de horario. Devuelve el horario o el primer error, en palabras. */
function leerHorario(formData: FormData) {
  const resultado = esquemaHorario.safeParse(horarioDesdeFormulario(formData));
  if (resultado.success) return { horario: resultado.data as HorarioSemanal };
  return { error: resultado.error.issues[0]?.message ?? "Revisa las horas del horario." };
}

/** Horario de atención de la sede. */
export async function guardarHorarioSede(
  slug: string,
  _previo: EstadoFormulario,
  formData: FormData,
): Promise<EstadoFormulario> {
  // 1. Permiso
  const { membresia, error: sinPermiso } = await exigirPermiso(slug, "sedes.editar");
  if (!membresia) return { error: sinPermiso };

  // 2. Validar
  const { datos, respuesta } = leerFormulario(esquemaSedeId, formData, []);
  if (!datos) return respuesta;
  const { horario, error } = leerHorario(formData);
  if (!horario) return { error };

  // 3. Guardar
  const supabase = await crearClienteServidor();
  const { data, error: errorBase } = await supabase
    .from("sedes")
    .update({ horario })
    .eq("id", datos.sede_id)
    .eq("empresa_id", membresia.empresa.id)
    .select("id");
  if (errorBase || !data.length) {
    registrarError("guardarHorarioSede", errorBase);
    return { error: errorBase ? MENSAJES.noGuardo : MENSAJES.sinPermiso };
  }

  // 4. Listo
  return listo(`/panel/${slug}`, "Horario de atención guardado.");
}

/** Horario de un profesional: igual al de la sede (null) o uno propio. */
export async function guardarHorarioProfesional(
  slug: string,
  _previo: EstadoFormulario,
  formData: FormData,
): Promise<EstadoFormulario> {
  const { membresia, error: sinPermiso } = await exigirPermiso(slug, "profesionales.gestionar");
  if (!membresia) return { error: sinPermiso };

  const { datos, respuesta } = leerFormulario(esquemaModoHorario, formData, []);
  if (!datos) return respuesta;
  let horario: HorarioSemanal | null = null;
  if (datos.modo === "propio") {
    const leido = leerHorario(formData);
    if (!leido.horario) return { error: leido.error };
    horario = leido.horario;
  }

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase
    .from("profesionales")
    .update({ horario })
    .eq("id", datos.profesional_id)
    .eq("empresa_id", membresia.empresa.id)
    .select("id");
  if (error || !data.length) {
    registrarError("guardarHorarioProfesional", error);
    return { error: error ? MENSAJES.noGuardo : MENSAJES.sinPermiso };
  }

  return listo(
    rutaProfesional(slug, datos.profesional_id),
    horario ? "Horario guardado." : "Ahora trabaja el horario de la sede.",
  );
}

/** Día libre, vacaciones o unas horas en que el profesional no atiende. */
export async function crearBloqueo(
  slug: string,
  _previo: EstadoFormulario<CampoBloqueo>,
  formData: FormData,
): Promise<EstadoFormulario<CampoBloqueo>> {
  const { membresia, error: sinPermiso } = await exigirPermiso(slug, "profesionales.gestionar");
  if (!membresia) return { error: sinPermiso };

  const { datos, respuesta } = leerFormulario(esquemaBloqueo, formData, CAMPOS_BLOQUEO);
  if (!datos) return respuesta;

  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("bloqueos").insert({ ...datos, empresa_id: membresia.empresa.id });
  if (error) {
    registrarError("crearBloqueo", error);
    return conError(formData, CAMPOS_BLOQUEO, MENSAJES.noGuardo);
  }

  return listo(rutaProfesional(slug, datos.profesional_id), "Listo: ese tiempo queda bloqueado en la agenda.");
}

/** Anular un bloqueo (no se borra: queda en la auditoría). */
export async function anularBloqueo(
  slug: string,
  _previo: EstadoFormulario,
  formData: FormData,
): Promise<EstadoFormulario> {
  const { membresia, error: sinPermiso } = await exigirPermiso(slug, "profesionales.gestionar");
  if (!membresia) return { error: sinPermiso };

  const { datos, respuesta } = leerFormulario(esquemaAnularBloqueo, formData, []);
  if (!datos) return respuesta;

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase
    .from("bloqueos")
    .update({ activo: false })
    .eq("id", datos.id)
    .eq("empresa_id", membresia.empresa.id)
    .select("profesional_id");
  if (error || !data.length) {
    registrarError("anularBloqueo", error);
    return { error: error ? MENSAJES.noGuardo : MENSAJES.sinPermiso };
  }

  return listo(rutaProfesional(slug, data[0].profesional_id), "Bloqueo quitado.");
}
