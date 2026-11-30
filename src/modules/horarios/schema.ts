import { z } from "zod";

import { DESFASE_COLOMBIA, ZONA_HORARIA } from "@/lib/horario";

/** Fecha de hoy en Colombia, YYYY-MM-DD. */
export function hoyEnColombia(ahora = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: ZONA_HORARIA }).format(ahora);
}

export const MOTIVOS_BLOQUEO = {
  dia_libre: "Día libre",
  vacaciones: "Vacaciones",
  diligencia: "Diligencia o cita",
  otro: "Otro",
} as const;
export type MotivoBloqueo = keyof typeof MOTIVOS_BLOQUEO;

const fecha = z.iso.date({ error: "Elige la fecha" });
const hora = z
  .string()
  .optional()
  .transform((v) => v ?? "")
  .pipe(z.union([z.literal(""), z.string().regex(/^([01]\d|2[0-3]):(00|15|30|45)$/, { error: "Elige una hora" })]));

/**
 * Bloqueo: "todo el día" (de la fecha desde hasta la fecha hasta, inclusive) o por horas
 * (un solo día, de hora_inicio a hora_fin). Devuelve inicio y fin listos para la base (hora de Colombia).
 */
export const esquemaBloqueo = z
  .object({
    profesional_id: z.uuid(),
    motivo: z.enum(Object.keys(MOTIVOS_BLOQUEO) as [MotivoBloqueo, ...MotivoBloqueo[]], { error: "Elige el motivo" }),
    desde: fecha,
    hasta: z
      .string()
      .optional()
      .transform((v) => v ?? "")
      .pipe(z.union([z.literal(""), z.iso.date({ error: "Elige una fecha válida" })])),
    todo_el_dia: z
      .string()
      .optional()
      .transform((v) => v === "si"),
    hora_inicio: hora,
    hora_fin: hora,
    nota: z
      .string()
      .optional()
      .transform((v) => (v ?? "").trim())
      .pipe(z.string().max(200, { error: "Máximo 200 caracteres" }))
      .transform((v) => (v ? v : null)),
  })
  .transform((d, ctx) => {
    if (d.desde < hoyEnColombia()) {
      ctx.addIssue({ code: "custom", path: ["desde"], message: "Elige hoy o una fecha futura" });
      return z.NEVER;
    }
    if (d.todo_el_dia) {
      const hasta = d.hasta || d.desde;
      if (hasta < d.desde) {
        ctx.addIssue({ code: "custom", path: ["hasta"], message: "La fecha final va igual o después de la inicial" });
        return z.NEVER;
      }
      const dias = (Date.parse(hasta) - Date.parse(d.desde)) / 86_400_000 + 1;
      if (dias > 62) {
        ctx.addIssue({ code: "custom", path: ["hasta"], message: "Máximo 62 días seguidos" });
        return z.NEVER;
      }
      const siguiente = new Date(Date.parse(`${hasta}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
      return {
        profesional_id: d.profesional_id,
        motivo: d.motivo,
        nota: d.nota,
        inicio: `${d.desde}T00:00:00${DESFASE_COLOMBIA}`,
        fin: `${siguiente}T00:00:00${DESFASE_COLOMBIA}`,
      };
    }
    if (!d.hora_inicio) {
      ctx.addIssue({ code: "custom", path: ["hora_inicio"], message: "Elige la hora de inicio" });
      return z.NEVER;
    }
    if (!d.hora_fin || d.hora_fin <= d.hora_inicio) {
      ctx.addIssue({ code: "custom", path: ["hora_fin"], message: "La hora final va después de la inicial" });
      return z.NEVER;
    }
    return {
      profesional_id: d.profesional_id,
      motivo: d.motivo,
      nota: d.nota,
      inicio: `${d.desde}T${d.hora_inicio}:00${DESFASE_COLOMBIA}`,
      fin: `${d.desde}T${d.hora_fin}:00${DESFASE_COLOMBIA}`,
    };
  });

export const CAMPOS_BLOQUEO = ["motivo", "desde", "hasta", "todo_el_dia", "hora_inicio", "hora_fin", "nota"] as const;
export type CampoBloqueo = (typeof CAMPOS_BLOQUEO)[number];

/** Horario del profesional: "propio" (con el editor) o "sede" (null en la base). */
export const esquemaModoHorario = z.object({
  profesional_id: z.uuid(),
  modo: z.enum(["sede", "propio"], { error: "Elige una opción" }),
});

export const esquemaAnularBloqueo = z.object({ id: z.uuid() });

export const esquemaSedeId = z.object({ sede_id: z.uuid() });
