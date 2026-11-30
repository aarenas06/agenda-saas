import "server-only";

import type { Membresia } from "@/lib/auth/sesion";
import { crearClienteServidor } from "@/lib/supabase/server";

export type AsignacionVista = { profesionalId: string; nombre: string; precio: number | null };

export type ServicioVista = {
  id: string;
  nombre: string;
  duracionMin: number;
  precio: number;
  activo: boolean;
  /** Quién lo hace (solo profesionales activos). */
  profesionales: AsignacionVista[];
};

export type ProfesionalOpcion = { id: string; nombre: string };

/** Servicios del negocio con quién hace cada uno, y los profesionales activos para el formulario. */
export async function obtenerServicios(membresia: Membresia) {
  const supabase = await crearClienteServidor();
  const empresaId = membresia.empresa.id;

  const [servicios, asignaciones, profesionales] = await Promise.all([
    supabase
      .from("servicios")
      .select("id, nombre, duracion_min, precio, activo")
      .eq("empresa_id", empresaId)
      .order("activo", { ascending: false })
      .order("nombre"),
    supabase
      .from("servicios_profesionales")
      .select("servicio_id, profesional_id, precio")
      .eq("empresa_id", empresaId)
      .eq("activo", true),
    supabase.from("profesionales").select("id, nombre").eq("empresa_id", empresaId).eq("activo", true).order("nombre"),
  ]);

  if (servicios.error || asignaciones.error || profesionales.error) {
    console.error("obtenerServicios", servicios.error?.code, asignaciones.error?.code, profesionales.error?.code);
    return null;
  }

  const nombreDe = new Map(profesionales.data.map((p) => [p.id, p.nombre]));

  return {
    profesionales: profesionales.data as ProfesionalOpcion[],
    servicios: servicios.data.map<ServicioVista>((s) => ({
      id: s.id,
      nombre: s.nombre,
      duracionMin: s.duracion_min,
      precio: s.precio,
      activo: s.activo,
      profesionales: asignaciones.data
        .filter((a) => a.servicio_id === s.id && nombreDe.has(a.profesional_id))
        .map((a) => ({ profesionalId: a.profesional_id, nombre: nombreDe.get(a.profesional_id)!, precio: a.precio }))
        .sort((a, b) => a.nombre.localeCompare(b.nombre)),
    })),
  };
}
