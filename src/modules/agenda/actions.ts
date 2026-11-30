"use server";

// Acciones de la Agenda (los POST). Cada función exportada es una URL pública:
// todas empiezan revisando el permiso. La base revisa cruces, horario y bloqueos.

import { MENSAJES, exigirPermiso, listo, registrarError } from "@/lib/acciones";
import { conError, leerFormulario, type EstadoFormulario } from "@/lib/formularios";
import { crearClienteServidor } from "@/lib/supabase/server";
import { CAMPOS_CITA, esquemaCita, esquemaEstado, type CampoCita } from "./schema";

const ruta = (slug: string) => `/panel/${slug}/agenda`;

/** Traduce lo que dice la base a un mensaje claro. */
function textoDeError(error: { code?: string; hint?: string | null; message?: string }): string {
  if (error.code === "23P01") return "Esa hora ya está ocupada. Elige otra hora u otro profesional.";
  if (error.hint === "fuera_de_horario") return "A esa hora no atiende (fuera de su horario o tiene un bloqueo).";
  if (error.hint === "no_hace_servicio") return "Ese profesional no hace ese servicio.";
  if (error.hint === "en_el_pasado") return "Esa hora ya pasó. Elige una hora de ahora en adelante.";
  if (error.code === "23514") return "Ese cambio no se puede hacer en el estado actual de la cita.";
  if (error.code === "42501") return MENSAJES.sinPermiso;
  return MENSAJES.noGuardo;
}

/** Nueva cita (o "Llegó sin cita": empieza ahora y ya en curso). */
export async function agendarCita(
  slug: string,
  _previo: EstadoFormulario<CampoCita>,
  formData: FormData,
): Promise<EstadoFormulario<CampoCita>> {
  // 1. Permiso
  const { membresia, error: sinPermiso } = await exigirPermiso(slug, "agenda.gestionar");
  if (!membresia) return { error: sinPermiso };

  // 2. Validar
  const { datos, respuesta } = leerFormulario(esquemaCita, formData, CAMPOS_CITA);
  if (!datos) return respuesta;

  // "Sin cita": la hora es ahora, redondeada a 5 minutos (la base exige 5 en 5).
  const inicio = datos.inicio ?? new Date(Math.floor(Date.now() / 300_000) * 300_000).toISOString();

  // 3. Guardar (la base calcula fin y precio y revisa cruces, horario y bloqueos)
  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("citas").insert({
    empresa_id: membresia.empresa.id,
    profesional_id: datos.profesional_id,
    servicio_id: datos.servicio_id,
    cliente_id: datos.cliente_id,
    inicio,
    estado: datos.sin_cita ? "en_curso" : "reservada",
    origen: datos.sin_cita ? "sin_cita" : "panel",
    nota: datos.nota,
  });
  if (error) {
    registrarError("agendarCita", error);
    const campo = error.code === "23P01" || error.hint === "fuera_de_horario" ? "hora" : undefined;
    return conError(formData, CAMPOS_CITA, textoDeError(error), datos.sin_cita ? undefined : campo);
  }

  // 4. Listo
  return listo(ruta(slug), datos.sin_cita ? "Listo: se atiende ahora." : "Cita agendada.");
}

/** Llegó, atendida, no llegó o cancelada (con motivo). */
export async function cambiarEstadoCita(
  slug: string,
  _previo: EstadoFormulario<"motivo">,
  formData: FormData,
): Promise<EstadoFormulario<"motivo">> {
  const { membresia, error: sinPermiso } = await exigirPermiso(slug, "agenda.gestionar");
  if (!membresia) return { error: sinPermiso };

  const { datos, respuesta } = leerFormulario(esquemaEstado, formData, ["motivo"]);
  if (!datos) return respuesta;

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase
    .from("citas")
    .update({
      estado: datos.estado,
      ...(datos.estado === "cancelada" ? { motivo_cancelacion: datos.motivo } : {}),
    })
    .eq("id", datos.id)
    .eq("empresa_id", membresia.empresa.id)
    .select("id");
  if (error || !data.length) {
    registrarError("cambiarEstadoCita", error);
    return { error: error ? textoDeError(error) : MENSAJES.sinPermiso };
  }

  const mensajes = {
    en_curso: "Llegó. La cita queda en curso.",
    atendida: "Cita atendida.",
    no_llego: "Marcada como no llegó.",
    cancelada: "Cita cancelada. La hora queda libre.",
  };
  return listo(ruta(slug), mensajes[datos.estado]);
}
