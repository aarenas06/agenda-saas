import { describe, expect, it } from "vitest";

import { cabe, horasLibres } from "@/modules/agenda/disponibilidad";
import { esquemaCita, esquemaEstado, leerDia, sumarDias } from "@/modules/agenda/schema";

const P = "6f1c1b8e-3c55-4d7e-9a43-1f2b3c4d5e6f";
const S = "7a2d2c9f-4d66-4e8f-8b54-2a3c4d5e6f70";

describe("horasLibres", () => {
  const tramos: [string, string][] = [["09:00", "12:00"], ["14:00", "16:00"]];

  it("ofrece horas de 15 en 15 donde cabe el servicio completo", () => {
    expect(horasLibres({ tramos: [["09:00", "10:00"]], ocupados: [], duracion: 30 })).toEqual([540, 555, 570]);
  });

  it("no ofrece horas que crucen el almuerzo ni el cierre", () => {
    const libres = horasLibres({ tramos, ocupados: [], duracion: 45 });
    expect(libres).toContain(675); // 11:15 - 12:00
    expect(libres).not.toContain(690); // 11:30 + 45 = 12:15
    expect(libres.at(-1)).toBe(915); // 3:15 p. m. + 45 = 4:00 p. m. (cierre)
  });

  it("salta lo ocupado por citas y bloqueos", () => {
    const libres = horasLibres({ tramos: [["09:00", "11:00"]], ocupados: [[570, 630]], duracion: 30 });
    expect(libres).toEqual([540, 630]); // 9:00 y 10:30 (después ya no cabe antes de las 11:00)
  });

  it("para hoy, no ofrece horas que ya pasaron", () => {
    expect(horasLibres({ tramos: [["09:00", "10:00"]], ocupados: [], duracion: 15, desde: 560 })).toEqual([570, 585]);
  });

  it("cabe: dentro del horario y sin chocar", () => {
    expect(cabe(540, 30, tramos, [])).toBe(true);
    expect(cabe(705, 30, tramos, [])).toBe(false); // 11:45 + 30 pasa al almuerzo
    expect(cabe(540, 30, tramos, [[550, 600]])).toBe(false);
  });
});

describe("esquemaCita", () => {
  const base = { profesional_id: P, servicio_id: S, dia: "2099-06-01" };

  it("arma el inicio en hora de Colombia", () => {
    const r = esquemaCita.parse({ ...base, hora: "09:30" });
    expect(r.inicio).toBe("2099-06-01T09:30:00-05:00");
    expect(r.cliente_id).toBeNull();
  });

  it("sin cita no pide hora (empieza ahora)", () => {
    expect(esquemaCita.parse({ ...base, sin_cita: "si" }).inicio).toBeNull();
  });

  it("pide la hora si no es sin cita, de 5 en 5 minutos", () => {
    expect(esquemaCita.safeParse(base).error?.issues[0].path).toEqual(["hora"]);
    expect(esquemaCita.safeParse({ ...base, hora: "09:07" }).success).toBe(false);
  });
});

describe("esquemaEstado", () => {
  it("cancelar pide el motivo", () => {
    expect(esquemaEstado.safeParse({ id: P, estado: "cancelada" }).success).toBe(false);
    expect(esquemaEstado.safeParse({ id: P, estado: "cancelada", motivo: "No puede venir" }).success).toBe(true);
  });

  it("no acepta estados que no se eligen a mano", () => {
    expect(esquemaEstado.safeParse({ id: P, estado: "reservada" }).success).toBe(false);
  });
});

describe("días", () => {
  it("suma días y cambia de mes y año", () => {
    expect(sumarDias("2026-12-31", 1)).toBe("2027-01-01");
    expect(sumarDias("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("un ?dia= inválido vuelve a hoy", () => {
    expect(leerDia("2026-02-30")).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(leerDia("2026-02-30")).not.toBe("2026-02-30");
    expect(leerDia("2099-06-01")).toBe("2099-06-01");
  });
});
