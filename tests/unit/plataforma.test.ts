import { describe, expect, it } from "vitest";

import { crearSlug, esquemaNegocio } from "@/modules/plataforma/schema";

const base = {
  nombre: "Barbería Don Juan",
  tipo_negocio: "barberia",
  dueno_nombre: "Juan Pérez",
  dueno_correo: "  Juan@Correo.CO ",
};

describe("crearSlug", () => {
  it("quita tildes, mayúsculas y símbolos", () => {
    expect(crearSlug("Barbería Don Juan")).toBe("barberia-don-juan");
    expect(crearSlug("  Salón & Spa  Ñ ")).toBe("salon-spa-n");
  });

  it("no deja guiones al final cuando corta en 60", () => {
    const slug = crearSlug(`${"a".repeat(59)} b`);
    expect(slug.length).toBeLessThanOrEqual(60);
    expect(slug.endsWith("-")).toBe(false);
  });

  it("devuelve vacío si no queda nada útil", () => {
    expect(crearSlug("¡¡!!")).toBe("");
  });
});

describe("esquemaNegocio", () => {
  it("completa valores por defecto y normaliza", () => {
    const d = esquemaNegocio.parse({ ...base, celular: "300 123 4567", ciudad: "", documento: " " });
    expect(d.slug).toBe("barberia-don-juan");
    expect(d.ciudad).toBe("Neiva");
    expect(d.sede_nombre).toBe("Principal");
    expect(d.celular).toBe("3001234567");
    expect(d.documento).toBeNull();
    expect(d.plan_id).toBeNull();
    expect(d.dueno_correo).toBe("juan@correo.co");
  });

  it("respeta el enlace que escriben y lo valida", () => {
    expect(esquemaNegocio.parse({ ...base, slug: "Don-Juan" }).slug).toBe("don-juan");
    const r = esquemaNegocio.safeParse({ ...base, slug: "don juan!" });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.path).toEqual(["slug"]);
  });

  it("pide un enlace si el nombre no sirve para crearlo", () => {
    const r = esquemaNegocio.safeParse({ ...base, nombre: "¡¡!!" });
    expect(r.error?.issues.map((i) => i.path[0])).toContain("slug");
  });

  it("rechaza tipo de negocio, celular, plan y correo inválidos", () => {
    const r = esquemaNegocio.safeParse({
      ...base,
      tipo_negocio: "taller",
      celular: "abc",
      plan_id: "no-es-uuid",
      dueno_correo: "sin-arroba",
    });
    const campos = r.error?.issues.map((i) => i.path[0]);
    expect(campos).toEqual(expect.arrayContaining(["tipo_negocio", "celular", "plan_id", "dueno_correo"]));
  });
});
