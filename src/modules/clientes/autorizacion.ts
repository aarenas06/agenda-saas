/**
 * Autorización de datos del cliente (Ley 1581 de 2012).
 *
 * El TEXTO no vive aquí: está en la tabla textos_autorizacion (se cambia con una
 * migración nueva, subiendo la versión). La base lo copia completo en cada
 * autorización con el nombre del negocio, la fecha y quién la registró; así nadie
 * puede guardar una "prueba" con un texto inventado.
 *
 * PENDIENTE: revisión de un abogado antes del piloto (ver plan, sección Ley 1581).
 */

/** Cómo aceptó el cliente, desde el panel. La reserva en línea tendrá su propio medio. */
export const MEDIOS_AUTORIZACION = {
  presencial: "En persona",
  whatsapp: "Por WhatsApp",
  llamada: "Por llamada",
} as const;
export type MedioAutorizacion = keyof typeof MEDIOS_AUTORIZACION;

/** Igual que en la base: {negocio} se reemplaza por el nombre de la empresa. */
export function armarTexto(plantilla: string, negocio: string): string {
  return plantilla.replaceAll("{negocio}", negocio);
}
