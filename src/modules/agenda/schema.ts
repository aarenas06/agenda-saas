import { z } from "zod";

import { DESFASE_COLOMBIA, ZONA_HORARIA } from "@/lib/horario";
import type { EstadoCita } from "@/lib/supabase/database.types";

/** Fecha de hoy en Colombia, YYYY-MM-DD. */
export function hoyEnColombia(ahora = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: ZONA_HORARIA }).format(ahora);
}

/** Minutos desde la medianoche, ahora mismo en Colombia. */
export function minutoActualEnColombia(ahora = new Date()): number {
  const [h, m] = new Intl.DateTimeFormat("en-GB", { timeZone: ZONA_HORARIA, hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .format(ahora)
    .split(":")
    .map(Number);
  return h * 60 + m;
}

/** "2026-11-30" ± días → "2026-12-01" */
export function sumarDias(dia: string, dias: number): string {
  return new Date(Date.parse(`${dia}T12:00:00Z`) + dias * 86_400_000).toISOString().slice(0, 10);
}

/** El día que pide la URL (?dia=), o hoy si no viene o no es una fecha real. */
export function leerDia(valor: unknown): string {
  const r = z.iso.date().safeParse(valor);
  return r.success ? r.data : hoyEnColombia();
}

const idOpcional = z
  .string()
  .optional()
  .transform((v) => (v ? v : null))
  .pipe(z.uuid().nullable());

/**
 * Nueva cita. Con "sin_cita" la hora no se pide: la cita empieza ahora y ya en curso.
 * Devuelve `inicio` listo para la base, en hora de Colombia.
 */
export const esquemaCita = z
  .object({
    profesional_id: z.uuid({ error: "Elige quién atiende" }),
    servicio_id: z.uuid({ error: "Elige el servicio" }),
    cliente_id: idOpcional,
    dia: z.iso.date({ error: "Elige el día" }),
    hora: z
      .string()
      .optional()
      .transform((v) => v ?? ""),
    sin_cita: z
      .string()
      .optional()
      .transform((v) => v === "si"),
    nota: z
      .string()
      .optional()
      .transform((v) => (v ?? "").trim())
      .pipe(z.string().max(200, { error: "Máximo 200 caracteres" }))
      .transform((v) => (v ? v : null)),
  })
  .transform((d, ctx) => {
    if (d.sin_cita) return { ...d, inicio: null as string | null };
    if (!/^([01]\d|2[0-3]):[0-5][05]$/.test(d.hora)) {
      ctx.addIssue({ code: "custom", path: ["hora"], message: "Elige una hora" });
      return z.NEVER;
    }
    return { ...d, inicio: `${d.dia}T${d.hora}:00${DESFASE_COLOMBIA}` as string | null };
  });

export const CAMPOS_CITA = ["profesional_id", "servicio_id", "cliente_id", "hora", "nota"] as const;
export type CampoCita = (typeof CAMPOS_CITA)[number];

/** Cambios de estado que se hacen desde el detalle de la cita. */
export const ACCIONES_ESTADO = {
  en_curso: { texto: "Llegó", desde: ["reservada", "confirmada"] },
  atendida: { texto: "Atendida", desde: ["en_curso"] },
  no_llego: { texto: "No llegó", desde: ["reservada", "confirmada"] },
  cancelada: { texto: "Cancelar cita", desde: ["reservada", "confirmada", "en_curso"] },
} as const satisfies Partial<Record<EstadoCita, { texto: string; desde: EstadoCita[] }>>;

export const esquemaEstado = z
  .object({
    id: z.uuid(),
    estado: z.enum(["en_curso", "atendida", "no_llego", "cancelada"]),
    motivo: z
      .string()
      .optional()
      .transform((v) => (v ?? "").trim())
      .pipe(z.string().max(200, { error: "Máximo 200 caracteres" })),
  })
  .refine((d) => d.estado !== "cancelada" || d.motivo.length >= 3, {
    path: ["motivo"],
    error: "Escribe por qué se cancela",
  });

export const TEXTO_ESTADO: Record<EstadoCita, string> = {
  reservada: "Agendada",
  confirmada: "Confirmada",
  en_curso: "Llegó · en curso",
  atendida: "Atendida",
  cancelada: "Cancelada",
  no_llego: "No llegó",
};
