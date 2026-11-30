"use client";

import { Plus, Search } from "lucide-react";
import { useActionState, useState } from "react";

import { Aviso, useAviso } from "@/components/ui/aviso";
import { ErrorFormulario } from "@/components/ui/formulario";
import { PanelLateral } from "@/components/ui/panel-lateral";
import type { AccionFormulario } from "@/lib/formularios";
import type { ResultadoBusqueda } from "../actions";
import type { ClienteVista } from "../queries";
import type { CampoCliente } from "../schema";
import { AnonimizarCliente } from "./anonimizar-cliente";
import { FormularioCliente } from "./formulario-cliente";
import { ListaClientes } from "./lista-clientes";

/**
 * Pantalla de Clientes (la "vista"). Recibe la primera página de clientes desde page.tsx.
 * El buscador llama a una acción de servidor (POST): el celular buscado no queda en la URL.
 */

type AccionBuscar = (previo: ResultadoBusqueda | null, formData: FormData) => Promise<ResultadoBusqueda | null>;

type Props = {
  clientes: ClienteVista[];
  hayMas: boolean;
  profesionales: { id: string; nombre: string }[];
  textoAutorizacion: string | null;
  soloLectura: boolean;
  puedeAnonimizar: boolean;
  acciones: {
    buscar: AccionBuscar;
    crearCliente: AccionFormulario<CampoCliente>;
    editarCliente: AccionFormulario<CampoCliente>;
    anonimizarCliente: AccionFormulario<"confirmo">;
  };
};

/** "nuevo", el cliente abierto, o null. */
type Panel = "nuevo" | ClienteVista | null;

export function ClientesVista(props: Props) {
  const { profesionales, textoAutorizacion, soloLectura, puedeAnonimizar, acciones } = props;
  const [panel, setPanel] = useState<Panel>(null);
  // Al guardar algo, el buscador se reinicia (version) para mostrar la lista ya actualizada.
  const [version, setVersion] = useState(0);
  const aviso = useAviso();
  const cerrar = () => setPanel(null);
  const alTerminar = (mensaje?: string) => {
    setPanel(null);
    setVersion((v) => v + 1);
    if (mensaje) aviso.mostrar(mensaje);
  };
  const cliente = panel && panel !== "nuevo" ? panel : undefined;

  return (
    <>
      {/* Encabezado */}
      <div className="mb-4 flex flex-wrap items-end gap-4">
        <div className="flex-1">
          <h1 className="text-2xl leading-tight font-semibold">Clientes</h1>
          <p className="mt-1 text-sm text-muted-foreground">Solo con su autorización de datos.</p>
        </div>
        <button
          type="button"
          disabled={soloLectura || !textoAutorizacion}
          onClick={() => setPanel("nuevo")}
          className="inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-5 font-medium text-primary-foreground hover:bg-primary/90 disabled:bg-zinc-300"
        >
          <Plus className="size-5" aria-hidden="true" />
          Nuevo cliente
        </button>
      </div>

      <BuscadorYLista
        key={version}
        clientes={props.clientes}
        hayMas={props.hayMas}
        buscar={acciones.buscar}
        alElegir={setPanel}
      />

      {/* Paneles laterales */}
      <PanelLateral titulo="Nuevo cliente" abierto={panel === "nuevo"} alCerrar={cerrar}>
        {panel === "nuevo" && textoAutorizacion ? (
          <FormularioCliente
            accion={acciones.crearCliente}
            alTerminar={alTerminar}
            profesionales={profesionales}
            textoAutorizacion={textoAutorizacion}
          />
        ) : null}
      </PanelLateral>

      <PanelLateral titulo={cliente?.nombre ?? ""} abierto={Boolean(cliente)} alCerrar={cerrar}>
        {cliente ? (
          <>
            {cliente.autorizacion ? (
              <p className="mb-6 rounded-lg bg-success/10 px-3 py-2 text-sm text-success">
                Autorizó el {new Date(cliente.autorizacion.fecha).toLocaleDateString("es-CO")} ·{" "}
                {cliente.autorizacion.medio}
              </p>
            ) : null}
            <FormularioCliente
              key={cliente.id}
              accion={acciones.editarCliente}
              alTerminar={alTerminar}
              profesionales={profesionales}
              cliente={cliente}
            />
            <p className="mt-6 border-t pt-6 text-sm text-muted-foreground">
              El historial de visitas aparece cuando la Agenda y la Caja estén listas.
            </p>
            {puedeAnonimizar && !soloLectura ? (
              <div className="mt-6 border-t pt-6">
                <AnonimizarCliente
                  accion={acciones.anonimizarCliente}
                  clienteId={cliente.id}
                  alTerminar={alTerminar}
                />
              </div>
            ) : null}
          </>
        ) : null}
      </PanelLateral>

      <Aviso {...aviso} />
    </>
  );
}

/** Buscador + lista. Sin búsqueda muestra la primera página; con búsqueda, los resultados. */
function BuscadorYLista({
  clientes,
  hayMas,
  buscar,
  alElegir,
}: {
  clientes: ClienteVista[];
  hayMas: boolean;
  buscar: AccionBuscar;
  alElegir: (cliente: ClienteVista) => void;
}) {
  const [resultado, enviar, buscando] = useActionState(buscar, null);
  const lista = resultado?.clientes ?? clientes;

  return (
    <>
      <form action={enviar} role="search" className="mb-4 flex gap-2">
        <label htmlFor="buscar-cliente" className="sr-only">
          Buscar por nombre o celular
        </label>
        <div className="relative flex-1">
          <Search className="absolute top-3 left-3 size-5 text-muted-foreground" aria-hidden="true" />
          <input
            id="buscar-cliente"
            name="q"
            type="search"
            defaultValue={resultado?.busqueda ?? ""}
            key={resultado?.busqueda ?? ""}
            placeholder="Nombre o celular"
            autoComplete="off"
            className="h-11 w-full rounded-lg border border-input pr-3 pl-10 text-base"
          />
        </div>
        <button
          type="submit"
          disabled={buscando}
          className="h-11 rounded-lg bg-secondary px-4 font-medium hover:bg-zinc-200 disabled:opacity-50"
        >
          {buscando ? "Buscando…" : "Buscar"}
        </button>
      </form>
      <div className="mb-2">
        <ErrorFormulario texto={resultado?.error} />
      </div>
      <ListaClientes
        clientes={lista}
        busqueda={resultado?.busqueda ?? ""}
        hayMas={resultado ? resultado.hayMas : hayMas}
        alElegir={(id) => {
          const elegido = lista.find((c) => c.id === id);
          if (elegido) alElegir(elegido);
        }}
      />
    </>
  );
}
