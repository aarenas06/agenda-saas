import "server-only";

import { notFound, redirect } from "next/navigation";
import { cache } from "react";

import { crearClienteServidor } from "@/lib/supabase/server";
import type { EstadoEmpresa, RolMiembro } from "@/lib/supabase/database.types";

/**
 * Capa de acceso a la sesión. Toda página o acción privada empieza aquí.
 * La empresa y el rol se leen SIEMPRE de la base de datos (tabla miembros),
 * nunca de algo que mande el navegador.
 */

export type Usuario = { id: string; email: string | null };

export type Membresia = {
  id: string;
  rol: RolMiembro;
  sedeId: string | null;
  empresa: { id: string; nombre: string; slug: string; estado: EstadoEmpresa };
};

export const obtenerUsuario = cache(async (): Promise<Usuario | null> => {
  const supabase = await crearClienteServidor();
  // getClaims verifica la firma del JWT; no uses getSession() para autorizar.
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) return null;
  return { id: data.claims.sub, email: typeof data.claims.email === "string" ? data.claims.email : null };
});

/** Claims verificados del JWT (incluye `amr`: cómo y cuándo se abrió la sesión). Redirige si no hay sesión. */
export const obtenerClaims = cache(async (): Promise<Record<string, unknown>> => {
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) redirect("/ingresar");
  return data.claims as Record<string, unknown>;
});

export async function exigirUsuario(): Promise<Usuario> {
  const usuario = await obtenerUsuario();
  if (!usuario) redirect("/ingresar");
  return usuario;
}

export const obtenerMembresias = cache(async (): Promise<Membresia[]> => {
  const usuario = await exigirUsuario();
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase
    .from("miembros")
    .select("id, rol, sede_id, empresa:empresas!inner(id, nombre, slug, estado)")
    .eq("usuario_id", usuario.id)
    .eq("activo", true)
    .not("aceptado_at", "is", null) // invitaciones pendientes no dan acceso
    .neq("empresa.estado", "baja")
    .order("created_at");

  if (error) throw new Error("No se pudieron cargar tus negocios");

  return (data ?? []).map((m) => ({
    id: m.id,
    rol: m.rol,
    sedeId: m.sede_id,
    empresa: m.empresa,
  }));
});

/** Devuelve la membresía del usuario en la empresa del slug, o 404 si no pertenece. */
export async function exigirMembresia(slug: string): Promise<Membresia> {
  const membresias = await obtenerMembresias();
  const membresia = membresias.find((m) => m.empresa.slug === slug);
  if (!membresia) notFound();
  return membresia;
}

export const esSuperAdmin = cache(async (): Promise<boolean> => {
  const usuario = await obtenerUsuario();
  if (!usuario) return false;
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase
    .from("super_admins")
    .select("usuario_id")
    .eq("usuario_id", usuario.id)
    .maybeSingle();
  if (error) return false;
  return Boolean(data);
});

export async function exigirSuperAdmin(): Promise<Usuario> {
  const usuario = await exigirUsuario();
  if (!(await esSuperAdmin())) notFound();
  return usuario;
}
