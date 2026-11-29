import { z } from "zod";

/**
 * Variables de entorno públicas (llegan al navegador). Nunca pongas aquí una
 * llave secreta: todo lo que empieza por NEXT_PUBLIC_ queda en el paquete del cliente.
 */
const esquemaPublico = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(20),
});

export type EnvPublico = z.infer<typeof esquemaPublico>;

export function leerEnvPublico(
  fuente: Record<string, string | undefined> = {
    // Next solo reemplaza accesos literales a process.env.NEXT_PUBLIC_*.
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  },
): EnvPublico {
  const resultado = esquemaPublico.safeParse(fuente);
  if (!resultado.success) {
    const faltan = resultado.error.issues.map((i) => i.path.join(".")).join(", ");
    throw new Error(
      `Faltan o son inválidas las variables de entorno: ${faltan}. Copia .env.example a .env.local y complétalas.`,
    );
  }
  return resultado.data;
}
