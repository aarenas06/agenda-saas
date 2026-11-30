import "server-only";

import { createClient } from "@supabase/supabase-js";

import { leerEnvPublico } from "@/lib/env";
import { leerEnvServidor } from "@/lib/env-servidor";
import type { Database } from "./database.types";

/**
 * Cliente con la llave secreta: SALTA RLS. Úsalo solo para lo que un usuario
 * no puede hacer por sí mismo (invitar usuarios, buscar un correo) y siempre
 * después de verificar en el servidor que quien pide es super-admin.
 * Para todo lo demás usa crearClienteServidor(), que respeta RLS.
 */
export function crearClienteAdmin() {
  const { NEXT_PUBLIC_SUPABASE_URL } = leerEnvPublico();
  const { SUPABASE_SECRET_KEY } = leerEnvServidor();

  return createClient<Database>(NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
