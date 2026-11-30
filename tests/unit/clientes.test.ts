import { describe, expect, it } from "vitest";

import { armarTexto } from "@/modules/clientes/autorizacion";
import { esquemaEditarCliente, esquemaNuevoCliente, limpiarBusqueda } from "@/modules/clientes/schema";

const base = { nombre: "Juan Pérez", celular: "300 123 4567", medio: "presencial", autoriza: "si" };

describe("esquemaNuevoCliente", () => {
  it("valida y limpia un cliente con autorización", () => {
    const r = esquemaNuevoCliente.parse({ ...base, correo: " JUAN@Correo.CO ", nota: "" });
    expect(r).toMatchObject({
      nombre: "Juan Pérez",
      celular: "3001234567",
      correo: "juan@correo.co",
      cumpleanos: null,
      profesional_preferido_id: null,
      nota: null,
      medio: "presencial",
    });
  });

  it("sin autorización no pasa", () => {
    const r = esquemaNuevoCliente.safeParse({ ...base, autoriza: undefined });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].path).toEqual(["autoriza"]);
  });

  it("solo acepta los medios de la lista (no 'reserva_web' desde el panel)", () => {
    expect(esquemaNuevoCliente.safeParse({ ...base, medio: "reserva_web" }).success).toBe(false);
  });

  it("el cumpleaños no puede ser en el futuro", () => {
    expect(esquemaNuevoCliente.safeParse({ ...base, cumpleanos: "2999-01-01" }).success).toBe(false);
    expect(esquemaNuevoCliente.safeParse({ ...base, cumpleanos: "1990-05-10" }).success).toBe(true);
  });
});

describe("esquemaEditarCliente", () => {
  it("no pide autorización, pero sí el id", () => {
    expect(esquemaEditarCliente.safeParse({ nombre: "Juan" }).success).toBe(false);
    expect(
      esquemaEditarCliente.safeParse({ id: "6f1c1b8e-3c55-4d7e-9a43-1f2b3c4d5e6f", nombre: "Juan" }).success,
    ).toBe(true);
  });
});

describe("limpiarBusqueda", () => {
  it.each([
    ["  Juan  Pérez ", "Juan Pérez"],
    ["300-123", "300123"],
    ["%,*()juan", "juan"],
    ["a".repeat(60), "a".repeat(40)],
    [undefined, ""],
    [["juan"], ""],
  ])("%j → %j", (entrada, salida) => {
    expect(limpiarBusqueda(entrada)).toBe(salida);
  });
});

describe("armarTexto", () => {
  it("pone el nombre del negocio en la plantilla", () => {
    expect(armarTexto("Autorizo a {negocio} a guardar mis datos. {negocio} no los vende.", "Barbería Demo")).toBe(
      "Autorizo a Barbería Demo a guardar mis datos. Barbería Demo no los vende.",
    );
  });
});
