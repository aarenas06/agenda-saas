import { z } from "zod";

/** Duraciones que se ofrecen en el selector (minutos). La base acepta de 5 en 5, hasta 8 horas. */
export const DURACIONES = [5, 10, 15, 20, 25, 30, 40, 45, 50, 60, 75, 90, 120, 150, 180, 240] as const;

export const PRECIO_MAXIMO = 10_000_000;

/**
 * Precio en pesos, como lo escribe la gente: "25000", "25.000" o "$ 25.000".
 * Sin decimales (dinero = entero). Una coma se rechaza: en Colombia es decimal.
 */
export const precio = z
  .string({ error: "Escribe el precio" })
  .trim()
  .transform((v) => v.replace(/[$\s]/g, ""))
  .pipe(
    z
      .string()
      .min(1, { error: "Escribe el precio" })
      // Solo dígitos, o con punto de miles bien puesto (25.000). "25000.5" o "25,5" no.
      .regex(/^(\d{1,8}|\d{1,3}(\.\d{3}){1,2})$/, { error: "Escribe el precio en pesos, sin centavos (ej. 25.000)" })
      .transform((v) => Number(v.replace(/\./g, "")))
      .pipe(z.number().int().max(PRECIO_MAXIMO, { error: "El precio máximo es $ 10.000.000" })),
  );

/** Precio propio de un profesional: vacío = cobra el precio del servicio. */
export const precioOpcional = z
  .string()
  .optional()
  .transform((v) => (v ?? "").trim())
  .pipe(z.union([z.literal("").transform(() => null), precio]));

export const esquemaServicio = z.object({
  id: z
    .string()
    .optional()
    .transform((v) => (v ? v : null))
    .pipe(z.uuid().nullable()),
  nombre: z
    .string({ error: "Escribe el nombre" })
    .trim()
    .min(2, { error: "Escribe el nombre" })
    .max(80, { error: "Máximo 80 caracteres" }),
  precio,
  duracion_min: z
    .string({ error: "Elige la duración" })
    .transform(Number)
    .pipe(
      z
        .number({ error: "Elige la duración" })
        .int()
        .min(5, { error: "Elige la duración" })
        .max(480, { error: "Máximo 8 horas" })
        .refine((n) => n % 5 === 0, { error: "La duración va de 5 en 5 minutos" }),
    ),
});
export const CAMPOS_SERVICIO = ["nombre", "precio", "duracion_min"] as const;
export type CampoServicio = (typeof CAMPOS_SERVICIO)[number] | "profesionales";

/** Quién hace el servicio: lista de profesionales marcados y su precio propio opcional. */
export const esquemaAsignaciones = z
  .array(z.object({ profesional_id: z.uuid(), precio: precioOpcional }))
  .max(50)
  .refine((lista) => new Set(lista.map((a) => a.profesional_id)).size === lista.length, {
    error: "Un profesional aparece dos veces",
  });

/**
 * Lee del formulario las casillas "profesionales" (una por profesional marcado)
 * y su campo "precio_<id>". Object.fromEntries no sirve aquí: solo guarda una casilla.
 */
export function asignacionesDe(formData: FormData) {
  return formData
    .getAll("profesionales")
    .filter((v): v is string => typeof v === "string")
    .map((id) => {
      const valor = formData.get(`precio_${id}`);
      return { profesional_id: id, precio: typeof valor === "string" ? valor : "" };
    });
}

export const esquemaActivo = z.object({
  id: z.uuid(),
  activo: z.enum(["true", "false"]).transform((v) => v === "true"),
});
