import { z } from "zod";

/** Tipos de negocio que se ofrecen al crear una empresa. Es configuración, no modelo: se pueden agregar más. */
export const TIPOS_NEGOCIO = {
  barberia: "Barbería",
  salon_belleza: "Salón de belleza",
  spa: "Spa",
  unas: "Uñas",
  otro: "Otro",
} as const;

export type TipoNegocio = keyof typeof TIPOS_NEGOCIO;

const REGEX_SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/**
 * Convierte un nombre en el enlace público del negocio:
 * "Barbería Don Juan" -> "barberia-don-juan". Devuelve "" si no queda nada útil.
 */
export function crearSlug(nombre: string): string {
  return nombre
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
}

/** Texto opcional: "" y solo espacios cuentan como vacío (null). */
const opcional = (max: number, mensaje: string) =>
  z
    .string()
    .trim()
    .max(max, { error: mensaje })
    .optional()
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

export const esquemaNegocio = z
  .object({
    nombre: z
      .string({ error: "Escribe el nombre del negocio" })
      .trim()
      .min(2, { error: "Escribe el nombre del negocio" })
      .max(120, { error: "Máximo 120 caracteres" }),
    slug: z.string().trim().toLowerCase().max(60, { error: "Máximo 60 caracteres" }).optional(),
    tipo_negocio: z.enum(Object.keys(TIPOS_NEGOCIO) as [TipoNegocio, ...TipoNegocio[]], {
      error: "Elige el tipo de negocio",
    }),
    ciudad: z
      .string()
      .trim()
      .max(80, { error: "Máximo 80 caracteres" })
      .optional()
      .transform((v) => (v ? v : "Neiva")),
    celular,
    documento: opcional(30, "Máximo 30 caracteres"),
    plan_id: z
      .string()
      .optional()
      .transform((v) => (v ? v : null))
      .pipe(z.uuid({ error: "Elige un plan" }).nullable()),
    sede_nombre: z
      .string()
      .trim()
      .max(120, { error: "Máximo 120 caracteres" })
      .optional()
      .transform((v) => (v && v.length >= 2 ? v : "Principal")),
    sede_direccion: opcional(200, "Máximo 200 caracteres"),
    dueno_nombre: z
      .string({ error: "Escribe el nombre del dueño" })
      .trim()
      .min(2, { error: "Escribe el nombre del dueño" })
      .max(120, { error: "Máximo 120 caracteres" }),
    dueno_correo: z
      .string({ error: "Escribe el correo del dueño" })
      .trim()
      .toLowerCase()
      .pipe(z.email({ error: "Escribe un correo válido" }))
      .pipe(z.string().max(254, { error: "Correo demasiado largo" })),
  })
  // Si no escriben enlace, sale del nombre.
  .transform((d) => ({ ...d, slug: d.slug ? d.slug : crearSlug(d.nombre) }))
  .superRefine((d, ctx) => {
    if (d.slug.length < 3 || !REGEX_SLUG.test(d.slug)) {
      ctx.addIssue({
        code: "custom",
        path: ["slug"],
        message: "Usa de 3 a 60 letras minúsculas, números y guiones (ej. barberia-don-juan)",
      });
    }
  });

export type DatosNegocio = z.output<typeof esquemaNegocio>;
export type CampoNegocio = keyof z.input<typeof esquemaNegocio>;

export type EstadoFormularioNegocio = {
  error?: string;
  /** El correo ya tiene cuenta: el super-admin debe confirmar que quiere vincularla. */
  confirmarVinculo?: boolean;
  campos?: Partial<Record<CampoNegocio, string>>;
  valores?: Partial<Record<CampoNegocio, string>>;
};

export const esquemaCambioEstado = z.object({
  empresa_id: z.uuid(),
  estado: z.enum(["activa", "suspendida"]),
});
