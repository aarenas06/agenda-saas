import { describe, expect, it } from "vitest";

import { esquemaConfirmacion, esquemaContrasena, esquemaIngreso } from "@/modules/auth/schema";

describe("esquemaIngreso", () => {
  it("normaliza el correo", () => {
    const r = esquemaIngreso.parse({ email: "  Dueno@Demo.Local ", password: "x" });
    expect(r.email).toBe("dueno@demo.local");
  });

  it("rechaza correo inválido y contraseña vacía", () => {
    const r = esquemaIngreso.safeParse({ email: "no-es-correo", password: "" });
    expect(r.success).toBe(false);
    const campos = r.error?.issues.map((i) => i.path[0]);
    expect(campos).toContain("email");
    expect(campos).toContain("password");
  });

  it("rechaza contraseñas absurdamente largas", () => {
    expect(esquemaIngreso.safeParse({ email: "a@b.co", password: "x".repeat(129) }).success).toBe(false);
  });
});

describe("esquemaContrasena", () => {
  it("exige 10 caracteres, letras y números, y que coincidan", () => {
    const corta = esquemaContrasena.safeParse({ password: "abc123", confirmacion: "abc123" });
    expect(corta.success).toBe(false);
    const sinNumero = esquemaContrasena.safeParse({ password: "abcdefghijk", confirmacion: "abcdefghijk" });
    expect(sinNumero.success).toBe(false);
    const distinta = esquemaContrasena.safeParse({ password: "abcdefgh12", confirmacion: "abcdefgh13" });
    expect(distinta.error?.issues[0]?.path).toEqual(["confirmacion"]);
    expect(esquemaContrasena.safeParse({ password: "abcdefgh12", confirmacion: "abcdefgh12" }).success).toBe(true);
  });
});

describe("esquemaConfirmacion", () => {
  it("solo acepta invitaciones con un token limpio", () => {
    expect(esquemaConfirmacion.safeParse({ token_hash: "pkce_0123456789abcdef", type: "invite" }).success).toBe(true);
    expect(esquemaConfirmacion.safeParse({ token_hash: "pkce_0123456789abcdef", type: "signup" }).success).toBe(false);
    // La recuperación llega con su propio flujo; por ahora no se acepta.
    expect(esquemaConfirmacion.safeParse({ token_hash: "pkce_0123456789abcdef", type: "recovery" }).success).toBe(
      false,
    );
    expect(esquemaConfirmacion.safeParse({ token_hash: "<script>alert(1)</script>", type: "invite" }).success).toBe(
      false,
    );
  });
});
