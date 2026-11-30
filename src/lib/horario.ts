import { z } from "zod";

/**
 * Horarios semanales (sede y profesional). Mismo formato que la base
 * (ver privado.horario_valido en supabase/migrations/20261201000100_horarios.sql):
 *
 *   { "1": [["08:00","12:00"], ["14:00","19:00"]], ..., "7": [] }
 *   1 = lunes ... 7 = domingo. Lista vacía = cerrado. Horas de 15 en 15 minutos.
 *
 * Colombia no tiene horario de verano: la hora local siempre es UTC-5.
 */

export const ZONA_HORARIA = "America/Bogota";
export const DESFASE_COLOMBIA = "-05:00";

export type Tramo = [inicio: string, fin: string];
export type DiaSemana = "1" | "2" | "3" | "4" | "5" | "6" | "7";
export type HorarioSemanal = Record<DiaSemana, Tramo[]>;

export const DIAS: { dia: DiaSemana; corto: string; nombre: string }[] = [
  { dia: "1", corto: "Lun", nombre: "Lunes" },
  { dia: "2", corto: "Mar", nombre: "Martes" },
  { dia: "3", corto: "Mié", nombre: "Miércoles" },
  { dia: "4", corto: "Jue", nombre: "Jueves" },
  { dia: "5", corto: "Vie", nombre: "Viernes" },
  { dia: "6", corto: "Sáb", nombre: "Sábado" },
  { dia: "7", corto: "Dom", nombre: "Domingo" },
];

/** "08:30" → 510 */
export function aMinutos(hora: string): number {
  const [h, m] = hora.split(":").map(Number);
  return h * 60 + m;
}

/** 510 → "08:30" */
export function deMinutos(minutos: number): string {
  return `${String(Math.floor(minutos / 60)).padStart(2, "0")}:${String(minutos % 60).padStart(2, "0")}`;
}

/** Horas para los selectores: 05:00 a 23:45 (inicio) y 05:15 a 24:00 (fin), de 15 en 15. */
export const HORAS = Array.from({ length: (24 - 5) * 4 + 1 }, (_, i) => deMinutos(5 * 60 + i * 15));

/** "14:00" → "2:00 p. m." (como se lee en Colombia). */
export function horaLegible(hora: string): string {
  const minutos = aMinutos(hora);
  if (minutos === 0 || minutos === 1440) return "12:00 a. m.";
  if (minutos === 720) return "12:00 m.";
  const h = Math.floor(minutos / 60);
  const m = String(minutos % 60).padStart(2, "0");
  return h < 12 ? `${h}:${m} a. m.` : `${h === 12 ? 12 : h - 12}:${m} p. m.`;
}

/** [["08:00","12:00"],["14:00","19:00"]] → "8:00 a. m. – 12:00 m. · 2:00 p. m. – 7:00 p. m." */
export function textoTramos(tramos: Tramo[]): string {
  if (!tramos.length) return "Cerrado";
  return tramos.map(([a, b]) => `${horaLegible(a)} – ${horaLegible(b)}`).join(" · ");
}

const hora = z.string().regex(/^([01]\d|2[0-4]):(00|15|30|45)$/, { error: "Elige una hora de la lista" });

/** Valida un horario semanal con las mismas reglas que la base. */
export const esquemaHorario = z
  .object(
    Object.fromEntries(DIAS.map(({ dia }) => [dia, z.array(z.tuple([hora, hora])).max(3)])) as Record<
      DiaSemana,
      z.ZodArray<z.ZodTuple<[typeof hora, typeof hora]>>
    >,
  )
  .superRefine((horario, ctx) => {
    for (const { dia, nombre } of DIAS) {
      let previo = -1;
      for (const [inicio, fin] of horario[dia]) {
        const a = aMinutos(inicio);
        const b = aMinutos(fin);
        if (b <= a || b > 1440) {
          ctx.addIssue({ code: "custom", path: [dia], message: `${nombre}: la hora de salida va después de la de entrada` });
          break;
        }
        if (a < previo) {
          ctx.addIssue({ code: "custom", path: [dia], message: `${nombre}: los dos tramos se cruzan` });
          break;
        }
        previo = b;
      }
    }
  });

/**
 * Lee el editor de horario del formulario. Por cada día: "abierto_<dia>" (casilla) y hasta dos tramos
 * "ini1_<dia>", "fin1_<dia>", "ini2_<dia>", "fin2_<dia>" (el segundo es opcional: la tarde tras el almuerzo).
 */
export function horarioDesdeFormulario(formData: FormData): HorarioSemanal {
  const texto = (campo: string) => {
    const v = formData.get(campo);
    return typeof v === "string" ? v : "";
  };
  return Object.fromEntries(
    DIAS.map(({ dia }) => {
      if (texto(`abierto_${dia}`) !== "si") return [dia, []];
      const tramos: Tramo[] = [[texto(`ini1_${dia}`), texto(`fin1_${dia}`)]];
      if (texto(`ini2_${dia}`) && texto(`fin2_${dia}`)) tramos.push([texto(`ini2_${dia}`), texto(`fin2_${dia}`)]);
      return [dia, tramos];
    }),
  ) as HorarioSemanal;
}

/** Normaliza lo que viene de la base (días que falten = cerrado). */
export function horarioCompleto(valor: unknown): HorarioSemanal {
  const base = (valor && typeof valor === "object" ? valor : {}) as Partial<Record<DiaSemana, Tramo[]>>;
  const esTramo = (t: unknown): t is Tramo =>
    Array.isArray(t) && t.length === 2 && t.every((h) => typeof h === "string" && /^([01]\d|2[0-4]):\d{2}$/.test(h));
  return Object.fromEntries(
    DIAS.map(({ dia }) => [dia, Array.isArray(base[dia]) ? base[dia].filter(esTramo) : []]),
  ) as HorarioSemanal;
}
