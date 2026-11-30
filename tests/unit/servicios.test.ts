import { describe, expect, it } from "vitest";

import { asignacionesDe, esquemaAsignaciones, esquemaServicio, precio } from "@/modules/servicios/schema";
import { textoDuracion } from "@/modules/servicios/components/formulario-servicio";

describe("precio en pesos", () => {
  it.each([
    ["25000", 25000],
    ["25.000", 25000],
    ["$ 25.000", 25000],
    ["0", 0],
    ["10.000.000", 10_000_000],
  ])("acepta %s", (texto, esperado) => {
    expect(precio.parse(texto)).toBe(esperado);
  });

  it.each(["", "25,5", "-1000", "abc", "10.000.001", "25000.5"])("rechaza %s", (texto) => {
    expect(precio.safeParse(texto).success).toBe(false);
  });
});

describe("esquemaServicio", () => {
  it("valida un servicio nuevo", () => {
    const r = esquemaServicio.parse({ nombre: " Corte ", precio: "25.000", duracion_min: "30" });
    expect(r).toEqual({ id: null, nombre: "Corte", precio: 25000, duracion_min: 30 });
  });

  it("la duración va de 5 en 5 minutos y hasta 8 horas", () => {
    expect(esquemaServicio.safeParse({ nombre: "X1", precio: "1", duracion_min: "7" }).success).toBe(false);
    expect(esquemaServicio.safeParse({ nombre: "X1", precio: "1", duracion_min: "485" }).success).toBe(false);
  });
});

describe("quién lo hace", () => {
  const ID_A = "6f1c1b8e-3c55-4d7e-9a43-1f2b3c4d5e6f";
  const ID_B = "7a2d2c9f-4d66-4e8f-8b54-2a3c4d5e6f70";

  it("lee todas las casillas marcadas con su precio propio", () => {
    const fd = new FormData();
    fd.append("profesionales", ID_A);
    fd.append("profesionales", ID_B);
    fd.set(`precio_${ID_A}`, "30.000");
    fd.set(`precio_${ID_B}`, "");
    expect(esquemaAsignaciones.parse(asignacionesDe(fd))).toEqual([
      { profesional_id: ID_A, precio: 30000 },
      { profesional_id: ID_B, precio: null },
    ]);
  });

  it("rechaza un id que no es de profesional o un precio propio inválido", () => {
    expect(esquemaAsignaciones.safeParse([{ profesional_id: "x", precio: "" }]).success).toBe(false);
    expect(esquemaAsignaciones.safeParse([{ profesional_id: ID_A, precio: "25,5" }]).success).toBe(false);
    expect(
      esquemaAsignaciones.safeParse([
        { profesional_id: ID_A, precio: "" },
        { profesional_id: ID_A, precio: "" },
      ]).success,
    ).toBe(false);
  });
});

describe("textoDuracion", () => {
  it("muestra horas y minutos", () => {
    expect(textoDuracion(30)).toBe("30 min");
    expect(textoDuracion(60)).toBe("1 h");
    expect(textoDuracion(90)).toBe("1 h 30 min");
  });
});
