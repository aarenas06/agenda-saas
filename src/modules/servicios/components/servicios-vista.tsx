"use client";

import { Plus } from "lucide-react";
import { useState } from "react";

import { Aviso, useAviso } from "@/components/ui/aviso";
import { BotonEstado } from "@/components/ui/boton-estado";
import { PanelLateral } from "@/components/ui/panel-lateral";
import type { AccionFormulario } from "@/lib/formularios";
import type { ProfesionalOpcion, ServicioVista } from "../queries";
import type { CampoServicio } from "../schema";
import { FormularioServicio } from "./formulario-servicio";
import { ListaServicios } from "./lista-servicios";

/**
 * Pantalla de Servicios (la "vista"). Recibe los datos ya cargados por page.tsx y
 * las acciones de servidor; solo decide qué panel lateral está abierto.
 */

type Props = {
  servicios: ServicioVista[];
  profesionales: ProfesionalOpcion[];
  soloLectura: boolean;
  acciones: {
    guardarServicio: AccionFormulario<CampoServicio>;
    cambiarEstadoServicio: AccionFormulario;
  };
};

/** Qué panel está abierto: "nuevo", el id de un servicio, o null. */
type Panel = "nuevo" | string | null;

export function ServiciosVista({ servicios, profesionales, soloLectura, acciones }: Props) {
  const [panel, setPanel] = useState<Panel>(null);
  const aviso = useAviso();
  const cerrar = () => setPanel(null);
  const alTerminar = (mensaje?: string) => {
    setPanel(null);
    if (mensaje) aviso.mostrar(mensaje);
  };

  const activos = servicios.filter((s) => s.activo).length;
  const servicio = panel && panel !== "nuevo" ? servicios.find((s) => s.id === panel) : undefined;

  return (
    <>
      {/* Encabezado */}
      <div className="mb-6 flex flex-wrap items-end gap-4">
        <div className="flex-1">
          <h1 className="text-2xl leading-tight font-semibold">Servicios</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {activos} {activos === 1 ? "servicio activo" : "servicios activos"}. Un combo (corte + barba) es un
            servicio más.
          </p>
        </div>
        <button
          type="button"
          disabled={soloLectura}
          onClick={() => setPanel("nuevo")}
          className="inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-5 font-medium text-primary-foreground hover:bg-primary/90 disabled:bg-zinc-300"
        >
          <Plus className="size-5" aria-hidden="true" />
          Nuevo servicio
        </button>
      </div>

      {/* Lista */}
      <ListaServicios servicios={servicios} totalProfesionales={profesionales.length} alElegir={setPanel} />

      {/* Paneles laterales */}
      <PanelLateral titulo="Nuevo servicio" abierto={panel === "nuevo"} alCerrar={cerrar}>
        {panel === "nuevo" ? (
          <FormularioServicio
            accion={acciones.guardarServicio}
            alTerminar={alTerminar}
            profesionales={profesionales}
          />
        ) : null}
      </PanelLateral>

      <PanelLateral titulo={servicio?.nombre ?? ""} abierto={Boolean(servicio)} alCerrar={cerrar}>
        {servicio ? (
          <>
            <FormularioServicio
              key={servicio.id}
              accion={acciones.guardarServicio}
              alTerminar={alTerminar}
              profesionales={profesionales}
              servicio={servicio}
              disabled={soloLectura || !servicio.activo}
            />
            <div className="mt-6 border-t pt-6">
              <BotonEstado
                accion={acciones.cambiarEstadoServicio}
                id={servicio.id}
                activo={servicio.activo}
                alTerminar={alTerminar}
                disabled={soloLectura}
                textos={["Desactivar", "Reactivar"]}
              />
              <p className="mt-2 text-sm text-muted-foreground">
                {servicio.activo
                  ? "No se borra: las ventas pasadas lo siguen mostrando. Deja de salir para agendar y cobrar."
                  : "Vuelve a salir para agendar y cobrar."}
              </p>
            </div>
          </>
        ) : null}
      </PanelLateral>

      <Aviso {...aviso} />
    </>
  );
}
