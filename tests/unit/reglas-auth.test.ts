import { describe, expect, it } from "vitest";

import { puedeCrearContrasena } from "@/modules/auth/reglas";

const ahora = 1_800_000_000;

describe("puedeCrearContrasena", () => {
  it("permite justo después de abrir el enlace del correo", () => {
    expect(puedeCrearContrasena([{ method: "otp", timestamp: ahora - 60 }], ahora)).toBe(true);
  });

  it("no permite si pasaron más de 15 minutos", () => {
    expect(puedeCrearContrasena([{ method: "otp", timestamp: ahora - 16 * 60 }], ahora)).toBe(false);
  });

  it("no permite a una sesión abierta con contraseña", () => {
    expect(puedeCrearContrasena([{ method: "password", timestamp: ahora }], ahora)).toBe(false);
  });

  it("no permite sin amr o con datos raros", () => {
    expect(puedeCrearContrasena(undefined, ahora)).toBe(false);
    expect(puedeCrearContrasena("otp", ahora)).toBe(false);
    expect(puedeCrearContrasena([{ method: "otp", timestamp: "ayer" }], ahora)).toBe(false);
  });
});
