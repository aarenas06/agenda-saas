import "server-only";

import type { Membresia } from "@/lib/auth/sesion";
import type { RolMiembro } from "@/lib/supabase/database.types";
import { crearClienteServidor } from "@/lib/supabase/server";

export type ProfesionalVista = {
  id: string;
  nombre: string;
  celular: string | null;
  activo: boolean;
  miembroId: string | null;
};

export type MiembroVista = {
  id: string;
  usuarioId: string;
  nombre: string;
  rol: RolMiembro;
  activo: boolean;
  /** Invitó y la persona aún no acepta. */
  pendiente: boolean;
  profesionalId: string | null;
};

/** Equipo de la empresa de la membresía. RLS limita lo que cada rol ve; la empresa sale de la base. */
export async function obtenerEquipo(membresia: Membresia) {
  const supabase = await crearClienteServidor();
  const empresaId = membresia.empresa.id;

  const [profesionales, miembros, empresa] = await Promise.all([
    supabase
      .from("profesionales")
      .select("id, nombre, celular, activo, miembro_id")
      .eq("empresa_id", empresaId)
      .order("activo", { ascending: false })
      .order("nombre"),
    supabase
      .from("miembros")
      .select("id, usuario_id, rol, activo, aceptado_at, nombre_invitacion")
      .eq("empresa_id", empresaId)
      .order("activo", { ascending: false })
      .order("created_at"),
    supabase.from("empresas").select("plan_id").eq("id", empresaId).single(),
  ]);

  if (profesionales.error || miembros.error) {
    console.error("obtenerEquipo", profesionales.error?.code, miembros.error?.code);
    return null;
  }

  const ids = miembros.data.map((m) => m.usuario_id);
  const { data: perfiles } = ids.length
    ? await supabase.from("perfiles").select("id, nombre_completo").in("id", ids)
    : { data: [] };
  const nombreDe = new Map((perfiles ?? []).map((p) => [p.id, p.nombre_completo]));

  let limite: number | null = null;
  if (empresa.data?.plan_id) {
    const { data: plan } = await supabase.from("planes").select("limites").eq("id", empresa.data.plan_id).single();
    const valor = (plan?.limites as Record<string, unknown> | null)?.profesionales;
    limite = typeof valor === "number" ? valor : null;
  }

  const profesionalPorMiembro = new Map(
    profesionales.data.filter((p) => p.miembro_id).map((p) => [p.miembro_id as string, p.id]),
  );

  return {
    limite,
    profesionales: profesionales.data.map<ProfesionalVista>((p) => ({
      id: p.id,
      nombre: p.nombre,
      celular: p.celular,
      activo: p.activo,
      miembroId: p.miembro_id,
    })),
    miembros: miembros.data.map<MiembroVista>((m) => ({
      id: m.id,
      usuarioId: m.usuario_id,
      // Pendiente: se muestra el nombre que escribió quien invitó (el perfil real no es visible).
      nombre: (m.aceptado_at ? nombreDe.get(m.usuario_id) : null) ?? m.nombre_invitacion ?? "Sin nombre",
      rol: m.rol,
      activo: m.activo,
      pendiente: !m.aceptado_at,
      profesionalId: profesionalPorMiembro.get(m.id) ?? null,
    })),
  };
}

/** Sede principal (en el MVP cada empresa tiene una). */
export async function obtenerSedePrincipal(empresaId: string) {
  const supabase = await crearClienteServidor();
  const { data } = await supabase
    .from("sedes")
    .select("id, nombre, direccion, ciudad, celular")
    .eq("empresa_id", empresaId)
    .eq("activa", true)
    .order("created_at")
    .limit(1)
    .maybeSingle();
  return data;
}
