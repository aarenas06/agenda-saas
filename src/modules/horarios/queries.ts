import "server-only";

import type { Membresia } from "@/lib/auth/sesion";
import { horarioCompleto, type HorarioSemanal } from "@/lib/horario";
import { crearClienteServidor } from "@/lib/supabase/server";
import type { MotivoBloqueo } from "./schema";

export type BloqueoVista = { id: string; inicio: string; fin: string; motivo: MotivoBloqueo; nota: string | null };

/** Horario de la sede principal (en el MVP cada negocio tiene una). */
export async function obtenerHorarioSede(empresaId: string) {
  const supabase = await crearClienteServidor();
  const { data } = await supabase
    .from("sedes")
    .select("id, horario")
    .eq("empresa_id", empresaId)
    .eq("activa", true)
    .order("created_at")
    .limit(1)
    .maybeSingle();
  return data ? { sedeId: data.id, horario: horarioCompleto(data.horario) } : null;
}

/**
 * Un profesional con su horario (propio o el de la sede) y sus bloqueos de hoy en adelante.
 * null si no existe o no es de este negocio (RLS).
 */
export async function obtenerHorarioProfesional(membresia: Membresia, profesionalId: string) {
  const supabase = await crearClienteServidor();
  const empresaId = membresia.empresa.id;

  const [profesional, sede, bloqueos] = await Promise.all([
    supabase
      .from("profesionales")
      .select("id, nombre, activo, horario, sede_id")
      .eq("id", profesionalId)
      .eq("empresa_id", empresaId)
      .maybeSingle(),
    obtenerHorarioSede(empresaId),
    supabase
      .from("bloqueos")
      .select("id, inicio, fin, motivo, nota")
      .eq("empresa_id", empresaId)
      .eq("profesional_id", profesionalId)
      .eq("activo", true)
      .gte("fin", new Date().toISOString())
      .order("inicio")
      .limit(50),
  ]);
  if (!profesional.data || bloqueos.error) {
    if (bloqueos.error) console.error("obtenerHorarioProfesional", bloqueos.error.code);
    return null;
  }

  const propio = profesional.data.horario != null;
  const horarioSede: HorarioSemanal = sede?.horario ?? horarioCompleto({});
  return {
    profesional: { id: profesional.data.id, nombre: profesional.data.nombre, activo: profesional.data.activo },
    propio,
    horario: propio ? horarioCompleto(profesional.data.horario) : horarioSede,
    horarioSede,
    bloqueos: bloqueos.data as BloqueoVista[],
  };
}
