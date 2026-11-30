"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { exigirSuperAdmin } from "@/lib/auth/sesion";
import {
  SIN_LLAVE,
  auditarUsoDeLlave,
  buscarUsuarioPorCorreo,
  descartarInvitacion,
  invitarPorCorreo,
  obtenerClienteAdmin,
} from "@/lib/auth/invitaciones";
import { registrarError } from "@/lib/acciones";
import { crearClienteServidor } from "@/lib/supabase/server";
import { esquemaCambioEstado, esquemaNegocio, type CampoNegocio, type EstadoFormularioNegocio } from "./schema";

const CAMPOS: CampoNegocio[] = [
  "nombre",
  "slug",
  "tipo_negocio",
  "ciudad",
  "celular",
  "documento",
  "plan_id",
  "sede_nombre",
  "sede_direccion",
  "dueno_nombre",
  "dueno_correo",
];

const ENLACE_OCUPADO = "Ese enlace ya lo usa otro negocio. Escribe uno distinto.";

/**
 * Crea un negocio con su sede principal e invita al dueño por correo.
 *
 * 1. Verifica en el servidor que quien pide es super-admin (la base lo vuelve a verificar).
 * 2. Invita al dueño por correo (llave secreta, solo aquí); si ya tiene cuenta activa, solo lo vincula.
 * 3. Crea empresa + sede + dueño en una sola transacción con el cliente del usuario (RLS aplica).
 */
export async function crearNegocio(
  _previo: EstadoFormularioNegocio,
  formData: FormData,
): Promise<EstadoFormularioNegocio> {
  const superAdmin = await exigirSuperAdmin();

  const valores: Partial<Record<CampoNegocio, string>> = {};
  for (const campo of CAMPOS) {
    const v = formData.get(campo);
    if (typeof v === "string") valores[campo] = v;
  }

  const resultado = esquemaNegocio.safeParse(valores);
  if (!resultado.success) {
    const campos: EstadoFormularioNegocio["campos"] = {};
    for (const issue of resultado.error.issues) {
      const campo = issue.path[0] as CampoNegocio;
      if (CAMPOS.includes(campo) && !campos[campo]) campos[campo] = issue.message;
    }
    return { campos, valores };
  }
  const datos = resultado.data;
  const supabase = await crearClienteServidor();

  // Revisar el enlace antes de invitar, para no mandar correos de un negocio que no se va a crear.
  const { data: ocupado, error: errorSlug } = await supabase
    .from("empresas")
    .select("id")
    .eq("slug", datos.slug)
    .maybeSingle();
  if (errorSlug) {
    registrarError("crearNegocio: revisar slug", errorSlug);
    return { error: "No se pudo guardar. Intenta de nuevo.", valores };
  }
  if (ocupado) return { campos: { slug: ENLACE_OCUPADO }, valores };

  const admin = obtenerClienteAdmin();
  if (!admin) return { error: SIN_LLAVE, valores };

  // Invitar. Si ya tiene cuenta activa (ej. es dueño de otro negocio) no se manda correo y solo se vincula.
  let duenoId: string;
  let invitado = false;
  const invitacion = await invitarPorCorreo(admin, datos.dueno_correo, datos.dueno_nombre);
  if (invitacion.tipo === "error") return { error: invitacion.mensaje, valores };
  if (invitacion.tipo === "invitado") {
    duenoId = invitacion.usuarioId;
    invitado = true;
  } else {
    // Una letra mal escrita podría darle a otra persona acceso de dueño: pedir confirmación explícita.
    // (Solo el super-admin ve este aviso, así que no expone qué correos tienen cuenta.)
    if (formData.get("vincular_existente") !== "si") {
      return {
        confirmarVinculo: true,
        error: "Ese correo ya tiene cuenta. Revisa que sea del dueño y marca la casilla para vincularlo.",
        valores,
      };
    }
    const existente = await buscarUsuarioPorCorreo(admin, datos.dueno_correo);
    if (!existente) return { error: "No se pudo guardar. Intenta de nuevo.", valores };
    duenoId = existente;
  }

  const { data: empresaId, error: errorCrear } = await supabase.rpc("crear_empresa", {
    p_nombre: datos.nombre,
    p_slug: datos.slug,
    p_tipo_negocio: datos.tipo_negocio,
    p_ciudad: datos.ciudad,
    p_celular: datos.celular,
    p_documento: datos.documento,
    p_plan_id: datos.plan_id,
    p_sede_nombre: datos.sede_nombre,
    p_sede_direccion: datos.sede_direccion,
    p_dueno_id: duenoId,
  });
  if (errorCrear) {
    registrarError("crearNegocio: crear_empresa", errorCrear);
    if (invitado) await descartarInvitacion(admin, duenoId);
    if (errorCrear.code === "23505") return { campos: { slug: ENLACE_OCUPADO }, valores };
    return { error: "No se pudo crear el negocio. Intenta de nuevo.", valores };
  }

  await auditarUsoDeLlave(admin, {
    quien: superAdmin.id,
    usuarioId: duenoId,
    empresaId: empresaId ?? undefined,
    invitado,
    motivo: invitado ? "invitacion_dueno" : "vinculo_dueno_existente",
    detalle: { slug: datos.slug },
  });

  revalidatePath("/admin");
  redirect(`/admin?creado=${encodeURIComponent(datos.slug)}${invitado ? "&invitado=1" : ""}`);
}

/** Suspende (solo lectura) o reactiva un negocio. */
export async function cambiarEstadoNegocio(
  _previo: { error?: string },
  formData: FormData,
): Promise<{ error?: string }> {
  await exigirSuperAdmin();

  const resultado = esquemaCambioEstado.safeParse({
    empresa_id: formData.get("empresa_id"),
    estado: formData.get("estado"),
  });
  if (!resultado.success) return { error: "No se pudo cambiar el estado. Recarga la página." };

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase
    .from("empresas")
    .update({ estado: resultado.data.estado })
    .eq("id", resultado.data.empresa_id)
    .select("id");
  if (error || !data?.length) {
    if (error) console.error("cambiarEstadoNegocio", error.code, error.message);
    return { error: "No se pudo cambiar el estado. Intenta de nuevo." };
  }

  revalidatePath("/admin");
  return {};
}
