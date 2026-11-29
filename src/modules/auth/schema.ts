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
