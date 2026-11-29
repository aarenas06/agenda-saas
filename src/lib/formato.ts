const formatoCOP = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
});

/** Formatea pesos colombianos sin decimales: 25000 -> "$ 25.000". El dinero se guarda como entero (bigint). */
export function formatearCOP(valor: number | bigint): string {
  if (typeof valor === "number" && !Number.isInteger(valor)) {
    throw new Error("El dinero se maneja en pesos enteros, sin decimales");
  }
  return formatoCOP.format(valor);
}

/**
 * Valida un destino de redirección interno para evitar redirecciones abiertas.
 * Solo acepta rutas relativas de la propia app ("/panel/..."), nunca "//otro.com" ni "https://...".
 */
export function destinoSeguro(destino: unknown, porDefecto = "/panel"): string {
  if (typeof destino !== "string") return porDefecto;
  if (!destino.startsWith("/") || destino.startsWith("//") || destino.startsWith("/\\")) return porDefecto;
  if (/[\r\n\t]/.test(destino)) return porDefecto;
  return destino;
}
