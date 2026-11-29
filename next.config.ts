import type { NextConfig } from "next";

const esDesarrollo = process.env.NODE_ENV === "development";
// En Vercel siempre hay HTTPS; en `next start` local no.
const conHttps = Boolean(process.env.VERCEL);

// Origen de Supabase para connect-src (cuando haya cliente en el navegador).
const supabaseOrigen = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").origin;
  } catch {
    return "";
  }
})();

const csp = [
  "default-src 'self'",
  // Next necesita scripts en línea para hidratar sin nonce.
  `script-src 'self' 'unsafe-inline'${esDesarrollo ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' blob: data:${supabaseOrigen ? ` ${supabaseOrigen}` : ""}`,
  "font-src 'self'",
  `connect-src 'self'${supabaseOrigen ? ` ${supabaseOrigen}` : ""}${esDesarrollo ? " ws:" : ""}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(conHttps ? ["upgrade-insecure-requests"] : []),
].join("; ");

const encabezadosSeguridad = [
  { key: "Content-Security-Policy", value: csp },
  ...(conHttps ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }] : []),
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];

const nextConfig: NextConfig = {
  // Cache Components queda apagado en la Fase 0: casi todo es por usuario y por
  // empresa. Se evalúa más adelante para la página pública de reservas.
  poweredByHeader: false,
  reactStrictMode: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [{ source: "/(.*)", headers: encabezadosSeguridad }];
  },
};

export default nextConfig;
