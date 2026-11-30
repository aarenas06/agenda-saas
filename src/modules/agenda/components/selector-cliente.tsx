"use client";

import { Search } from "lucide-react";
import { useActionState, useState } from "react";

import { Opcion } from "@/components/ui/opciones";
import type { AccionFormulario } from "@/lib/formularios";
import type { ResultadoBusqueda } from "@/modules/clientes/actions";
import { FormularioCliente } from "@/modules/clientes/components/formulario-cliente";
import type { CampoCliente } from "@/modules/clientes/schema";

export type ClienteElegido = { id: string; nombre: string } | null;

type AccionBuscar = (previo: ResultadoBusqueda | null, formData: FormData) => Promise<ResultadoBusqueda | null>;

/**
 * Elegir el cliente de la cita: "Cliente general" (sin datos), uno que ya existe (buscar por nombre
 * o celular) o uno nuevo con su autorización de datos (el mismo formulario de Clientes).
 * Va FUERA del formulario de la cita (tiene sus propios formularios); el elegido se pasa con `alElegir`.
 */
export function SelectorCliente({
  elegido,
  alElegir,
  buscar,
  crearCliente,
  textoAutorizacion,
  profesionales,
}: {
  elegido: ClienteElegido;
  alElegir: (cliente: ClienteElegido) => void;
  buscar: AccionBuscar;
  crearCliente: AccionFormulario<CampoCliente> | null;
  textoAutorizacion: string | null;
  profesionales: { id: string; nombre: string }[];
}) {
  const [modo, setModo] = useState<"elegir" | "nuevo">("elegir");
  const [resultado, enviar, buscando] = useActionState(buscar, null);

  if (modo === "nuevo" && crearCliente && textoAutorizacion) {
    return (
      <div className="rounded-lg border p-4">
        <div className="mb-4 flex items-center">
          <h3 className="flex-1 font-medium">Cliente nuevo</h3>
          <button type="button" onClick={() => setModo("elegir")} className="text-sm text-muted-foreground underline">
            Volver
          </button>
        </div>
        <FormularioCliente
          accion={async (previo, datos) => {
            const r = await crearCliente(previo, datos);
            if (r.ok && r.id) {
              alElegir({ id: r.id, nombre: String(datos.get("nombre") ?? "").trim() });
              setModo("elegir");
            }
            return r;
          }}
          alTerminar={() => {}}
          profesionales={profesionales}
          textoAutorizacion={textoAutorizacion}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-muted-foreground">Cliente</p>
      <div className="flex flex-wrap gap-2">
        <Opcion activa={!elegido} onClick={() => alElegir(null)}>
          Cliente general
        </Opcion>
        {elegido ? (
          <Opcion activa onClick={() => {}}>
            {elegido.nombre}
          </Opcion>
        ) : null}
        {crearCliente && textoAutorizacion ? (
          <Opcion activa={false} onClick={() => setModo("nuevo")}>
            + Cliente nuevo
          </Opcion>
        ) : null}
      </div>
      <form action={enviar} role="search" className="flex gap-2">
        <label htmlFor="cita-buscar-cliente" className="sr-only">
          Buscar cliente por nombre o celular
        </label>
        <div className="relative flex-1">
          <Search className="absolute top-3 left-3 size-5 text-muted-foreground" aria-hidden="true" />
          <input
            id="cita-buscar-cliente"
            name="q"
            type="search"
            placeholder="Buscar cliente"
            autoComplete="off"
            className="h-11 w-full rounded-lg border border-input pr-3 pl-10 text-base"
          />
        </div>
        <button type="submit" disabled={buscando} className="h-11 rounded-lg bg-secondary px-3 text-sm font-medium">
          {buscando ? "…" : "Buscar"}
        </button>
      </form>
      {resultado?.error ? <p className="text-sm text-destructive">{resultado.error}</p> : null}
      {resultado && !resultado.error ? (
        resultado.clientes.length ? (
          <ul className="max-h-48 divide-y overflow-auto rounded-lg border">
            {resultado.clientes.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => alElegir({ id: c.id, nombre: c.nombre })}
                  className="flex min-h-11 w-full flex-col justify-center px-3 text-left hover:bg-zinc-50"
                >
                  <span className="font-medium">{c.nombre}</span>
                  {c.celular ? <span className="cifra text-sm text-muted-foreground">{c.celular}</span> : null}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">No se encontró. Créalo con «+ Cliente nuevo».</p>
        )
      ) : null}
    </div>
  );
}
