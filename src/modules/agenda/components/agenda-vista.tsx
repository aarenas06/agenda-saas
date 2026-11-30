"use client";

import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Aviso, useAviso } from "@/components/ui/aviso";
import { PanelLateral } from "@/components/ui/panel-lateral";
import type { AccionFormulario } from "@/lib/formularios";
import { cn } from "@/lib/utils";
import type { ResultadoBusqueda } from "@/modules/clientes/actions";
import type { CampoCliente } from "@/modules/clientes/schema";
import type { CitaVista, ProfesionalDia, ServicioAgenda } from "../queries";
import { sumarDias, type CampoCita } from "../schema";
import { DetalleCita } from "./detalle-cita";
import { FONDO_ESTADO, GrillaDia } from "./grilla-dia";
import { FormularioCita } from "./formulario-cita";

/**
 * Pantalla de la Agenda (la "vista"). page.tsx trae el día ya armado; aquí solo se decide
 * qué panel está abierto. Los días se cambian con enlaces (?dia=AAAA-MM-DD).
 */

type Props = {
  ruta: string;
  dia: string;
  hoy: string;
  ahora: number;
  rango: [number, number];
  profesionales: ProfesionalDia[];
  servicios: ServicioAgenda[];
  citas: CitaVista[];
  puedeGestionar: boolean;
  soloLectura: boolean;
  acciones: {
    agendar: AccionFormulario<CampoCita>;
    cambiarEstado: AccionFormulario<"motivo">;
    buscarCliente: (previo: ResultadoBusqueda | null, formData: FormData) => Promise<ResultadoBusqueda | null>;
    crearCliente: AccionFormulario<CampoCliente> | null;
  };
  textoAutorizacion: string | null;
};

type Panel = { tipo: "nueva"; profesionalId?: string; minuto?: number } | { tipo: "cita"; id: string } | null;

const fechaLarga = new Intl.DateTimeFormat("es-CO", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });

export function AgendaVista(props: Props) {
  const { ruta, dia, hoy, ahora, rango, profesionales, servicios, citas, puedeGestionar, soloLectura, acciones } = props;
  const [panel, setPanel] = useState<Panel>(null);
  const aviso = useAviso();
  const cerrar = () => setPanel(null);
  const alTerminar = (mensaje?: string) => {
    setPanel(null);
    if (mensaje) aviso.mostrar(mensaje);
  };

  const esHoy = dia === hoy;
  const pasado = dia < hoy;
  const puedeAgendar = puedeGestionar && !soloLectura && !pasado;
  const cita = panel?.tipo === "cita" ? citas.find((c) => c.id === panel.id) : undefined;
  const activas = citas.filter((c) => !["cancelada", "no_llego"].includes(c.estado)).length;
  const titulo = fechaLarga.format(new Date(`${dia}T12:00:00Z`));

  return (
    <>
      {/* Encabezado: día, navegación y nueva cita */}
      <div className="mb-4 flex flex-wrap items-end gap-4">
        <div className="flex-1">
          <h1 className="text-2xl leading-tight font-semibold first-letter:uppercase">{esHoy ? "Hoy" : titulo}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {esHoy ? `${titulo} · ` : ""}
            {activas} {activas === 1 ? "cita" : "citas"}
          </p>
        </div>
        <nav aria-label="Cambiar de día" className="flex items-center gap-1">
          <Link
            href={`${ruta}?dia=${sumarDias(dia, -1)}`}
            aria-label="Día anterior"
            className="grid size-11 place-items-center rounded-lg border hover:bg-secondary"
          >
            <ChevronLeft className="size-5" aria-hidden="true" />
          </Link>
          <Link
            href={ruta}
            className={cn("h-11 rounded-lg border px-4 leading-[42px] hover:bg-secondary", esHoy && "bg-secondary")}
          >
            Hoy
          </Link>
          <Link
            href={`${ruta}?dia=${sumarDias(dia, 1)}`}
            aria-label="Día siguiente"
            className="grid size-11 place-items-center rounded-lg border hover:bg-secondary"
          >
            <ChevronRight className="size-5" aria-hidden="true" />
          </Link>
        </nav>
        {puedeGestionar ? (
          <button
            type="button"
            disabled={!puedeAgendar}
            title={pasado ? "No se agenda en días pasados" : undefined}
            onClick={() => setPanel({ tipo: "nueva" })}
            className="inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-5 font-medium text-primary-foreground hover:bg-primary/90 disabled:bg-zinc-300"
          >
            <Plus className="size-5" aria-hidden="true" />
            Nueva cita
          </button>
        ) : null}
      </div>

      <div className="mb-3 flex flex-wrap gap-4 text-sm text-muted-foreground">
        {(
          [
            ["reservada", "Agendada"],
            ["en_curso", "Llegó"],
            ["atendida", "Atendida"],
          ] as const
        ).map(([e, texto]) => (
          <span key={e} className="inline-flex items-center gap-1.5">
            <i className={cn("inline-block size-3 rounded-[3px]", FONDO_ESTADO[e])} />
            {texto}
          </span>
        ))}
      </div>

      <GrillaDia
        profesionales={profesionales}
        citas={citas}
        rango={rango}
        ahora={esHoy ? ahora : null}
        abierta={panel?.tipo === "cita" ? panel.id : null}
        alElegirCita={(id) => setPanel({ tipo: "cita", id })}
        alElegirHueco={puedeAgendar ? (profesionalId, minuto) => setPanel({ tipo: "nueva", profesionalId, minuto }) : undefined}
      />

      <PanelLateral titulo="Nueva cita" abierto={panel?.tipo === "nueva"} alCerrar={cerrar}>
        {panel?.tipo === "nueva" ? (
          <FormularioCita
            dia={dia}
            esHoy={esHoy}
            ahora={ahora}
            profesionales={profesionales}
            servicios={servicios}
            citas={citas}
            inicial={panel.profesionalId ? { profesionalId: panel.profesionalId, minuto: panel.minuto ?? 0 } : undefined}
            accion={acciones.agendar}
            alTerminar={alTerminar}
            cliente={{
              buscar: acciones.buscarCliente,
              crear: acciones.crearCliente,
              textoAutorizacion: props.textoAutorizacion,
            }}
          />
        ) : null}
      </PanelLateral>

      <PanelLateral titulo={cita ? (cita.cliente?.nombre ?? "Cliente general") : ""} abierto={Boolean(cita)} alCerrar={cerrar}>
        {cita ? (
          <DetalleCita
            key={cita.id}
            cita={cita}
            profesional={profesionales.find((p) => p.id === cita.profesionalId)?.nombre ?? ""}
            accion={acciones.cambiarEstado}
            puedeGestionar={puedeGestionar && !soloLectura}
            alTerminar={alTerminar}
          />
        ) : null}
      </PanelLateral>

      <Aviso {...aviso} />
    </>
  );
}


