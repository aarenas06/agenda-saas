"use server";

// Acciones de Equipo: lo que en PHP sería el controlador que recibe los POST.
// Cada función que se exporta aquí la puede llamar el navegador, así que
// TODAS empiezan revisando el permiso. Los pasos de invitar están en invitar.ts.

import { MENSAJES, exigirPermiso, listo, registrarError } from "@/lib/acciones";
import { SIN_LLAVE, auditarUsoDeLlave, obtenerClienteAdmin } from "@/lib/auth/invitaciones";
import { exigirUsuario } from "@/lib/auth/sesion";
import { conError, leerFormulario, type EstadoFormulario } from "@/lib/formularios";
import { crearClienteServidor } from "@/lib/supabase/server";
import { crearMembresia, enlazarProfesional, obtenerCuenta, revisarLimiteDiario, yaEstaEnElEquipo } from "./invitar";
import { obtenerSedePrincipal } from "./queries";
import {
  CAMPOS_INVITACION,
  CAMPOS_PROFESIONAL,
  esquemaActivo,
  esquemaCambioRol,
  esquemaEditarProfesional,
  esquemaInvitacion,
  esquemaProfesional,
  puedeAsignarRol,
} from "./schema";

type CampoProfesional = (typeof CAMPOS_PROFESIONAL)[number];
type CampoInvitacion = (typeof CAMPOS_INVITACION)[number];

const PERMISO = "profesionales.gestionar";
const ruta = (slug: string) => `/panel/${slug}/equipo`;

/** Traduce los códigos de error de la base (los lanzan las reglas de la migración) a un texto claro. */
function textoDeError(codigo?: string): string {
  if (codigo === "23505") return "Ya hay un profesional activo con ese nombre.";
  if (codigo === "P0001") return "Llegaste al límite de profesionales de tu plan. Desactiva uno o pide un plan mayor.";
  if (codigo === "42501") return MENSAJES.sinPermiso;
  return MENSAJES.noGuardo;
}

/** Errores al cambiar una cuenta: 23514 = se quedaría sin dueño; 0 filas = RLS no lo dejó. */
function textoDeErrorCuenta(codigo?: string): string {
  if (codigo === "23514") return "El negocio debe tener al menos un dueño activo.";
  return codigo ? textoDeError(codigo) : MENSAJES.sinPermiso;
}

const YA_ESTA = "Esa persona ya está en tu equipo o tiene una invitación. Revisa la lista.";

// ---------- Profesionales (las columnas de la agenda) ----------

export async function crearProfesional(
  slug: string,
  _previo: EstadoFormulario<CampoProfesional>,
  formData: FormData,
): Promise<EstadoFormulario<CampoProfesional>> {
  const { membresia, error: sinPermiso } = await exigirPermiso(slug, PERMISO);
  if (!membresia) return { error: sinPermiso };

  const { datos, respuesta } = leerFormulario(esquemaProfesional, formData, CAMPOS_PROFESIONAL);
  if (!datos) return respuesta;

  const sede = await obtenerSedePrincipal(membresia.empresa.id);
  if (!sede) return { error: "El negocio no tiene sede activa. Revisa Sede." };

  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("profesionales").insert({
    empresa_id: membresia.empresa.id,
    sede_id: sede.id,
    nombre: datos.nombre,
    celular: datos.celular,
  });
  if (error) {
    registrarError("crearProfesional", error);
    const campo = error.code === "23505" ? "nombre" : undefined; // nombre repetido: el aviso va en el campo
    return conError(formData, CAMPOS_PROFESIONAL, textoDeError(error.code), campo);
  }

  return listo(ruta(slug), `${datos.nombre} ya está en la agenda.`);
}

export async function editarProfesional(
  slug: string,
  _previo: EstadoFormulario<CampoProfesional>,
  formData: FormData,
): Promise<EstadoFormulario<CampoProfesional>> {
  const { membresia, error: sinPermiso } = await exigirPermiso(slug, PERMISO);
  if (!membresia) return { error: sinPermiso };

  const { datos, respuesta } = leerFormulario(esquemaEditarProfesional, formData, CAMPOS_PROFESIONAL);
  if (!datos) return respuesta;

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase
    .from("profesionales")
    .update({ nombre: datos.nombre, celular: datos.celular })
    .eq("id", datos.id)
    .eq("empresa_id", membresia.empresa.id)
    .select("id");
  if (error || !data.length) {
    registrarError("editarProfesional", error);
    const campo = error?.code === "23505" ? "nombre" : undefined;
    return conError(formData, CAMPOS_PROFESIONAL, textoDeError(error?.code), campo);
  }

  return listo(ruta(slug), "Cambios guardados.");
}

/** Desactivar o reactivar. No se borra: su historial se conserva. */
export async function cambiarEstadoProfesional(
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
    .from("profesionales")
    .update({ activo: datos.activo })
    .eq("id", datos.id)
    .eq("empresa_id", membresia.empresa.id)
    .select("id");
  if (error || !data.length) {
    registrarError("cambiarEstadoProfesional", error);
    return { error: textoDeError(error?.code) };
  }

  return listo(
    ruta(slug),
    datos.activo ? "Profesional reactivado." : "Profesional desactivado. Su historial se conserva.",
  );
}

// ---------- Cuentas (quién entra a la app y con qué rol) ----------

/**
 * Invita a una persona con un rol. La invitación queda pendiente hasta que la
 * persona la acepta al entrar; si no tiene cuenta, le llega un correo para crearla.
 * El mensaje final es el mismo en ambos casos para no revelar qué correos tienen cuenta.
 */
export async function invitarMiembro(
  slug: string,
  _previo: EstadoFormulario<CampoInvitacion>,
  formData: FormData,
): Promise<EstadoFormulario<CampoInvitacion>> {
  const { membresia, error: sinPermiso } = await exigirPermiso(slug, PERMISO);
  if (!membresia) return { error: sinPermiso };
  const yo = await exigirUsuario();
  const empresaId = membresia.empresa.id;

  const { datos, respuesta } = leerFormulario(esquemaInvitacion, formData, CAMPOS_INVITACION);
  if (!datos) return respuesta;
  const { nombre, correo, rol, profesional_id } = datos;
  const fallo = (mensaje: string, campo?: CampoInvitacion) => conError(formData, CAMPOS_INVITACION, mensaje, campo);

  if (!puedeAsignarRol(membresia.rol, rol)) return fallo("Tu rol no puede invitar a alguien con este rol.", "rol");
  if (profesional_id && rol !== "profesional")
    return fallo("Para dar acceso a un profesional, el rol es Profesional.", "rol");

  const admin = obtenerClienteAdmin();
  if (!admin) return fallo(SIN_LLAVE);
  const supabase = await crearClienteServidor();

  // 1. Límite diario
  const limite = await revisarLimiteDiario(admin, empresaId);
  if (limite) return fallo(limite);

  // 2. La cuenta (la que tiene o una nueva por correo)
  const cuenta = await obtenerCuenta(admin, correo, nombre);
  if ("error" in cuenta) return fallo(cuenta.error);

  // 3. Que no esté ya en el equipo
  if (await yaEstaEnElEquipo(supabase, empresaId, cuenta.usuarioId)) return fallo(YA_ESTA, "correo");

  // 4. La membresía pendiente
  const membresiaNueva = await crearMembresia(
    supabase,
    admin,
    { empresaId, usuarioId: cuenta.usuarioId, rol, nombre },
    cuenta.invitado,
  );
  if ("codigo" in membresiaNueva) {
    if (membresiaNueva.codigo === "23505") return fallo(YA_ESTA, "correo");
    return fallo(textoDeError(membresiaNueva.codigo));
  }

  // 5. Si venía de "Darle acceso" a un profesional, se enlaza su ficha
  if (profesional_id) await enlazarProfesional(supabase, empresaId, profesional_id, membresiaNueva.miembroId);

  // 6. Rastro en auditoría por usar la llave secreta
  await auditarUsoDeLlave(admin, {
    quien: yo.id,
    usuarioId: cuenta.usuarioId,
    empresaId,
    invitado: cuenta.invitado,
    motivo: cuenta.invitado ? "invitacion_equipo" : "vinculo_equipo_existente",
    detalle: { rol },
  });

  const primerNombre = nombre.split(" ")[0];
  return listo(
    ruta(slug),
    `Invitación lista. ${primerNombre} la verá al entrar; si no tiene cuenta, le llega un correo para crearla.`,
  );
}

export async function cambiarRolMiembro(
  slug: string,
  _previo: EstadoFormulario,
  formData: FormData,
): Promise<EstadoFormulario> {
  const { membresia, error: sinPermiso } = await exigirPermiso(slug, PERMISO);
  if (!membresia) return { error: sinPermiso };

  const { datos, respuesta } = leerFormulario(esquemaCambioRol, formData, []);
  if (!datos) return respuesta;
  if (datos.miembro_id === membresia.id) return { error: "No puedes cambiar tu propio rol." };
  if (!puedeAsignarRol(membresia.rol, datos.rol)) return { error: "Tu rol no puede asignar ese rol." };

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase
    .from("miembros")
    .update({ rol: datos.rol })
    .eq("id", datos.miembro_id)
    .eq("empresa_id", membresia.empresa.id)
    .select("id");
  if (error || !data.length) {
    registrarError("cambiarRolMiembro", error);
    return { error: textoDeErrorCuenta(error?.code) };
  }

  // Si deja de ser profesional, la base desenlaza su ficha sola (trigger desenlazar_profesional).
  return listo(ruta(slug), "Rol actualizado.");
}

/** Quitar o devolver el acceso a la app. No se borra la membresía. */
export async function cambiarEstadoMiembro(
  slug: string,
  _previo: EstadoFormulario,
  formData: FormData,
): Promise<EstadoFormulario> {
  const { membresia, error: sinPermiso } = await exigirPermiso(slug, PERMISO);
  if (!membresia) return { error: sinPermiso };

  const { datos, respuesta } = leerFormulario(esquemaActivo, formData, []);
  if (!datos) return respuesta;
  if (datos.id === membresia.id) return { error: "No puedes quitarte el acceso a ti mismo." };

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase
    .from("miembros")
    .update({ activo: datos.activo })
    .eq("id", datos.id)
    .eq("empresa_id", membresia.empresa.id)
    .select("id");
  if (error || !data.length) {
    registrarError("cambiarEstadoMiembro", error);
    return { error: textoDeErrorCuenta(error?.code) };
  }

  return listo(ruta(slug), datos.activo ? "Acceso reactivado." : "Acceso quitado. Ya no puede entrar a este negocio.");
}
