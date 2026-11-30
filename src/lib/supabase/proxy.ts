import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { leerEnvPublico } from "@/lib/env";

const RUTAS_PROTEGIDAS = ["/panel", "/admin", "/cuenta"];
const RUTAS_SOLO_INVITADOS = ["/ingresar"];

function empiezaCon(ruta: string, prefijos: string[]) {
  return prefijos.some((p) => ruta === p || ruta.startsWith(`${p}/`));
}

/**
 * Refresca la sesión de Supabase en cada petición y hace la redirección
 * optimista de rutas privadas. La autorización real ocurre en el servidor
 * (lib/auth/sesion.ts) y en la base de datos (RLS), no aquí.
 */
export async function actualizarSesion(request: NextRequest) {
  const env = leerEnvPublico();
  let respuesta = NextResponse.next({ request });

  const supabase = createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesAEscribir, encabezados) {
        for (const { name, value } of cookiesAEscribir) request.cookies.set(name, value);
        respuesta = NextResponse.next({ request });
        for (const { name, value, options } of cookiesAEscribir) respuesta.cookies.set(name, value, options);
        for (const [clave, valor] of Object.entries(encabezados ?? {})) respuesta.headers.set(clave, valor);
      },
    },
  });

  // No pongas código entre crear el cliente y getClaims(): getClaims valida el
  // JWT y refresca la sesión si venció.
  const { data } = await supabase.auth.getClaims();
  const conSesion = Boolean(data?.claims?.sub);
  const ruta = request.nextUrl.pathname;

  if (!conSesion && empiezaCon(ruta, RUTAS_PROTEGIDAS)) {
    const url = request.nextUrl.clone();
    url.pathname = "/ingresar";
    url.search = "";
    url.searchParams.set("siguiente", ruta);
    return copiarCookies(respuesta, NextResponse.redirect(url));
  }

  if (conSesion && empiezaCon(ruta, RUTAS_SOLO_INVITADOS)) {
    const url = request.nextUrl.clone();
    url.pathname = "/panel";
    url.search = "";
    return copiarCookies(respuesta, NextResponse.redirect(url));
  }

  return respuesta;
}

function copiarCookies(origen: NextResponse, destino: NextResponse) {
  for (const cookie of origen.cookies.getAll()) destino.cookies.set(cookie);
  return destino;
}
