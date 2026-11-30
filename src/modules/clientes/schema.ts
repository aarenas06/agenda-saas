import { z } from "zod";

import { MEDIOS_AUTORIZACION, type MedioAutorizacion } from "./autorizacion";

/** Texto opcional: vacío = null. */
const opcional = (max: number, mensaje: string) =>
  z
    .string()
    .optional()
    .transform((v) => (v ?? "").trim())
    .pipe(z.string().max(max, { error: mensaje }))
    .transform((v) => (v ? v : null));

const celular = z
  .string()
  .optional()
  .transform((v) => (v ?? "").replace(/[\s()-]/g, ""))
  .pipe(
    z
      .string()
      .regex(/^(\+?[0-9]{7,15})?$/, { error: "Escribe solo números, de 7 a 15 dígitos" })
      .transform((v) => (v ? v : null)),
  );

const correo = z
  .string()
  .optional()
  .transform((v) => (v ?? "").trim().toLowerCase())
  .pipe(z.union([z.literal("").transform(() => null), z.email({ error: "Escribe un correo válido" }).max(254)]));

const cumpleanos = z
  .string()
  .optional()
  .transform((v) => (v ?? "").trim())
  .pipe(
    z.union([
      z.literal("").transform(() => null),
      z.iso.date({ error: "Escribe una fecha válida" }).refine((d) => d >= "1900-01-01" && d <= hoy(), {
        error: "Escribe una fecha válida",
      }),
    ]),
  );

function hoy() {
  return new Date().toISOString().slice(0, 10);
}

const idOpcional = z
  .string()
  .optional()
  .transform((v) => (v ? v : null))
  .pipe(z.uuid().nullable());

/** Datos de la ficha (crear y editar). */
export const esquemaCliente = z.object({
  nombre: z
    .string({ error: "Escribe el nombre" })
    .trim()
    .min(2, { error: "Escribe el nombre" })
    .max(120, { error: "Máximo 120 caracteres" }),
  celular,
  correo,
  cumpleanos,
  profesional_preferido_id: idOpcional,
  nota: opcional(500, "Máximo 500 caracteres"),
});

/** Crear: además, la autorización del cliente es obligatoria. */
export const esquemaNuevoCliente = esquemaCliente.extend({
  autoriza: z.literal("si", { error: "Sin la autorización del cliente no se pueden guardar sus datos" }),
  medio: z.enum(Object.keys(MEDIOS_AUTORIZACION) as [MedioAutorizacion, ...MedioAutorizacion[]], {
    error: "Elige cómo autorizó",
  }),
});

export const esquemaEditarCliente = esquemaCliente.extend({ id: z.uuid() });

export const CAMPOS_CLIENTE = [
  "nombre",
  "celular",
  "correo",
  "cumpleanos",
  "profesional_preferido_id",
  "nota",
  "autoriza",
  "medio",
] as const;
export type CampoCliente = (typeof CAMPOS_CLIENTE)[number];

export const esquemaAnonimizar = z.object({
  id: z.uuid(),
  confirmo: z.literal("si", { error: "Marca que el cliente pidió borrar sus datos" }),
});

/**
 * Lo que se escribe en el buscador: solo letras, números y espacios, hasta 40.
 * Así nunca llega a la consulta un carácter con significado especial (%, *, comas).
 */
export function limpiarBusqueda(q: unknown): string {
  if (typeof q !== "string") return "";
  return q
    .normalize("NFC")
    .replace(/[^\p{L}\p{N} ]/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 40);
}
