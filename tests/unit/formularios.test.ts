import { describe, expect, it } from "vitest";
import { z } from "zod";

import { conError, leerFormulario } from "@/lib/formularios";

const esquema = z.object({
  id: z.uuid(),
  nombre: z.string().trim().min(2, { error: "Escribe el nombre" }),
  celular: z.string().optional(),
});
const CAMPOS = ["nombre", "celular"] as const;

function formulario(datos: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(datos)) fd.set(k, v);
  return fd;
}

describe("leerFormulario", () => {
  it("devuelve los datos validados", () => {
    const { datos, respuesta } = leerFormulario(
      esquema,
      formulario({ id: "6f1c1b8e-3c55-4d7e-9a43-1f2b3c4d5e6f", nombre: "  Andrés " }),
      CAMPOS,
    );
    expect(respuesta).toBeUndefined();
    expect(datos?.nombre).toBe("Andrés");
  });

  it("con error, trae el mensaje en su campo y lo que la persona escribió", () => {
    const { datos, respuesta } = leerFormulario(
      esquema,
      formulario({ id: "6f1c1b8e-3c55-4d7e-9a43-1f2b3c4d5e6f", nombre: "A", celular: "300" }),
      CAMPOS,
    );
    expect(datos).toBeUndefined();
    expect(respuesta?.campos).toEqual({ nombre: "Escribe el nombre" });
    expect(respuesta?.valores).toEqual({ nombre: "A", celular: "300" });
  });

  it("un campo oculto manipulado sale como error general", () => {
    const { respuesta } = leerFormulario(esquema, formulario({ id: "no-es-uuid", nombre: "Andrés" }), CAMPOS);
    expect(respuesta?.campos).toBeUndefined();
    expect(respuesta?.error).toMatch(/Recarga la página/);
  });
});

describe("leerFormulario ignora lo que no está en el esquema", () => {
  it("descarta campos extra (empresa_id, claves internas de Next)", () => {
    const fd = formulario({
      id: "6f1c1b8e-3c55-4d7e-9a43-1f2b3c4d5e6f",
      nombre: "Andrés",
      empresa_id: "otra-empresa",
      $ACTION_ID_abc: "",
    });
    const { datos } = leerFormulario(esquema, fd, CAMPOS);
    expect(datos).toEqual({ id: "6f1c1b8e-3c55-4d7e-9a43-1f2b3c4d5e6f", nombre: "Andrés" });
  });

  it("un archivo en lugar de texto no pasa", () => {
    const fd = formulario({ id: "6f1c1b8e-3c55-4d7e-9a43-1f2b3c4d5e6f" });
    fd.set("nombre", new File(["x"], "x.txt"));
    const { datos, respuesta } = leerFormulario(esquema, fd, CAMPOS);
    expect(datos).toBeUndefined();
    expect(respuesta?.campos?.nombre).toBeTruthy();
  });
});

describe("conError", () => {
  it("pone el mensaje en el campo indicado", () => {
    expect(conError(formulario({ nombre: "Andrés" }), CAMPOS, "Ya existe", "nombre")).toEqual({
      campos: { nombre: "Ya existe" },
      valores: { nombre: "Andrés" },
    });
  });

  it("sin campo, es error general", () => {
    expect(conError(formulario({ nombre: "Andrés" }), CAMPOS, "Falló")).toEqual({
      error: "Falló",
      valores: { nombre: "Andrés" },
    });
  });
});
