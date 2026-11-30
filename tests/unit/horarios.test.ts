import { describe, expect, it } from "vitest";

import {
  aMinutos,
  deMinutos,
  esquemaHorario,
  horaLegible,
  horarioCompleto,
  horarioDesdeFormulario,
  textoTramos,
} from "@/lib/horario";
import { esquemaBloqueo } from "@/modules/horarios/schema";

const ID = "6f1c1b8e-3c55-4d7e-9a43-1f2b3c4d5e6f";
const vacio = { "1": [], "2": [], "3": [], "4": [], "5": [], "6": [], "7": [] };

describe("horas", () => {
  it("convierte horas y minutos", () => {
    expect(aMinutos("08:30")).toBe(510);
    expect(deMinutos(510)).toBe("08:30");
    expect(deMinutos(1440)).toBe("24:00");
  });

  it.each([
    ["08:00", "8:00 a. m."],
    ["12:00", "12:00 m."],
    ["14:30", "2:30 p. m."],
    ["24:00", "12:00 a. m."],
  ])("%s se lee %s", (hora, texto) => {
    expect(horaLegible(hora)).toBe(texto);
  });

  it("describe los tramos de un día", () => {
    expect(textoTramos([])).toBe("Cerrado");
    expect(textoTramos([["08:00", "12:00"], ["14:00", "19:00"]])).toBe("8:00 a. m. – 12:00 m. · 2:00 p. m. – 7:00 p. m.");
  });
});

describe("esquemaHorario (mismas reglas que la base)", () => {
  it("acepta un horario con almuerzo", () => {
    expect(esquemaHorario.safeParse({ ...vacio, "1": [["08:00", "12:00"], ["14:00", "19:00"]] }).success).toBe(true);
  });

  it.each([
    ["horas que no van de 15 en 15", { ...vacio, "1": [["08:10", "12:00"]] }],
    ["salida antes de la entrada", { ...vacio, "1": [["12:00", "08:00"]] }],
    ["tramos que se cruzan", { ...vacio, "1": [["08:00", "13:00"], ["12:00", "19:00"]] }],
  ])("rechaza %s", (_, horario) => {
    expect(esquemaHorario.safeParse(horario).success).toBe(false);
  });

  it("el error dice qué día está mal", () => {
    const r = esquemaHorario.safeParse({ ...vacio, "3": [["12:00", "08:00"]] });
    expect(r.error?.issues[0].message).toMatch(/^Miércoles/);
  });
});

describe("horarioDesdeFormulario", () => {
  it("lee días abiertos con uno o dos tramos y deja cerrados los demás", () => {
    const fd = new FormData();
    fd.set("abierto_1", "si");
    fd.set("ini1_1", "08:00");
    fd.set("fin1_1", "12:00");
    fd.set("ini2_1", "14:00");
    fd.set("fin2_1", "19:00");
    fd.set("abierto_2", "si");
    fd.set("ini1_2", "09:00");
    fd.set("fin1_2", "17:00");
    expect(horarioDesdeFormulario(fd)).toEqual({
      ...vacio,
      "1": [["08:00", "12:00"], ["14:00", "19:00"]],
      "2": [["09:00", "17:00"]],
    });
  });

  it("horarioCompleto rellena los días que falten como cerrados", () => {
    expect(horarioCompleto({ "1": [["08:00", "12:00"]] })).toEqual({ ...vacio, "1": [["08:00", "12:00"]] });
    expect(horarioCompleto(null)).toEqual(vacio);
    expect(horarioCompleto({ "1": [[null, "12:00"], ["08:00", "12:00"]] })).toEqual({ ...vacio, "1": [["08:00", "12:00"]] });
  });
});

describe("esquemaBloqueo (hora de Colombia)", () => {
  it("todo el día de una fecha: de medianoche a medianoche", () => {
    const r = esquemaBloqueo.parse({ profesional_id: ID, motivo: "dia_libre", desde: "2099-12-24", todo_el_dia: "si" });
    expect(r).toMatchObject({ inicio: "2099-12-24T00:00:00-05:00", fin: "2099-12-25T00:00:00-05:00" });
  });

  it("vacaciones de varios días: incluye el último", () => {
    const r = esquemaBloqueo.parse({
      profesional_id: ID,
      motivo: "vacaciones",
      desde: "2099-12-26",
      hasta: "2100-01-01",
      todo_el_dia: "si",
    });
    expect(r).toMatchObject({ inicio: "2099-12-26T00:00:00-05:00", fin: "2100-01-02T00:00:00-05:00" });
  });

  it("por horas en un día", () => {
    const r = esquemaBloqueo.parse({
      profesional_id: ID,
      motivo: "diligencia",
      desde: "2099-12-04",
      hora_inicio: "14:00",
      hora_fin: "16:00",
    });
    expect(r).toMatchObject({ inicio: "2099-12-04T14:00:00-05:00", fin: "2099-12-04T16:00:00-05:00" });
  });

  it.each([
    ["fecha final antes de la inicial", { desde: "2099-12-10", hasta: "2099-12-01", todo_el_dia: "si" }, "hasta"],
    ["más de 62 días", { desde: "2099-01-01", hasta: "2099-06-01", todo_el_dia: "si" }, "hasta"],
    ["hora final antes de la inicial", { desde: "2099-12-04", hora_inicio: "16:00", hora_fin: "14:00" }, "hora_fin"],
    ["una fecha que no existe", { desde: "2099-02-01", hasta: "2099-02-31", todo_el_dia: "si" }, "hasta"],
    ["una fecha sin sentido", { desde: "2099-02-01", hasta: "2099-13-45", todo_el_dia: "si" }, "hasta"],
    ["una fecha pasada", { desde: "2020-01-01", todo_el_dia: "si" }, "desde"],
  ])("rechaza %s", (_, datos, campo) => {
    const r = esquemaBloqueo.safeParse({ profesional_id: ID, motivo: "otro", ...datos });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].path).toEqual([campo]);
  });
});
