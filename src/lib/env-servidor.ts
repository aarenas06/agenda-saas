import "server-only";

import { z } from "zod";

/**
 * Variables de entorno que SOLO existen en el servidor. Este archivo importa
 * "server-only": si un componente cliente lo importa, la compilación falla.
 * Va separado de env.ts para que el nombre de la llave nunca llegue al navegador.
 */
const esquemaServidor = z.object({
  SUPABASE_SECRET_KEY: z.string().min(20),
});

export type EnvServidor = z.infer<typeof esquemaServidor>;

export function leerEnvServidor(
  fuente: Record<string, string | undefined> = { SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY },
): EnvServidor {
  const resultado = esquemaServidor.safeParse(fuente);
  if (!resultado.success) {
    // Nunca incluyas el valor en el mensaje: solo el nombre de la variable.
    throw new Error(
      "Falta o es inválida la variable SUPABASE_SECRET_KEY (solo servidor). Cópiala de `npx supabase status` a .env.local.",
    );
  }
  return resultado.data;
}
