"use client";

import { CalendarClock, Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Aviso, useAviso } from "@/components/ui/aviso";
import { BotonEstado } from "@/components/ui/boton-estado";
import { PanelLateral } from "@/components/ui/panel-lateral";
import type { AccionFormulario } from "@/lib/formularios";
import type { RolMiembro } from "@/lib/supabase/database.types";
import type { MiembroVista, ProfesionalVista } from "../queries";
import { FormularioInvitacion } from "./formulario-invitacion";
import { FormularioProfesional } from "./formulario-profesional";
import { FormularioRol } from "./formulario-rol";
import { ListaCuentas } from "./lista-cuentas";
import { ListaProfesionales } from "./lista-profesionales";

/**
 * Pantalla de Equipo (la "vista"). Recibe los datos ya cargados por page.tsx y
 * las acciones de servidor; solo decide qué panel lateral está abierto.
 */

type Props = {
  profesionales: ProfesionalVista[];
  miembros: MiembroVista[];
  limite: number | null;
  /** /panel/<slug>/equipo, para el enlace al horario de cada profesional. */
  rutaEquipo: string;
  miRol: RolMiembro;
  miMiembroId: string;
  soloLectura: boolean;
  acciones: {
    crearProfesional: AccionFormulario<"nombre" | "celular">;
    editarProfesional: AccionFormulario<"nombre" | "celular">;
    cambiarEstadoProfesional: AccionFormulario;
    invitarMiembro: AccionFormulario<"nombre" | "correo" | "rol">;
    cambiarRolMiembro: AccionFormulario;
    cambiarEstadoMiembro: AccionFormulario;
  };
};

/** Qué panel lateral está abierto (null = ninguno). */
type Panel =
  | { tipo: "nuevo-profesional" }
  | { tipo: "profesional"; id: string }
  | { tipo: "dar-acceso"; profesionalId: string }
  | { tipo: "invitar" }
  | { tipo: "cuenta"; id: string }
  | null;

export function EquipoVista(props: Props) {
  const { profesionales, miembros, limite, rutaEquipo, miRol, miMiembroId, soloLectura, acciones } = props;
  const [panel, setPanel] = useState<Panel>(null);
  const aviso = useAviso();
  const cerrar = () => setPanel(null);
  const alTerminar = (mensaje?: string) => {
    setPanel(null);
    if (mensaje) aviso.mostrar(mensaje);
  };

  const activos = profesionales.filter((p) => p.activo).length;
  const planLleno = limite != null && activos >= limite;

  const profesional = panel?.tipo === "profesional" ? profesionales.find((p) => p.id === panel.id) : undefined;
  const paraAcceso =
    panel?.tipo === "dar-acceso" ? profesionales.find((p) => p.id === panel.profesionalId) : undefined;
  const cuenta = panel?.tipo === "cuenta" ? miembros.find((m) => m.id === panel.id) : undefined;

  return (
    <>
      {/* Encabezado */}
      <div className="mb-6 flex flex-wrap items-end gap-4">
        <div className="flex-1">
          <h1 className="text-2xl leading-tight font-semibold">Equipo</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {activos} {activos === 1 ? "profesional activo" : "profesionales activos"}
            {limite != null ? ` de ${limite} en tu plan` : ""}
          </p>
        </div>
        <button
          type="button"
          disabled={soloLectura || planLleno}
          title={planLleno ? "Llegaste al límite de tu plan" : undefined}
          onClick={() => setPanel({ tipo: "nuevo-profesional" })}
          className="inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-5 font-medium text-primary-foreground hover:bg-primary/90 disabled:bg-zinc-300"
        >
          <Plus className="size-5" aria-hidden="true" />
          Agregar profesional
        </button>
      </div>

      {/* Listas */}
      <ListaProfesionales profesionales={profesionales} alElegir={(id) => setPanel({ tipo: "profesional", id })} />
      <ListaCuentas
        miembros={miembros}
        miRol={miRol}
        miMiembroId={miMiembroId}
        soloLectura={soloLectura}
        alInvitar={() => setPanel({ tipo: "invitar" })}
        alElegir={(id) => setPanel({ tipo: "cuenta", id })}
      />

      {/* Paneles laterales */}
      <PanelLateral titulo="Agregar profesional" abierto={panel?.tipo === "nuevo-profesional"} alCerrar={cerrar}>
        {panel?.tipo === "nuevo-profesional" ? (
          <FormularioProfesional accion={acciones.crearProfesional} alTerminar={alTerminar} boton="Agregar" />
        ) : null}
      </PanelLateral>

      <PanelLateral titulo={profesional?.nombre ?? ""} abierto={Boolean(profesional)} alCerrar={cerrar}>
        {profesional ? (
          <>
            <FormularioProfesional
              accion={acciones.editarProfesional}
              alTerminar={alTerminar}
              boton="Guardar cambios"
              profesional={profesional}
              disabled={soloLectura}
            />
            <div className="mt-6 flex flex-col gap-2 border-t pt-6">
              <Link
                href={`${rutaEquipo}/${profesional.id}`}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-secondary px-4 font-medium hover:bg-zinc-200"
              >
                <CalendarClock className="size-4" aria-hidden="true" />
                Horario y días libres
              </Link>
              {profesional.activo && !profesional.miembroId ? (
                <button
                  type="button"
                  disabled={soloLectura}
                  onClick={() => setPanel({ tipo: "dar-acceso", profesionalId: profesional.id })}
                  className="h-11 rounded-lg bg-secondary px-4 font-medium hover:bg-zinc-200 disabled:text-muted-foreground"
                >
                  Darle acceso a la app
                </button>
              ) : null}
              {profesional.miembroId ? (
                <p className="text-sm text-muted-foreground">Tiene cuenta: ve su agenda y lo que lleva ganado.</p>
              ) : null}
              <BotonEstado
                accion={acciones.cambiarEstadoProfesional}
                id={profesional.id}
                activo={profesional.activo}
                alTerminar={alTerminar}
                disabled={soloLectura}
                textos={["Desactivar", "Reactivar"]}
              />
            </div>
          </>
        ) : null}
      </PanelLateral>

      <PanelLateral titulo="Darle acceso" abierto={Boolean(paraAcceso)} alCerrar={cerrar}>
        {paraAcceso ? (
          <FormularioInvitacion
            accion={acciones.invitarMiembro}
            alTerminar={alTerminar}
            miRol={miRol}
            profesional={paraAcceso}
          />
        ) : null}
      </PanelLateral>

      <PanelLateral titulo="Invitar a alguien" abierto={panel?.tipo === "invitar"} alCerrar={cerrar}>
        {panel?.tipo === "invitar" ? (
          <FormularioInvitacion accion={acciones.invitarMiembro} alTerminar={alTerminar} miRol={miRol} />
        ) : null}
      </PanelLateral>

      <PanelLateral titulo={cuenta?.nombre ?? ""} abierto={Boolean(cuenta)} alCerrar={cerrar}>
        {cuenta ? (
          <>
            <FormularioRol
              accion={acciones.cambiarRolMiembro}
              miembro={cuenta}
              miRol={miRol}
              alTerminar={alTerminar}
              disabled={soloLectura || !cuenta.activo}
            />
            <div className="mt-6 border-t pt-6">
              <BotonEstado
                accion={acciones.cambiarEstadoMiembro}
                id={cuenta.id}
                activo={cuenta.activo}
                alTerminar={alTerminar}
                disabled={soloLectura}
                textos={["Quitar acceso", "Devolver acceso"]}
              />
              <p className="mt-2 text-sm text-muted-foreground">
                {cuenta.activo
                  ? "No borra nada: su historial se conserva y puedes devolverle el acceso cuando quieras."
                  : "Podrá volver a entrar con su misma cuenta."}
              </p>
            </div>
          </>
        ) : null}
      </PanelLateral>

      <Aviso {...aviso} />
    </>
  );
}
