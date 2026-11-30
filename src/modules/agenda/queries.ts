import "server-only";

import { puede } from "@/lib/auth/permisos";
import type { Membresia } from "@/lib/auth/sesion";
import { DESFASE_COLOMBIA, ZONA_HORARIA, aMinutos, horarioCompleto, type DiaSemana, type Tramo } from "@/lib/horario";
import type { EstadoCita } from "@/lib/supabase/database.types";
import { crearClienteServidor } from "@/lib/supabase/server";
import { sumarDias } from "./schema";

/** Minutos desde la medianoche (hora de Colombia) de un instante. */
function minutoLocal(iso: string, dia: string): number {
  const fecha = new Intl.DateTimeFormat("en-CA", { timeZone: ZONA_HORARIA }).format(new Date(iso));
  const [h, m] = new Intl.DateTimeFormat("en-GB", { timeZone: ZONA_HORARIA, hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .format(new Date(iso))
    .split(":")
    .map(Number);
  // Antes del día → 0; después del día → 1440 (para bloqueos de varios días).
  if (fecha < dia) return 0;
  if (fecha > dia) return 1440;
  return h * 60 + m;
}

export type CitaVista = {
  id: string;
  profesionalId: string;
  servicioId: string;
  servicio: string;
  cliente: { id: string; nombre: string; celular: string | null } | null;
  inicio: number; // minutos del día
  fin: number;
  precio: number;
  estado: EstadoCita;
  sinCita: boolean;
  nota: string | null;
  motivoCancelacion: string | null;
};

export type ProfesionalDia = {
  id: string;
  nombre: string;
  tramos: Tramo[]; // horario de ese día
  bloqueos: { inicio: number; fin: number; motivo: string }[];
};

export type ServicioAgenda = {
  id: string;
  nombre: string;
  duracionMin: number;
  precio: number;
  /** profesionalId → precio que cobra (propio o el del servicio). */
  quienes: Record<string, number>;
};

/** Todo lo que pinta la agenda de un día. RLS decide qué ve cada rol. */
export async function obtenerDia(membresia: Membresia, dia: string) {
  const supabase = await crearClienteServidor();
  const empresaId = membresia.empresa.id;
  const desde = `${dia}T00:00:00${DESFASE_COLOMBIA}`;
  const hasta = `${sumarDias(dia, 1)}T00:00:00${DESFASE_COLOMBIA}`;
  const diaSemana = String(((new Date(`${dia}T12:00:00Z`).getUTCDay() + 6) % 7) + 1) as DiaSemana;

  const [sede, rProfesionales, rServicios, rAsignaciones, rCitas, rBloqueos] = await Promise.all([
    supabase.from("sedes").select("horario").eq("empresa_id", empresaId).eq("activa", true).order("created_at").limit(1).maybeSingle(),
    supabase.from("profesionales").select("id, nombre, horario").eq("empresa_id", empresaId).eq("activo", true).order("nombre"),
    supabase.from("servicios").select("id, nombre, duracion_min, precio").eq("empresa_id", empresaId).eq("activo", true).order("nombre"),
    supabase.from("servicios_profesionales").select("servicio_id, profesional_id, precio").eq("empresa_id", empresaId).eq("activo", true),
    supabase
      .from("citas")
      .select("id, profesional_id, servicio_id, cliente_id, inicio, fin, precio, estado, origen, nota, motivo_cancelacion")
      .eq("empresa_id", empresaId)
      .gte("inicio", desde)
      .lt("inicio", hasta)
      .order("inicio"),
    supabase
      .from("bloqueos")
      .select("profesional_id, inicio, fin, motivo")
      .eq("empresa_id", empresaId)
      .eq("activo", true)
      .lt("inicio", hasta)
      .gt("fin", desde),
  ]);
  const error = rProfesionales.error ?? rServicios.error ?? rAsignaciones.error ?? rCitas.error ?? rBloqueos.error;
  if (error) {
    console.error("obtenerDia", error.code);
    return null;
  }
  const profesionales = rProfesionales.data ?? [];
  const servicios = rServicios.data ?? [];
  const asignaciones = rAsignaciones.data ?? [];
  const citas = rCitas.data ?? [];
  const bloqueos = rBloqueos.data ?? [];

  // Nombres de los clientes (solo quien puede ver clientes; el profesional no los recibe).
  const idsClientes = [...new Set(citas.map((c) => c.cliente_id).filter((id): id is string => Boolean(id)))];
  const clientes = new Map<string, { id: string; nombre: string; celular: string | null }>();
  const verClientes = puede(membresia.rol, "clientes.ver");
  if (idsClientes.length && verClientes) {
    const { data } = await supabase.from("clientes").select("id, nombre, celular").in("id", idsClientes);
    for (const c of data ?? []) clientes.set(c.id, c);
  }

  const horarioSede = horarioCompleto(sede.data?.horario);
  const nombreServicio = new Map(servicios.map((s) => [s.id, s.nombre]));

  return {
    dia,
    profesionales: profesionales.map<ProfesionalDia>((p) => ({
      id: p.id,
      nombre: p.nombre,
      tramos: (p.horario ? horarioCompleto(p.horario) : horarioSede)[diaSemana],
      bloqueos: bloqueos
        .filter((b) => b.profesional_id === p.id)
        .map((b) => ({ inicio: minutoLocal(b.inicio, dia), fin: minutoLocal(b.fin, dia), motivo: b.motivo })),
    })),
    servicios: servicios.map<ServicioAgenda>((s) => ({
      id: s.id,
      nombre: s.nombre,
      duracionMin: s.duracion_min,
      precio: s.precio,
      quienes: Object.fromEntries(
        asignaciones.filter((a) => a.servicio_id === s.id).map((a) => [a.profesional_id, a.precio ?? s.precio]),
      ),
    })),
    citas: citas.map<CitaVista>((c) => ({
      id: c.id,
      profesionalId: c.profesional_id,
      servicioId: c.servicio_id,
      servicio: nombreServicio.get(c.servicio_id) ?? "Servicio",
      cliente: c.cliente_id ? (clientes.get(c.cliente_id) ?? null) : null,
      inicio: minutoLocal(c.inicio, dia),
      fin: minutoLocal(c.fin, dia),
      precio: c.precio,
      estado: c.estado,
      sinCita: c.origen === "sin_cita",
      // El profesional no recibe textos libres (pueden traer datos del cliente).
      nota: verClientes ? c.nota : null,
      motivoCancelacion: verClientes ? c.motivo_cancelacion : null,
    })),
  };
}

/** Primer y último minuto a mostrar en la grilla (horarios del día, con un margen). */
export function rangoDelDia(profesionales: ProfesionalDia[]): [number, number] {
  const tramos = profesionales.flatMap((p) => p.tramos);
  if (!tramos.length) return [8 * 60, 19 * 60];
  const inicio = Math.min(...tramos.map(([a]) => aMinutos(a)));
  const fin = Math.max(...tramos.map(([, b]) => aMinutos(b)));
  return [Math.floor(inicio / 60) * 60, Math.ceil(fin / 60) * 60];
}
