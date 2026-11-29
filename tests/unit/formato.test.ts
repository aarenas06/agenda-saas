import { describe, expect, it } from "vitest";

import { destinoSeguro, formatearCOP } from "@/lib/formato";

describe("formatearCOP", () => {
  it("usa separador de miles y sin decimales", () => {
    expect(formatearCOP(25000).replace(/\s/g, " ")).toBe("$ 25.000");
    expect(formatearCOP(BigInt(1500000)).replace(/\s/g, " ")).toBe("$ 1.500.000");
  });

  it("rechaza decimales", () => {
    expect(() => formatearCOP(25000.5)).toThrow();
  });
});

describe("destinoSeguro", () => {
  it("acepta rutas internas", () => {
    expect(destinoSeguro("/panel/barberia-demo")).toBe("/panel/barberia-demo");
  });

  it.each(["https://malo.com", "//malo.com", "/\\malo.com", "panel", "/panel\n/x", 42, undefined])(
    "rechaza %s",
    (valor) => {
      expect(destinoSeguro(valor)).toBe("/panel");
    },
  );
});
