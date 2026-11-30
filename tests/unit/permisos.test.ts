import { describe, expect, it } from "vitest";

import { PERMISOS, ROLES, puede } from "@/lib/auth/permisos";

// Estas expectativas reflejan las políticas RLS de supabase/migrations y las
// pruebas de supabase/tests/database/020_roles.test.sql. Si una cambia, cambian las tres.
describe("matriz de permisos", () => {
  it("solo el dueño crea sedes y edita la empresa", () => {
    expect(ROLES.filter((r) => puede(r, "sedes.crear"))).toEqual(["dueno"]);
    expect(ROLES.filter((r) => puede(r, "empresa.editar"))).toEqual(["dueno"]);
  });

  it("dueño y administrador ven el equipo y la auditoría", () => {
    expect(ROLES.filter((r) => puede(r, "equipo.ver"))).toEqual(["dueno", "administrador"]);
    expect(ROLES.filter((r) => puede(r, "auditoria.ver"))).toEqual(["dueno", "administrador"]);
  });

  it("el administrador gestiona cajeros y profesionales, pero no dueños", () => {
    expect(puede("administrador", "equipo.gestionar_operativos")).toBe(true);
    expect(puede("administrador", "equipo.gestionar_directivos")).toBe(false);
  });

  it("cajero y profesional no gestionan el equipo", () => {
    for (const rol of ["cajero", "profesional"] as const) {
      expect(puede(rol, "equipo.ver")).toBe(false);
      expect(puede(rol, "equipo.gestionar_operativos")).toBe(false);
    }
  });

  it("profesionales: cajero los ve (agenda), solo dueño y administrador los gestionan", () => {
    expect(ROLES.filter((r) => puede(r, "profesionales.ver"))).toEqual(["dueno", "administrador", "cajero"]);
    expect(ROLES.filter((r) => puede(r, "profesionales.gestionar"))).toEqual(["dueno", "administrador"]);
  });

  it("cada permiso usa solo roles válidos", () => {
    for (const roles of Object.values(PERMISOS)) {
      for (const rol of roles) expect(ROLES).toContain(rol);
    }
  });

  it("servicios: todos los ven, solo dueño y administrador los gestionan", () => {
    expect(ROLES.filter((r) => puede(r, "servicios.ver"))).toEqual(ROLES);
    expect(ROLES.filter((r) => puede(r, "servicios.gestionar"))).toEqual(["dueno", "administrador"]);
  });

  it("clientes: el profesional no los ve; solo el dueño anonimiza", () => {
    expect(ROLES.filter((r) => puede(r, "clientes.ver"))).toEqual(["dueno", "administrador", "cajero"]);
    expect(ROLES.filter((r) => puede(r, "clientes.gestionar"))).toEqual(["dueno", "administrador", "cajero"]);
    expect(ROLES.filter((r) => puede(r, "clientes.anonimizar"))).toEqual(["dueno"]);
  });

  it("agenda: todos la ven; el profesional no agenda (por ahora)", () => {
    expect(ROLES.filter((r) => puede(r, "agenda.ver"))).toEqual(ROLES);
    expect(ROLES.filter((r) => puede(r, "agenda.gestionar"))).toEqual(["dueno", "administrador", "cajero"]);
  });
});
