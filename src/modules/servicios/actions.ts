"use server";

// Acciones de Servicios (los POST). Cada función exportada es una URL pública:
// todas empiezan revisando el permiso.

import { MENSAJES, exigirPermiso, listo, registrarError } from "@/lib/acciones";
import { conError, leerFormulario, type EstadoFormulario } from "@/lib/formularios";
import { crearClienteServidor } from "@/lib/supabase/server";
import {
  CAMPOS_SERVICIO,
  asignacionesDe,
  esquemaActivo,
  esquemaAsignaciones,
  esquemaServicio,
  type CampoServicio,
} from "./schema";

const PERMISO = "servicios.gestionar";
const ruta = (slug: string) => `/panel/${slug}/servicios`;
const NOMBRE_REPETIDO = "Ya tienes un servicio activo con ese nombre.";

/** Crear (sin id) o editar (con id) un servicio, junto con quién lo hace. */
export async function guardarServicio(
  slug: string,
  _previo: EstadoFormulario<CampoServicio>,
  formData: FormData,
): Promise<EstadoFormulario<CampoServicio>> {
  // 1. Permiso
  const { membresia, error: sinPermiso } = await exigirPermiso(slug, PERMISO);
  if (!membresia) return { error: sinPermiso };

  // 2. Validar: los datos del servicio y la lista de quién lo hace
  const { datos, respuesta } = leerFormulario(esquemaServicio, formData, CAMPOS_SERVICIO);
  if (!datos) return respuesta;
  const asignaciones = esquemaAsignaciones.safeParse(asignacionesDe(formData));
  if (!asignaciones.success) {
    return conError(formData, CAMPOS_SERVICIO, "Revisa los precios propios: en pesos, sin centavos.", "profesionales");
  }

  // 3. Guardar todo junto (la base lo hace en una transacción y RLS revisa cada paso)
  const supabase = await crearClienteServidor();
  const { error } = await supabase.rpc("guardar_servicio", {
    p_empresa: membresia.empresa.id,
    p_id: datos.id,
    p_nombre: datos.nombre,
    p_duracion_min: datos.duracion_min,
    p_precio: datos.precio,
    p_profesionales: asignaciones.data,
  });
  if (error) {
    registrarError("guardarServicio", error);
    if (error.code === "23505") return conError(formData, CAMPOS_SERVICIO, NOMBRE_REPETIDO, "nombre");
    if (error.code === "42501") return conError(formData, CAMPOS_SERVICIO, MENSAJES.sinPermiso);
    return conError(formData, CAMPOS_SERVICIO, MENSAJES.noGuardo);
  }

  // 4. Listo
  return listo(ruta(slug), datos.id ? "Cambios guardados." : `${datos.nombre} ya está en tus servicios.`);
}

/** Desactivar o reactivar. No se borra: las ventas pasadas lo siguen mostrando. */
export async function cambiarEstadoServicio(
  slug: string,
  _previo: EstadoFormulario,
  formData: FormData,
): Promise<EstadoFormulario> {
  const { membresia, error: sinPermiso } = await exigirPermiso(slug, PERMISO);
  if (!membresia) return { error: sinPermiso };

  const { datos, respuesta } = leerFormulario(esquemaActivo, formData, []);
  if (!datos) return respuesta;

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase
    .from("servicios")
    .update({ activo: datos.activo })
    .eq("id", datos.id)
    .eq("empresa_id", membresia.empresa.id)
    .select("id");
  if (error || !data.length) {
    registrarError("cambiarEstadoServicio", error);
    if (error?.code === "23505") return { error: `No se puede reactivar: ${NOMBRE_REPETIDO.toLowerCase()}` };
    return { error: error ? MENSAJES.noGuardo : MENSAJES.sinPermiso };
  }

  return listo(ruta(slug), datos.activo ? "Servicio reactivado." : "Servicio desactivado. Ya no sale para agendar ni cobrar.");
}
