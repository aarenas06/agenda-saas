/** Minutos que dura el permiso para crear contraseña después de abrir el enlace del correo. */
export const MINUTOS_PARA_CREAR_CONTRASENA = 15;

type Amr = { method?: unknown; timestamp?: unknown };

/**
 * ¿Esta sesión puede fijar contraseña sin escribir la actual?
 * Solo si entró con el enlace del correo (amr "otp") hace poco. Una sesión
 * abierta con contraseña (ej. un celular compartido de la barbería) no puede.
 */
export function puedeCrearContrasena(amr: unknown, ahoraSegundos = Math.floor(Date.now() / 1000)): boolean {
  if (!Array.isArray(amr)) return false;
  return amr.some((a: Amr) => {
    if (a?.method !== "otp" || typeof a.timestamp !== "number") return false;
    const edad = ahoraSegundos - a.timestamp;
    return edad >= -60 && edad <= MINUTOS_PARA_CREAR_CONTRASENA * 60;
  });
}
