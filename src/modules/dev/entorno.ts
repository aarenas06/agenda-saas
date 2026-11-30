import "server-only";

import { leerEnvPublico } from "@/lib/env";

/**
 * El panel /dev solo existe en tu computador: modo desarrollo Y Supabase local.
 * En Vercel (staging o producción) NODE_ENV es "production" y la URL no es local,
 * así que las dos condiciones fallan y todo responde 404.
 */
export function esEntornoDev(): boolean {
  if (process.env.NODE_ENV !== "development") return false;
  try {
    const { hostname } = new URL(leerEnvPublico().NEXT_PUBLIC_SUPABASE_URL);
    return hostname === "127.0.0.1" || hostname === "localhost";
  } catch {
    return false;
  }
}
