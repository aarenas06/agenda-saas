import { describe, expect, it } from "vitest";

import { esquemaIngreso } from "@/modules/auth/schema";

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
