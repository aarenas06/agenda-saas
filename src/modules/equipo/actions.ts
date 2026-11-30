"use server";

import { revalidatePath } from "next/cache";

import {
  SIN_LLAVE,
  auditarUsoDeLlave,
  buscarUsuarioPorCorreo,
  descartarInvitacion,
  invitarPorCorreo,
  obtenerClienteAdmin,
  registrarError,
} from "@/lib/auth/invitaciones";
import { puede } from "@/lib/auth/permisos";
import { exigirMembresia, exigirUsuario, type Membresia } from "@/lib/auth/sesion";
import { crearClienteServidor } from "@/lib/supabase/server";
import { obtenerSedePrincipal } from "./queries";
import {
  erroresPorCampo,
  esquemaActivo,
  esquemaCambioRol,
  esquemaEditarProfesional,
  esquemaInvitacion,
  esquemaProfesional,
  puedeAsignarRol,
  valoresDe,
  type EstadoFormulario,
} from "./schema";

const SIN_PERMISO = "No tienes permiso para cambiar el equipo.";
const SUSPENDIDO = "El negocio está suspendido: puedes consultar, pero no hacer cambios.";
const ERROR = "No se pudo guardar. Intenta de nuevo.";
const CAMPOS_PRO = ["nombre", "celular"] as const;
const LIMITE_INVITACIONES_DIA = 20;

/** Sesión + membresía desde la base + permiso de gestionar + empresa activa. */
async function exigirGestion(slug: string): Promise<Membresia | string> {
  const membresia = await exigirMembresia(slug);
  if (!puede(membresia.rol, "profesionales.gestionar")) return SIN_PERMISO;
  if (membresia.empresa.estado !== "activa") return SUSPENDIDO;
  return membresia;
}

function mensajeError(code: string | undefined, hint?: string | null): string {
  if (code === "23505") return "Ya hay un profesional activo con ese nombre.";
  if (hint === "limite_plan" || code === "P0001")
    return "Llegaste al límite de profesionales de tu plan. Desactiva uno o pide un plan mayor.";
  if (code === "42501") return SIN_PERMISO;
  return ERROR;
}

const terminar = (slug: string, mensaje: string): EstadoFormulario => {
  revalidatePath(`/panel/${slug}/equipo`);
  return { ok: true, mensaje };
};

// ---------- Profesionales ----------

export async function crearProfesional(
  slug: string,
  _previo: EstadoFormulario<"nombre" | "celular">,
  formData: FormData,
): Promise<EstadoFormulario<"nombre" | "celular">> {
  const m = await exigirGestion(slug);
  if (typeof m === "string") return { error: m };

  const datos = esquemaProfesional.safeParse({
    nombre: formData.get("nombre"),
    celular: formData.get("celular") ?? "",
  });
  if (!datos.success)
    return { campos: erroresPorCampo(datos.error, CAMPOS_PRO), valores: valoresDe(formData, CAMPOS_PRO) };

  const sede = await obtenerSedePrincipal(m.empresa.id);
  if (!sede) return { error: "El negocio no tiene sede activa. Revisa Sedes." };

  const supabase = await crearClienteServidor();
  const { error } = await supabase
    .from("profesionales")
    .insert({ empresa_id: m.empresa.id, sede_id: sede.id, nombre: datos.data.nombre, celular: datos.data.celular });
  if (error) {
    registrarError("crearProfesional", error);
    const texto = mensajeError(error.code, error.hint);
    return {
      ...(error.code === "23505" ? { campos: { nombre: texto } } : { error: texto }),
      valores: valoresDe(formData, CAMPOS_PRO),
    };
  }
  return terminar(slug, `${datos.data.nombre} ya está en la agenda.`);
}

export async function editarProfesional(
  slug: string,
  _previo: EstadoFormulario<"nombre" | "celular">,
  formData: FormData,
): Promise<EstadoFormulario<"nombre" | "celular">> {
  const m = await exigirGestion(slug);
  if (typeof m === "string") return { error: m };

  const datos = esquemaEditarProfesional.safeParse({
    id: formData.get("id"),
    nombre: formData.get("nombre"),
    celular: formData.get("celular") ?? "",
  });
  if (!datos.success)
    return { campos: erroresPorCampo(datos.error, CAMPOS_PRO), valores: valoresDe(formData, CAMPOS_PRO) };

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase
    .from("profesionales")
    .update({ nombre: datos.data.nombre, celular: datos.data.celular })
    .eq("id", datos.data.id)
    .eq("empresa_id", m.empresa.id)
    .select("id");
  if (error || !data?.length) {
    if (error) registrarError("editarProfesional", error);
    const texto = mensajeError(error?.code, error?.hint);
    return {
      ...(error?.code === "23505" ? { campos: { nombre: texto } } : { error: texto }),
      valores: valoresDe(formData, CAMPOS_PRO),
    };
  }
  return terminar(slug, "Cambios guardados.");
}

export async function cambiarEstadoProfesional(
  slug: string,
  _previo: EstadoFormulario,
  formData: FormData,
): Promise<EstadoFormulario> {
  const m = await exigirGestion(slug);
  if (typeof m === "string") return { error: m };

  const datos = esquemaActivo.safeParse({ id: formData.get("id"), activo: formData.get("activo") });
  if (!datos.success) return { error: ERROR };

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase
    .from("profesionales")
    .update({ activo: datos.data.activo })
    .eq("id", datos.data.id)
    .eq("empresa_id", m.empresa.id)
    .select("id");
  if (error || !data?.length) {
    if (error) registrarError("cambiarEstadoProfesional", error);
    return { error: mensajeError(error?.code, error?.hint) };
  }
  return terminar(
    slug,
    datos.data.activo ? "Profesional reactivado." : "Profesional desactivado. Su historial se conserva.",
  );
}

// ---------- Cuentas (miembros) ----------

const CAMPOS_INVITACION = ["nombre", "correo", "rol"] as const;

/**
 * Invita a una persona con un rol. La membresía queda pendiente hasta que la
 * persona la acepta al entrar (si no tiene cuenta, recibe un correo para crearla).
 * El mensaje es el mismo en ambos casos para no revelar qué correos tienen cuenta.
 * Si es profesional y viene profesional_id, enlaza su fila.
 */
export async function invitarMiembro(
  slug: string,
  _previo: EstadoFormulario<(typeof CAMPOS_INVITACION)[number]>,
  formData: FormData,
): Promise<EstadoFormulario<(typeof CAMPOS_INVITACION)[number]>> {
  const m = await exigirGestion(slug);
  if (typeof m === "string") return { error: m };
  const yo = await exigirUsuario();

  const datos = esquemaInvitacion.safeParse({
    nombre: formData.get("nombre"),
    correo: formData.get("correo"),
    rol: formData.get("rol"),
    profesional_id: formData.get("profesional_id") ?? "",
  });
  const valores = valoresDe(formData, CAMPOS_INVITACION);
  if (!datos.success) return { campos: erroresPorCampo(datos.error, CAMPOS_INVITACION), valores };
  const { nombre, correo, rol, profesional_id } = datos.data;
  if (!puedeAsignarRol(m.rol, rol))
    return { campos: { rol: "Tu rol no puede invitar a alguien con este rol." }, valores };
  if (profesional_id && rol !== "profesional")
    return { campos: { rol: "Para dar acceso a un profesional, el rol es Profesional." }, valores };

  const admin = obtenerClienteAdmin();
  if (!admin) return { error: SIN_LLAVE, valores };

  // Límite de invitaciones por negocio y día: la llave secreta no sirve para mandar correos masivos.
  const desde = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { count: enviadas } = await admin
    .from("auditoria")
    .select("id", { count: "exact", head: true })
    .eq("empresa_id", m.empresa.id)
    .eq("tabla", "auth.users")
    .gte("created_at", desde);
  if ((enviadas ?? 0) >= LIMITE_INVITACIONES_DIA) {
    return { error: `Llegaste al límite de ${LIMITE_INVITACIONES_DIA} invitaciones por día. Intenta mañana.`, valores };
  }

  // ¿Ya tiene cuenta? Se revisa en el servidor; la respuesta a quien invita es la misma en ambos casos.
  let usuarioId = await buscarUsuarioPorCorreo(admin, correo);
  let invitado = false;
  const supabase = await crearClienteServidor();

  if (usuarioId) {
    const { data: yaEsta } = await supabase
      .from("miembros")
      .select("id")
      .eq("empresa_id", m.empresa.id)
      .eq("usuario_id", usuarioId)
      .maybeSingle();
    if (yaEsta) {
      return {
        campos: { correo: "Esa persona ya está en tu equipo o tiene una invitación. Revisa la lista." },
        valores,
      };
    }
  } else {
    const invitacion = await invitarPorCorreo(admin, correo, nombre);
    if (invitacion.tipo === "error") return { error: invitacion.mensaje, valores };
    if (invitacion.tipo === "existe") {
      usuarioId = await buscarUsuarioPorCorreo(admin, correo);
    } else {
      usuarioId = invitacion.usuarioId;
      invitado = true;
    }
  }
  if (!usuarioId) return { error: ERROR, valores };

  // La membresía la crea el usuario (RLS revisa que su rol pueda asignar ese rol) y nace PENDIENTE:
  // la persona debe aceptarla al entrar; mientras tanto no ve el negocio ni expone su perfil.
  const { data: miembro, error } = await supabase
    .from("miembros")
    .insert({ empresa_id: m.empresa.id, usuario_id: usuarioId, rol, nombre_invitacion: nombre })
    .select("id")
    .single();
  if (error || !miembro) {
    registrarError("invitarMiembro: miembro", error);
    if (invitado) await descartarInvitacion(admin, usuarioId);
    if (error?.code === "23505") {
      return {
        campos: { correo: "Esa persona ya está en tu equipo o tiene una invitación. Revisa la lista." },
        valores,
      };
    }
    return { error: error?.code === "42501" ? SIN_PERMISO : ERROR, valores };
  }

  if (profesional_id) {
    const { error: errorEnlace } = await supabase
      .from("profesionales")
      .update({ miembro_id: miembro.id })
      .eq("id", profesional_id)
      .eq("empresa_id", m.empresa.id)
      .is("miembro_id", null);
    if (errorEnlace) registrarError("invitarMiembro: enlazar profesional", errorEnlace);
  }

  await auditarUsoDeLlave(admin, {
    quien: yo.id,
    usuarioId,
    empresaId: m.empresa.id,
    invitado,
    motivo: invitado ? "invitacion_equipo" : "vinculo_equipo_existente",
    detalle: { rol },
  });

  return terminar(
    slug,
    `Invitación lista. ${nombre.split(" ")[0]} la verá al entrar; si no tiene cuenta, le llega un correo para crearla.`,
  );
}

export async function cambiarRolMiembro(
  slug: string,
  _previo: EstadoFormulario,
  formData: FormData,
): Promise<EstadoFormulario> {
  const m = await exigirGestion(slug);
  if (typeof m === "string") return { error: m };

  const datos = esquemaCambioRol.safeParse({ miembro_id: formData.get("miembro_id"), rol: formData.get("rol") });
  if (!datos.success) return { error: ERROR };
  if (datos.data.miembro_id === m.id) return { error: "No puedes cambiar tu propio rol." };
  if (!puedeAsignarRol(m.rol, datos.data.rol)) return { error: "Tu rol no puede asignar ese rol." };

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase
    .from("miembros")
    .update({ rol: datos.data.rol })
    .eq("id", datos.data.miembro_id)
    .eq("empresa_id", m.empresa.id)
    .select("id");
  if (error || !data?.length) {
    if (error) registrarError("cambiarRolMiembro", error);
    if (error?.code === "23514") return { error: "El negocio debe tener al menos un dueño activo." };
    return { error: error ? mensajeError(error.code) : SIN_PERMISO };
  }
  // Si deja de ser profesional, la base desenlaza su ficha (trigger desenlazar_profesional).
  return terminar(slug, "Rol actualizado.");
}

export async function cambiarEstadoMiembro(
  slug: string,
  _previo: EstadoFormulario,
  formData: FormData,
): Promise<EstadoFormulario> {
  const m = await exigirGestion(slug);
  if (typeof m === "string") return { error: m };

  const datos = esquemaActivo.safeParse({ id: formData.get("id"), activo: formData.get("activo") });
  if (!datos.success) return { error: ERROR };
  if (datos.data.id === m.id) return { error: "No puedes quitarte el acceso a ti mismo." };

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase
    .from("miembros")
    .update({ activo: datos.data.activo })
    .eq("id", datos.data.id)
    .eq("empresa_id", m.empresa.id)
    .select("id");
  if (error || !data?.length) {
    if (error) registrarError("cambiarEstadoMiembro", error);
    if (error?.code === "23514") return { error: "El negocio debe tener al menos un dueño activo." };
    return { error: error ? mensajeError(error.code) : SIN_PERMISO };
  }
  return terminar(
    slug,
    datos.data.activo ? "Acceso reactivado." : "Acceso quitado. Ya no puede entrar a este negocio.",
  );
}
