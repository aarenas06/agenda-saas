import { describe, expect, it } from "vitest";

import { menuPara, moduloPara } from "@/lib/navegacion";

const claves = (rol: Parameters<typeof menuPara>[0]) => menuPara(rol).map((i) => i.clave);

describe("menú por rol (como el prototipo)", () => {
  it("el dueño ve todo, incluido Pagos", () => {
    expect(claves("dueno")).toEqual([
      "inicio",
      "agenda",
      "caja",
      "clientes",
      "servicios",
      "equipo",
      "sedes",
      "inventario",
      "pagos",
      "reportes",
    ]);
  });

  it("el administrador no ve Pagos", () => {
    expect(claves("administrador")).not.toContain("pagos");
  });

  it("el cajero solo opera: Agenda, Caja y Clientes", () => {
    expect(claves("cajero")).toEqual(["agenda", "caja", "clientes"]);
  });

  it("el profesional ve su agenda y sus comisiones, nunca la caja", () => {
    expect(claves("profesional")).toEqual(["agenda", "comisiones"]);
    expect(moduloPara("profesional", "caja")).toBeUndefined();
  });
});
