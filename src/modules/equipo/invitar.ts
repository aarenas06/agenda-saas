import "server-only";

import { registrarError } from "@/lib/acciones";
import {
  buscarUsuarioPorCorreo,
  descartarInvitacion,
  invitarPorCorreo,
  type ClienteAdmin,
} from "@/lib/auth/invitaciones";
import { crearClienteServidor } from "@/lib/supabase/server";

/**
 * Pasos de "invitar a alguien al equipo" (los usa invitarMiembro en actions.ts).
 *
 * Están aquí y no en actions.ts a propósito: todo lo que se exporta desde un
 * archivo "use server" queda publicado como una URL que el navegador puede llamar.
 * Estos pasos NO revisan permisos, así que no deben quedar públicos.
 */

const LIMITE_INVITACIONES_DIA = 20;
type Supabase = Awaited<ReturnType<typeof crearClienteServidor>>;

/** Paso 1. Máximo 20 invitaciones por negocio al día: la llave secreta no sirve para mandar correos masivos. */
export async function revisarLimiteDiario(admin: ClienteAdmin, empresaId: string): Promise<string | null> {
  const hace24Horas = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { count, error } = await admin
    .from("auditoria")
    .select("id", { count: "exact", head: true })
    .eq("empresa_id", empresaId)
    .eq("tabla", "auth.users")
    .gte("created_at", hace24Horas);
  if (error || count == null) {
    registrarError("invitar: contar invitaciones", error);
    return "No se pudo enviar la invitación. Intenta de nuevo."; // si no se puede contar, no se deja pasar
  }
  if (count >= LIMITE_INVITACIONES_DIA) {
    return `Llegaste al límite de ${LIMITE_INVITACIONES_DIA} invitaciones por día. Intenta mañana.`;
  }
  return null;
}

/**
 * Paso 2. La cuenta de la persona: la que ya tiene, o una nueva con correo de invitación.
 * `invitado` = se le acaba de mandar correo (si algo falla después, esa cuenta se descarta).
 */
export async function obtenerCuenta(
  admin: ClienteAdmin,
  correo: string,
  nombre: string,
): Promise<{ usuarioId: string; invitado: boolean } | { error: string }> {
  const existente = await buscarUsuarioPorCorreo(admin, correo);
  if (existente) return { usuarioId: existente, invitado: false };

  const invitacion = await invitarPorCorreo(admin, correo, nombre);
  if (invitacion.tipo === "error") return { error: invitacion.mensaje };
  if (invitacion.tipo === "invitado") return { usuarioId: invitacion.usuarioId, invitado: true };

  // "existe": se creó entre la búsqueda y la invitación. Se busca de nuevo.
  const usuarioId = await buscarUsuarioPorCorreo(admin, correo);
  return usuarioId ? { usuarioId, invitado: false } : { error: "No se pudo enviar la invitación. Intenta de nuevo." };
}

/** Paso 3. ¿Ya está en el equipo o tiene una invitación de este negocio? */
export async function yaEstaEnElEquipo(supabase: Supabase, empresaId: string, usuarioId: string) {
  const { data } = await supabase
    .from("miembros")
    .select("id")
    .eq("empresa_id", empresaId)
    .eq("usuario_id", usuarioId)
    .maybeSingle();
  return Boolean(data);
}

/**
 * Paso 4. Crea la membresía PENDIENTE (la base la marca así): la persona la acepta al entrar.
 * Se crea con el cliente del usuario, así RLS revisa que su rol pueda asignar ese rol.
 */
export async function crearMembresia(
  supabase: Supabase,
  admin: ClienteAdmin,
  datos: { empresaId: string; usuarioId: string; rol: "administrador" | "cajero" | "profesional"; nombre: string },
  invitado: boolean,
): Promise<{ miembroId: string } | { codigo: string }> {
  const { data, error } = await supabase
    .from("miembros")
    .insert({ empresa_id: datos.empresaId, usuario_id: datos.usuarioId, rol: datos.rol, nombre_invitacion: datos.nombre })
    .select("id")
    .single();
  if (data) return { miembroId: data.id };

  registrarError("invitar: crear membresía", error);
  if (invitado) await descartarInvitacion(admin, datos.usuarioId); // no deja la cuenta nueva suelta
  return { codigo: error?.code ?? "" };
}

/** Paso 5 (opcional). Enlaza la ficha del profesional con su cuenta, si aún no tenía una. */
export async function enlazarProfesional(supabase: Supabase, empresaId: string, profesionalId: string, miembroId: string) {
  const { error } = await supabase
    .from("profesionales")
    .update({ miembro_id: miembroId })
    .eq("id", profesionalId)
    .eq("empresa_id", empresaId)
    .is("miembro_id", null);
  if (error) registrarError("invitar: enlazar profesional", error);
}
