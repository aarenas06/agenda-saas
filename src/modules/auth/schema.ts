import { z } from "zod";

export const esquemaIngreso = z.object({
  email: z
    .string({ error: "Escribe tu correo" })
    .trim()
    .toLowerCase()
    .pipe(z.email({ error: "Escribe un correo válido" }))
    .pipe(z.string().max(254)),
  // En el ingreso no se valida la política de contraseña (eso es al crearla),
  // solo que exista y no sea absurdamente larga.
  password: z
    .string({ error: "Escribe tu contraseña" })
    .min(1, { error: "Escribe tu contraseña" })
    .max(128, { error: "Contraseña demasiado larga" }),
  siguiente: z.string().max(512).optional(),
});

export type DatosIngreso = z.infer<typeof esquemaIngreso>;

export type EstadoIngreso = {
  error?: string;
  campos?: Partial<Record<"email" | "password", string>>;
  email?: string;
};

/**
 * Enlace de invitación que llega por correo (/auth/confirmar).
 * "recovery" se agregará con el flujo de recuperación de contraseña, con su propia plantilla.
 */
export const esquemaConfirmacion = z.object({
  token_hash: z
    .string()
    .min(10)
    .max(256)
    .regex(/^[A-Za-z0-9_-]+$/),
  type: z.enum(["invite"]),
});

export type EstadoConfirmacion = { error?: string };

/** Contraseña nueva: igual a la política de Supabase Auth (mínimo 10, letras y números). */
export const esquemaContrasena = z
  .object({
    password: z
      .string({ error: "Escribe una contraseña" })
      .min(10, { error: "Usa al menos 10 caracteres" })
      // bcrypt solo usa los primeros 72 bytes.
      .max(72, { error: "Máximo 72 caracteres" })
      .regex(/[A-Za-z]/, { error: "Incluye al menos una letra" })
      .regex(/[0-9]/, { error: "Incluye al menos un número" }),
    confirmacion: z.string({ error: "Repite la contraseña" }),
  })
  .refine((d) => d.password === d.confirmacion, {
    path: ["confirmacion"],
    error: "Las contraseñas no coinciden",
  });

export type EstadoContrasena = {
  error?: string;
  campos?: Partial<Record<"password" | "confirmacion", string>>;
};
