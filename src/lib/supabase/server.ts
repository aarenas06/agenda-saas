import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import { leerEnvPublico } from "@/lib/env";
import type { Database } from "./database.types";

/**
 * Cliente de Supabase para Server Components, Server Actions y Route Handlers.
 * Usa la llave publicable + la sesión del usuario en cookies httpOnly, así que
 * cada consulta pasa por RLS con los permisos de ese usuario.
 */
export async function crearClienteServidor() {
  const env = leerEnvPublico();
  const almacen = await cookies();

  return createServerClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return almacen.getAll();
      },
      setAll(cookiesAEscribir) {
        try {
          for (const { name, value, options } of cookiesAEscribir) {
            almacen.set(name, value, options);
          }
        } catch {
          // Llamado desde un Server Component: no puede escribir cookies.
          // El proxy (src/proxy.ts) ya refresca la sesión en cada petición.
        }
      },
    },
  });
}
