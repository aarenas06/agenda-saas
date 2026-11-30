import { describe, expect, it } from "vitest";

import {
  citasEjemplo,
  cobrosEjemplo,
  existenciasDe,
  hora,
  horarioLibre,
  rankingProfesionales,
  totalVentas,
  ventasPorMetodo,
  ventasPorTipo,
} from "@/modules/demo/datos";

describe("datos de ejemplo del prototipo", () => {
  const cobros = cobrosEjemplo();

  it("suma las ventas en pesos enteros", () => {
    expect(totalVentas(cobros)).toBe(116000);
    const metodo = Object.fromEntries(ventasPorMetodo(cobros));
    expect(metodo.Efectivo).toBe(76000);
    expect(metodo.Nequi).toBe(40000);
    expect(Object.fromEntries(ventasPorTipo(cobros))).toEqual({ Servicios: 88000, Productos: 28000 });
  });

  it("ordena profesionales por servicios cobrados", () => {
    expect(rankingProfesionales(cobros)[0]).toEqual(["Andrés", 3, 65000]);
  });

  it("descuenta existencias con lo vendido", () => {
    expect(existenciasDe("p2", cobros)).toBe(2);
    expect(existenciasDe("p1", cobros)).toBe(5);
  });

  it("no deja agendar encima de otra cita ni del almuerzo", () => {
    const citas = citasEjemplo();
    expect(horarioLibre(citas, 0, 630, 30)).toBe(false); // Julián con Andrés 10:30
    expect(horarioLibre(citas, 2, 760, 30)).toBe(false); // almuerzo de Johan
    expect(horarioLibre(citas, 2, 720, 30)).toBe(true);
    expect(horarioLibre(citas, 0, 18 * 60 + 45, 30)).toBe(false); // pasa del cierre
  });

  it("escribe horas en formato colombiano", () => {
    expect(hora(640)).toBe("10:40 a. m.");
    expect(hora(780)).toBe("1:00 p. m.");
  });
});
