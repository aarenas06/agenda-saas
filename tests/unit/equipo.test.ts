import { describe, expect, it } from "vitest";

import { esquemaInvitacion, esquemaProfesional, puedeAsignarRol } from "@/modules/equipo/schema";
import { esquemaSede } from "@/modules/sedes/schema";

// Igual a la política RLS miembros_insert/update (020_roles.test.sql).
describe("puedeAsignarRol", () => {
  it("el dueño asigna administrador, cajero y profesional, pero no otro dueño", () => {
    expect(puedeAsignarRol("dueno", "administrador")).toBe(true);
    expect(puedeAsignarRol("dueno", "profesional")).toBe(true);
    expect(puedeAsignarRol("dueno", "dueno")).toBe(false);
  });

  it("el administrador solo asigna cajeros y profesionales", () => {
    expect(puedeAsignarRol("administrador", "cajero")).toBe(true);
    expect(puedeAsignarRol("administrador", "administrador")).toBe(false);
    expect(puedeAsignarRol("administrador", "dueno")).toBe(false);
  });

  it("cajero y profesional no asignan roles", () => {
    expect(puedeAsignarRol("cajero", "profesional")).toBe(false);
    expect(puedeAsignarRol("profesional", "profesional")).toBe(false);
  });
});

describe("esquemaProfesional", () => {
  it("normaliza el celular y lo deja opcional", () => {
    expect(esquemaProfesional.parse({ nombre: " Andrés ", celular: "310 456 7890" })).toEqual({
      nombre: "Andrés",
      celular: "3104567890",
    });
    expect(esquemaProfesional.parse({ nombre: "Camilo", celular: "" }).celular).toBeNull();
  });

  it("rechaza nombre corto y celular con letras", () => {
    const r = esquemaProfesional.safeParse({ nombre: "A", celular: "abc" });
    expect(r.error?.issues.map((i) => i.path[0])).toEqual(expect.arrayContaining(["nombre", "celular"]));
  });
});

describe("esquemaInvitacion", () => {
  it("no deja invitar dueños desde Equipo", () => {
    expect(esquemaInvitacion.safeParse({ nombre: "Ana Ruiz", correo: "ana@x.co", rol: "dueno" }).success).toBe(false);
  });

  it("acepta un profesional existente para darle acceso", () => {
    const r = esquemaInvitacion.parse({
      nombre: "Ana Ruiz",
      correo: " Ana@X.co ",
      rol: "profesional",
      profesional_id: "9f000000-0000-4000-8000-000000000001",
    });
    expect(r.correo).toBe("ana@x.co");
    expect(r.profesional_id).toBe("9f000000-0000-4000-8000-000000000001");
  });
});

describe("esquemaSede", () => {
  it("deja vacíos como null y valida el celular", () => {
    const r = esquemaSede.parse({
      id: "5ede0000-0000-4000-8000-000000000001",
      nombre: "Centro",
      direccion: "",
      celular: "",
    });
    expect(r.direccion).toBeNull();
    expect(r.celular).toBeNull();
    expect(
      esquemaSede.safeParse({ id: "5ede0000-0000-4000-8000-000000000001", nombre: "Centro", celular: "12" }).success,
    ).toBe(false);
  });
});
