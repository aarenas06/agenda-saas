import { z } from "zod";

const opcional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, { error: `Máximo ${max} caracteres` })
    .optional()
    .transform((v) => (v ? v : null));

export const esquemaSede = z.object({
  id: z.uuid(),
  nombre: z
    .string({ error: "Escribe el nombre de la sede" })
    .trim()
    .min(2, { error: "Escribe el nombre de la sede" })
    .max(120, { error: "Máximo 120 caracteres" }),
  direccion: opcional(200),
  ciudad: opcional(80),
  celular: z
    .string()
    .optional()
    .transform((v) => (v ?? "").replace(/[\s()-]/g, ""))
    .pipe(
      z
        .string()
        .regex(/^(\+?[0-9]{7,15})?$/, { error: "Escribe solo números, de 7 a 15 dígitos" })
        .transform((v) => (v ? v : null)),
    ),
});

export const CAMPOS_SEDE = ["nombre", "direccion", "ciudad", "celular"] as const;
export type CampoSede = (typeof CAMPOS_SEDE)[number];
