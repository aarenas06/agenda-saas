import "server-only";

import { crearClienteAdmin } from "@/lib/supabase/admin";
import type { Json } from "@/lib/supabase/database.types";

/**
 * Invitar personas por correo con la llave secreta. Lo usan el panel de
 * plataforma (dueños) y Equipo (administradores, cajeros, profesionales).
 * Quien llama YA verificó en el servidor que el usuario tiene permiso.
 */

export type ClienteAdmin = ReturnType<typeof crearClienteAdmin>;

/** Solo código y mensaje: el detalle de PostgREST puede traer la fila completa (celular, cédula). */
export function registrarError(
  donde: string,
  error: { code?: string; message?: string; status?: number } | null | undefined,
) {
  console.error(donde, error?.code ?? error?.status ?? "", error?.message ?? "");
}

export function obtenerClienteAdmin(): ClienteAdmin | null {
  try {
    return crearClienteAdmin();
  } catch (e) {
    console.error("invitaciones:", e instanceof Error ? e.message : e);
    return null;
  }
}

export const SIN_LLAVE = "Falta configurar la llave del servidor para enviar invitaciones. Revisa el README.";

export type ResultadoInvitacion =
  { tipo: "invitado"; usuarioId: string } | { tipo: "existe" } | { tipo: "error"; mensaje: string };

/**
 * Envía la invitación. Si el correo nunca activó su cuenta, Supabase la reenvía;
 * si ya tiene cuenta activa responde "existe" y no manda correo.
 */
export async function invitarPorCorreo(
  admin: ClienteAdmin,
  correo: string,
  nombre: string,
): Promise<ResultadoInvitacion> {
  const { data, error } = await admin.auth.admin.inviteUserByEmail(correo, { data: { nombre_completo: nombre } });
  if (!error && data.user) return { tipo: "invitado", usuarioId: data.user.id };
  if (error?.code === "email_exists") return { tipo: "existe" };
  registrarError("invitar", error);
  if (error?.status === 429) {
    return { tipo: "error", mensaje: "Se enviaron demasiados correos. Espera unos minutos e inténtalo de nuevo." };
  }
  return { tipo: "error", mensaje: "No se pudo enviar la invitación. Revisa el correo e intenta de nuevo." };
}

export async function buscarUsuarioPorCorreo(admin: ClienteAdmin, correo: string): Promise<string | null> {
  const { data, error } = await admin.rpc("usuario_por_correo", { p_correo: correo });
  if (error) registrarError("buscar usuario", error);
  return data ?? null;
}

/**
 * Si lo que se iba a crear falló, borra la cuenta recién invitada para no dejarla
 * suelta: solo si nunca activó su cuenta y no pertenece a ningún negocio.
 */
export async function descartarInvitacion(admin: ClienteAdmin, usuarioId: string) {
  const { count, error } = await admin
    .from("miembros")
    .select("id", { count: "exact", head: true })
    .eq("usuario_id", usuarioId);
  if (error || count !== 0) return;
  const { data } = await admin.auth.admin.getUserById(usuarioId);
  if (!data.user || data.user.email_confirmed_at || data.user.last_sign_in_at) return;
  const { error: errorBorrar } = await admin.auth.admin.deleteUser(usuarioId);
  if (errorBorrar) registrarError("descartar invitación", errorBorrar);
}

/** Usar la llave secreta deja rastro en auditoría (sin el correo: solo ids y motivo). */
export async function auditarUsoDeLlave(
  admin: ClienteAdmin,
  datos: { quien: string; usuarioId: string; empresaId?: string; invitado: boolean; motivo: string; detalle?: Json },
) {
  const { error } = await admin.from("auditoria").insert({
    empresa_id: datos.empresaId ?? null,
    usuario_id: datos.quien,
    rol_db: "service_role/invitaciones",
    tabla: "auth.users",
    registro_id: datos.usuarioId,
    accion: datos.invitado ? "INSERT" : "UPDATE",
    despues: { motivo: datos.motivo, ...(datos.detalle && typeof datos.detalle === "object" ? datos.detalle : {}) },
  });
  if (error) registrarError("auditoría de invitación", error);
}
