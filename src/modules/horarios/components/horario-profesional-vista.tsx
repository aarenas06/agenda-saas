"use client";

import { ArrowLeft, Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Aviso, useAviso } from "@/components/ui/aviso";
import { PanelLateral } from "@/components/ui/panel-lateral";
import type { AccionFormulario } from "@/lib/formularios";
import type { HorarioSemanal } from "@/lib/horario";
import type { BloqueoVista } from "../queries";
import type { CampoBloqueo } from "../schema";
import { FormularioBloqueo, ListaBloqueos } from "./bloqueos";
import { FormularioHorarioProfesional } from "./formulario-horario-profesional";

/** Pantalla "Horario y días libres" de un profesional. */
export function HorarioProfesionalVista({
  volverA,
  profesional,
  propio,
  horario,
  horarioSede,
  bloqueos,
  soloLectura,
  acciones,
}: {
  volverA: string;
  profesional: { id: string; nombre: string; activo: boolean };
  propio: boolean;
  horario: HorarioSemanal;
  horarioSede: HorarioSemanal;
  bloqueos: BloqueoVista[];
  soloLectura: boolean;
  acciones: {
    guardarHorario: AccionFormulario;
    crearBloqueo: AccionFormulario<CampoBloqueo>;
    anularBloqueo: AccionFormulario;
  };
}) {
  const [nuevo, setNuevo] = useState(false);
  const aviso = useAviso();
  const alTerminar = (mensaje?: string) => {
    setNuevo(false);
    if (mensaje) aviso.mostrar(mensaje);
  };

  return (
    <>
      <Link
        href={volverA}
        className="mb-4 inline-flex min-h-10 items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Equipo
      </Link>
      <h1 className="text-2xl leading-tight font-semibold">{profesional.nombre}</h1>
      <p className="mt-1 text-sm text-muted-foreground">Horario de trabajo y días libres. La agenda los respeta.</p>

      <section aria-labelledby="titulo-horario" className="mt-8">
        <h2 id="titulo-horario" className="mb-3 text-base font-medium">
          Horario semanal
        </h2>
        <FormularioHorarioProfesional
          profesionalId={profesional.id}
          propio={propio}
          horario={horario}
          horarioSede={horarioSede}
          accion={acciones.guardarHorario}
          soloLectura={soloLectura}
        />
      </section>

      <section aria-labelledby="titulo-bloqueos" className="mt-10">
        <div className="mb-3 flex items-center gap-3">
          <h2 id="titulo-bloqueos" className="flex-1 text-base font-medium">
            Días libres y bloqueos
          </h2>
          <button
            type="button"
            disabled={soloLectura}
            onClick={() => setNuevo(true)}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-secondary px-3 text-sm font-medium hover:bg-zinc-200 disabled:text-muted-foreground"
          >
            <Plus className="size-4" aria-hidden="true" />
            Bloquear tiempo
          </button>
        </div>
        <ListaBloqueos
          bloqueos={bloqueos}
          anular={acciones.anularBloqueo}
          soloLectura={soloLectura}
          alTerminar={alTerminar}
        />
      </section>

      <PanelLateral titulo="Bloquear tiempo" abierto={nuevo} alCerrar={() => setNuevo(false)}>
        {nuevo ? (
          <FormularioBloqueo profesionalId={profesional.id} accion={acciones.crearBloqueo} alTerminar={alTerminar} />
        ) : null}
      </PanelLateral>

      <Aviso {...aviso} />
    </>
  );
}
